import { formatMoney } from './cards';

export function bettingGuidance({ phase, computing, flopOdds, riverOdds, caps, boardTotals, ante, bank, selectedChip }) {
  if (phase !== 'openflop' && phase !== 'postturn') return {};
  const flop = phase === 'openflop';
  const total = boardTotals.card + boardTotals.rank + boardTotals.color;
  const riverEligible = ante > 0 && total >= ante;
  const quotes = {
    card: flopOdds?.cardOdds,
    rank: Object.values(flopOdds?.rankOdds ?? {}),
    color: Object.values(flopOdds?.colorOdds ?? {}),
    river: [riverOdds?.low, riverOdds?.high],
  };
  const limits = Object.fromEntries((flop ? ['card', 'rank', 'color'] : ['river']).map(board => {
    const available = (flop ? !computing : riverEligible) && quotes[board]?.some(quote => quote && !quote.locked);
    const amount = Math.max(0, Math.round(Math.min(bank, caps[board]) * 100) / 100);
    return [board, { available, amount: available ? amount : 0, open: !!available && amount > 0 }];
  }));
  let message;
  let mobileMessage;
  if (!flop && !riverEligible) {
    const short = Math.round((ante - total) * 100) / 100;
    message = short > 0 ? `River locked: flop bets ${formatMoney(short)} below Ante.` : 'River locked: flop bets must match the Ante.';
    mobileMessage = short > 0 ? `River locked: ${formatMoney(short)} short of Ante` : 'River locked: match Ante in flop bets';
  } else if (flop && (computing || !flopOdds)) message = 'Calculating flop odds…';
  else if (!Object.values(limits).some(limit => limit.available)) message = flop ? 'No flop bets available. Deal Turn.' : 'No River bet available. Deal River.';
  else if (bank < 0.01) message = 'Bank is empty. Deal to continue.';
  else if (!Object.values(limits).some(limit => limit.open)) message = 'Bet limits reached. Deal to continue.';
  else if (!selectedChip) message = 'Select a chip to bet.';
  else if (!Object.values(limits).some(limit => limit.open && limit.amount >= selectedChip)) message = 'Choose a smaller chip or deal.';
  else message = flop ? 'Bet on Card, Rank or Color, then deal Turn.' : 'Bet Low or High, or deal River.';
  return { limits, message, mobileMessage: mobileMessage ?? (message.startsWith('Bet on Card') ? 'Bet on Card, Rank or Color' : message) };
}