import { DEALER_STOCK, FIXED_HANDS, cardKey } from './cards';
import { combinations } from './pokerEvaluator';
import { settleRound } from './gameLogic';
import { bonusCredit } from './positionPrice';
import { ANTE_STRUCTURES, boardQualifies, resolveAnteBonus } from './anteStructures';

// Re-run settlement using a hypothetical stake on each position independently.
// Flop bets retain their original information set, even after the turn.
export function auditRound({flop,turn,flopOdds,riverOdds,bets,ante,terms}, stake) {
  const remaining = DEALER_STOCK.filter(c => !flop.some(f => cardKey(f) === cardKey(c)));
  const pairs = combinations(remaining, 2);
  const groups = {
    card: Object.fromEntries(flopOdds.cardOdds.map(o => [o.handId,o])),
    rank: flopOdds.rankOdds, color: flopOdds.colorOdds,
    river: { low:riverOdds?.low, high:riverOdds?.high }
  };
  const rows = {}, probe = {}, counts = [0,0,0,0,0];
  for (const [board,quotes] of Object.entries(groups)) {
    probe[board] = {};
    for (const [key,o] of Object.entries(quotes)) {
      const label = board === 'card' ? FIXED_HANDS.find(h => h.id === +key).label : key;
      rows[board+key] = { board, label, o, base:0, extra:0, rounded:0, hits:0, ties:0 };
      if (o && !o.locked) probe[board][key] = stake;
    }
  }
  function visit(board5, riverOnly, includeAnte) {
    const {details,resolution} = settleRound(board5,FIXED_HANDS,probe,flopOdds,riverOnly ? riverOdds : null);
    let qualifying = 0;
    for (const board of Object.keys(groups)) {
      const actual = [];
      for (const d of details[board]) {
        if (!d.won) continue;
        const key = d.id ?? d.label ?? d.k ?? d.side;
        if (bets[board][key]) actual.push({won:true,amt:bets[board][key]});
        if ((board === 'river') !== riverOnly) continue;
        const row = rows[board+key];
        const mult = terms.multipliers[board] ?? terms.multipliers.colorRiver;
        const slots = board === 'card' ? 10 : board === 'rank' ? 7 : 8;
        row.hits++;
        if (board === 'card' && resolution.winners.length > 1) row.ties++;
        row.base += 1 + d.payout;
        row.extra += Math.max(0,d.payout) * (mult-1) / slots;
        row.rounded += (d.credit + bonusCredit(d,mult)/slots) / stake;
      }
      if (boardQualifies(actual,ante)) qualifying++;
    }
    if (includeAnte) counts[qualifying]++;
  }
  for (const pair of pairs) visit([...flop,...pair],false,!turn);
  if (turn) for (const c of remaining) if (cardKey(c)!==cardKey(turn)) visit([...flop,turn,c],true,true);
  const total = counts.reduce((a,b)=>a+b,0);
  const structures = ANTE_STRUCTURES.map(s => {
    let returned = 0, bonus = 0;
    counts.forEach((n,i) => {
      const value = resolveAnteBonus(s,i,ante);
      if (value.returned) returned += n;
      bonus += n * value.bonus;
    });
    return { ...s, pushOrBetter:returned/total, extra:bonus/(total*ante), expected:(returned*ante+bonus)/(total*ante) };
  });
  return { rows:Object.values(rows).map(row => ({...row, n:row.board==='river' ? remaining.length-1 : pairs.length})), counts, total, structures };
}