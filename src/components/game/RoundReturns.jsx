import React, {useMemo,useState} from 'react';
import { auditRound } from '@/lib/game/roundAudit';
import { formatMoney } from '@/lib/game/cards';

const pct = n => (n*100).toFixed(4)+'%';
export default function RoundReturns({round}) {
  const [amount,setAmount] = useState('1');
  const stake = Number(amount);
  const valid = stake >= .01 && stake <= 1000000 && Math.abs(stake*100-Math.round(stake*100))<1e-7;
  const audit = useMemo(()=>valid ? auditRound(round,stake) : null,[round,stake,valid]);
  const {target,multipliers,structure} = round.terms;
  return <div className="space-y-3 text-xs leading-relaxed">
    <h3 className="text-base font-bold">Current deal · {pct(target)} target</h3>
    <p>Card ×{multipliers.card} (1/10) · Rank ×{multipliers.rank} (1/7) · Color & River ×{multipliers.colorRiver} (1/8). Bonuses multiply positive profit only.</p>
    <label>Test stake per position ($) <input type="number" min="0.01" max="1000000" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)} className="w-28 rounded border border-current bg-transparent p-2" /></label>
    {!audit ? <p>Enter $0.01–$1,000,000 in whole cents.</p> : <>
      <p>406 flop completions · {round.turn ? '28 possible rivers' : 'Deal Turn for River odds'}. Model includes ties and bonuses before rounding. Cent RTP uses the test stake and separate rounding of wins and bonuses. Highlighted values differ from target.</p>
      <div className="overflow-x-auto"><table className="w-full whitespace-nowrap text-right tabular-nums [&_td]:p-1 [&_th]:p-1">
        <thead><tr>{['Board','Position','Wins','Ties','Odds : 1','Base','Bonus','Model','Cent RTP'].map(t=><th key={t}>{t}</th>)}</tr></thead>
        <tbody>{audit.rows.map(({board,label,o,n,hits,ties,base,extra,rounded})=><tr key={board+label} className="border-t border-current/20">
          <td className="capitalize">{board}</td><td>{label}</td>
          {!o || o.locked ? <td colSpan={7} className="opacity-60">{o ? 'Locked' : 'Awaiting Turn'}</td> : <>
            <td>{hits}/{n}</td><td>{ties}</td><td>{o.payout.toFixed(5)}</td><td>{pct(base/n)}</td><td>{pct(extra/n)}</td>
            {[(base+extra)/n,rounded/n].map((v,i)=><td key={i} className={Math.abs(v-target)>1e-10?'text-red-300 font-bold':''}>{pct(v)}</td>)}
          </>}
        </tr>)}</tbody>
      </table></div>
      <h3 className="pt-3 text-base font-bold">Ante analysis · {formatMoney(round.ante)}</h3>
      <p>Separate from position RTP. Assumes the current wagers stay fixed, no fold and no additional bets. Based on {audit.total} possible {round.turn?'rivers given the Turn':'completions with no River bet'}. This is not a long-run strategy estimate.</p>
      <p>Qualifying boards: {audit.counts.map((n,i)=>`${i}: ${pct(n/audit.total)}`).join(' · ')}</p>
      <table className="w-full text-right tabular-nums [&_td]:py-1"><thead><tr><th className="text-left">Structure</th><th>Stake returned</th><th>Bonus RTP</th><th>Ante RTP</th><th>Edge</th></tr></thead>
      <tbody>{audit.structures.map(s=><tr key={s.id} className={structure===s.id?'font-bold':'opacity-75'}><td className="text-left">{s.id} · {s.name} {structure===s.id?'(active)':''}</td><td>{pct(s.pushOrBetter)}</td><td>{pct(s.extra)}</td><td>{pct(s.expected)}</td><td>{pct(1-s.expected)}</td></tr>)}</tbody></table>
    </>}
  </div>;
}