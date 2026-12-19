// Open Flop odds engine + round resolution.
// Uses COMPLETE ENUMERATION (not Monte Carlo) per the build spec.

import { bestHand, evaluate5, compare5, combinations } from './pokerEvaluator.js';
import { cardColor, isLowRank, cardKey, CAT_TO_LABEL } from './cards.js';

import { positionPrice } from './positionPrice.js';
import { DEFAULT_BONUS_MULTIPLIERS } from './bonusMultipliers.js';
export const LOCKOUT_THRESHOLD = 0.80; // Lockout dominant positions at 80% (tightened from 90%)

// Odds thresholds — positions outside this payout window are dead (not bettable)
// Configurable operator settings. Starting values for tuning — not final.
// Separate per-board so they can be tuned independently.
export const ODDS_THRESHOLD_CARD_HIGH = 400;   // Card Board max odds — locked at 400:1 or higher
export const ODDS_THRESHOLD_CARD_LOW  = 0.1;   // Card Board min odds — locked at 0.1:1 or lower
export const ODDS_THRESHOLD_RANK_HIGH = 400;   // Rank Board max odds — locked at 400:1 or higher
export const ODDS_THRESHOLD_RANK_LOW  = 0.1;   // Rank Board min odds — locked at 0.1:1 or lower
function offer(price, high = Infinity, low = 0) {
  const reason = lockReasonFor(price.probability, price.payout, high, low);
  return { ...price, reason, locked: !!reason };
}

// Determine specific lock reason for display: 'dead', 'dominant', 'threshold-high', 'threshold-low', or null
function lockReasonFor(p, payout, high, low) {
  if (p === 0) return 'dead';
  if (p > LOCKOUT_THRESHOLD) return 'dominant';
  if (payout === null) return 'dead';
  if (payout > high) return 'threshold-high';
  if (payout < low) return 'threshold-low';
  return null;
}

// Compute exact odds for every position after the flop (3 community cards).
// remaining = 29 cards, C(29,2) = 406 turn+river combinations.
export function computeOpenFlopOdds(flop, stock, hands, {target = .965, multipliers = DEFAULT_BONUS_MULTIPLIERS} = {}) {
  const ties = hands.map(() => 0);
  const flopKeys = new Set(flop.map(cardKey));
  const remaining = stock.filter(c => !flopKeys.has(cardKey(c)));
  const combos = combinations(remaining, 2); // 406

  const cardWins = new Array(hands.length).fill(0);
  const rankWins = {};          // by category index
  const colorWins = { '3R': 0, '4R': 0, '5R': 0, '3B': 0, '4B': 0, '5B': 0 };
  let boardWins = 0;
  let total = 0;

  for (let c = 0; c < combos.length; c++) {
    const turn = combos[c][0];
    const river = combos[c][1];
    const board = [flop[0], flop[1], flop[2], turn, river];

    const handResults = hands.map(h => bestHand(h.cards, board));
    const boardResult = evaluate5(board);
    const boardBeatsAll = handResults.every(hr => compare5(boardResult, hr) > 0);

    if (!boardBeatsAll) {
      let best = handResults[0];
      for (let i = 1; i < handResults.length; i++) {
        if (compare5(handResults[i], best) > 0) best = handResults[i];
      }
      const winners = handResults.map(hr => compare5(hr, best) === 0);
      const split = winners.filter(Boolean).length > 1;
      winners.forEach((won, i) => {
        if (won) cardWins[i]++;
        if (won && split) ties[i]++;
      });
      rankWins[best.category] = (rankWins[best.category] || 0) + 1;
    } else {
      boardWins++;
    }

    let reds = 0;
    for (let i = 0; i < 5; i++) if (cardColor(board[i]) === 'red') reds++;
    const blacks = 5 - reds;
    if (reds === 3) colorWins['3R']++;
    if (reds === 4) colorWins['4R']++;
    if (reds === 5) colorWins['5R']++;
    if (blacks === 3) colorWins['3B']++;
    if (blacks === 4) colorWins['4B']++;
    if (blacks === 5) colorWins['5B']++;

    total++;
  }

  const cardOdds = hands.map((h, i) => ({
    handId: h.id,
    ...offer(positionPrice(cardWins[i], total, target, multipliers.card, 10, ties[i]), ODDS_THRESHOLD_CARD_HIGH, ODDS_THRESHOLD_CARD_LOW)
  }));
  const rankOdds = {}, colorOdds = {};
  for (const [cat,label] of Object.entries(CAT_TO_LABEL)) {
    rankOdds[label] = offer(positionPrice(rankWins[cat] || 0, total, target, multipliers.rank, 7), ODDS_THRESHOLD_RANK_HIGH, ODDS_THRESHOLD_RANK_LOW);
  }
  for (const [key,wins] of Object.entries(colorWins)) {
    colorOdds[key] = offer(positionPrice(wins, total, target, multipliers.colorRiver, 8));
  }
  return {
    cardOdds, rankOdds, colorOdds, target,
    boardWinProb: boardWins / total,
    total
  };
}

// Post-Turn River odds: LOW (2-7) vs HIGH (8-A) from the 28 remaining cards.
export function computeRiverOdds(board4, stock, {target = .965, multipliers = DEFAULT_BONUS_MULTIPLIERS} = {}) {
  const boardKeys = new Set(board4.map(cardKey));
  const remaining = stock.filter(c => !boardKeys.has(cardKey(c)));
  const lowCount = remaining.filter(c => isLowRank(c.rank)).length;
  const highCount = remaining.length - lowCount;
  const side = count => ({ count, ...offer(positionPrice(count, remaining.length, target, multipliers.colorRiver, 8)) });
  return {
    low: side(lowCount), high: side(highCount),
    remaining: remaining.length
  };
}

// Resolve a completed 5-card community board against the 10 fixed hands.
export function resolveRound(community, hands) {
  const handResults = hands.map(h => ({ id: h.id, label: h.label, cards: h.cards, result: bestHand(h.cards, community) }));
  const boardResult = evaluate5(community);
  const boardWin = handResults.every(hr => compare5(boardResult, hr.result) > 0);

  let winners = [];
  let winningCategory = null;
  let winningResult = boardResult;

  if (!boardWin) {
    let best = handResults[0].result;
    for (let i = 1; i < handResults.length; i++) {
      if (compare5(handResults[i].result, best) > 0) best = handResults[i].result;
    }
    for (let i = 0; i < handResults.length; i++) {
      if (compare5(handResults[i].result, best) === 0) winners.push(handResults[i].id);
    }
    winningCategory = best.category;
    winningResult = best;
  } else {
    winningCategory = boardResult.category;
  }

  let reds = 0;
  for (let i = 0; i < 5; i++) if (cardColor(community[i]) === 'red') reds++;
  const riverCard = community[4];
  const riverLow = isLowRank(riverCard.rank);

  return {
    boardWin,
    winners,
    winningCategory,
    winningResult,
    reds,
    blacks: 5 - reds,
    riverLow
  };
}