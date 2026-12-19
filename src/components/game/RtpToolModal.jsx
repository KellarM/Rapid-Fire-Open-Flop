import React, {useState,useEffect} from 'react';
import {base44} from '@/api/base44Client';
import {getSavedRtpSettings, saveRtpSettings} from '@/lib/game/rtpTool';
import {getRtpSnapshot,subscribeRtpSnapshot} from '@/lib/game/rtpVerification';
import RoundReturns from '@/components/game/RoundReturns';

export default function RtpToolModal({onClose}) {
  const [round,setRound] = useState(getRtpSnapshot);
  const [saved,setSaved] = useState(getSavedRtpSettings);
  const [target,setTarget] = useState(saved.cardTarget);
  const [enabled,setEnabled] = useState(saved.enabled);
  const [saving,setSaving] = useState(false);
  const [message,setMessage] = useState('');
  useEffect(()=>subscribeRtpSnapshot(setRound),[]);
  async function save(e) {
    e.preventDefault();
    const value = Number(target);
    setSaving(true);
    try {
      const {data} = await base44.functions.invoke('gameConfig',{action:'set',rtpToolEnabled:enabled,cardRtpTarget:value,rankRtpTarget:value});
      if (!data?.ok) throw new Error();
      setSaved(saveRtpSettings({enabled,cardTarget:value,rankTarget:value}));
      setMessage('Saved for the next deal. Other devices pick up changes on reload.');
    } catch { setMessage('Not saved. Check your admin sign-in and connection.'); }
    finally { setSaving(false); }
  }
  return <div className="fixed inset-0 z-[2000] grid place-items-center bg-black/85 p-3">
    <section role="dialog" aria-label="RTP control" className="max-h-[90dvh] w-full max-w-4xl overflow-y-auto rounded-2xl border-2 border-amber-600 bg-stone-950 p-5 text-sm text-amber-100">
      <header className="flex justify-between gap-3"><h2 className="text-xl font-bold text-amber-300">RTP control · Option B</h2><button onClick={onClose} disabled={saving}>Close</button></header>
      <p className="my-3">All 25 positions · Bonuses included · Ante excluded · Saved target {saved.cardTarget}%</p>
      <form onSubmit={save} onChange={()=>setMessage('')} className="flex flex-wrap items-center gap-4">
        <label>Target (%) <input type="number" required min="0.0001" max="100" step="0.0001" value={target} onChange={e=>setTarget(e.target.value)} className="w-28 rounded border border-current bg-transparent p-2" /></label>
        <label><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)} /> Show theoretical RTP badges</label>
        <button disabled={saving} className="rounded bg-amber-300 px-4 py-2 font-bold text-stone-950">{saving?'Saving…':'Save for next deal'}</button>
      </form>
      <p role="status" className="mt-2 text-amber-300">{message}</p>
      <p className="my-3 text-xs">Admin changes only. Badges check unrounded pricing, not cash returns. This analysis is not regulatory certification.</p>
      <hr className="my-4 border-amber-800" />
      {round ? <RoundReturns round={round}/> : <p>Deal a flop to review position returns and compare Ante structures A–F using your bets.</p>}
    </section>
  </div>;
}