// Each bonus draw multiplies positive net profit, not the returned stake.
export const tieShare = 0.525;
export function positionPrice(wins, total, target, multiplier, slots, ties = 0) {
  const probability = wins / total;
  const sole = (wins - ties) / total, split = ties / total;
  const extra = (multiplier - 1) / slots;
  const weighted = sole + tieShare * split;
  // Solve target = weighted*g + extra*(sole*(g-1) + split*max(0, share*g-1)).
  let gross = (target + extra * sole) / (weighted + extra * sole);
  if (gross * tieShare > 1) gross = (target + extra * probability) / (weighted * (1 + extra));
  const payout = gross - 1;
  const base = weighted * gross;
  const bonus = extra * (sole * payout + split * Math.max(0, tieShare * gross - 1));
  const rtp = base + bonus;
  const valid = wins > 0 && payout > 0 && multiplier >= 1 && Math.abs(rtp - target) < 1e-10;
  return { wins, ties, probability, multiplier, slots, payout: valid ? payout : null, rtp: valid ? rtp : null };
}

export function bonusCredit(detail, multiplier) {
  return Math.round(detail.amt * Math.max(0, detail.payout) * (multiplier - 1) * 100) / 100;
}