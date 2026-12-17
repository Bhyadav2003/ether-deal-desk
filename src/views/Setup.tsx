import { useState } from 'react';
import { prob, STAGES } from '../../shared/logic';
import type { Settings } from '../../shared/types';
import { useStore } from '../store';
import { Field } from '../ui';
import { FX_DEF, ICP_WHY, ICPS, MARKETS } from '../../shared/markets';

const F: [keyof Settings, string][] = [['builderShare', 'Builders, % of employees'], ['builderPrice', 'Price per builder, ₹ a month'], ['userShare', 'App users, % of employees'], ['userPrice', 'Price per app user, ₹ a month'], ['vpcFee', 'Own VPC deployment, ₹ a year'], ['onpremFee', 'On-prem deployment, ₹ a year'], ['modelPerHead', 'Model usage per employee, ₹ a month']];
const W: [string, number][] = [['Company size', 25], ['Stakeholder seniority', 20], ['Use-case breadth', 15], ['Intent signals', 15], ['Fit: ICP industry (logistics, compliance, insurance) 10, other ops-heavy 6; messy internal ops 5 or named systems 3', 15], ['Engagement', 10]];

export default function Setup() {
  const { S, canEdit, saveSettings, loadSample } = useStore();
  const ed = canEdit('setup');
  const [msg, setMsg] = useState('');

  async function sample() {
    setMsg('Loading…');
    try { const n = await loadSample(); setMsg(n ? `${n} loaded.` : 'Already loaded.'); } catch (e) { setMsg((e as Error).message); }
  }

  return (
    <section className="view on" id="v-setup"><div className="vh"><div><h1>Deal sizing and priority settings</h1><p className="mute" style={{ margin: '6px 0 0' }}>How deals are valued, scored and forecast. Changes apply to every deal and are saved for the team.</p></div></div>
      <div className="as">
        <div className="card"><h2>Deal sizing</h2><p className="sm mute" style={{ marginTop: 0 }}>Placeholder prices: Ether has not published pricing. Replace them with the real price book. A deal's own amount, when set, overrides the estimate.</p>
          <form onSubmit={e => e.preventDefault()}>{F.map(([k, l]) => <label key={k}>{l}<Field type="number" min="0" step="any" disabled={!ed} value={S[k] as number} onCommit={v => saveSettings({ [k]: +v || 0 })} /></label>)}</form></div>
        <div className="card"><h2>Markets and exchange rates</h2><p className="sm mute" style={{ marginTop: 0 }}>Foreign deals are quoted in their own currency. These rates turn them into an Indian-equivalent size for every total and forecast. Defaults are approximate; use your finance team's rate.</p>
          <table><tbody><tr><th>Market</th><th>Status</th><th>₹ per unit</th></tr>{MARKETS.map(m => <tr key={m.id}><td className="sm">{m.name} · {m.cur}</td><td className="sm">{m.status}</td><td>{m.cur === 'INR' ? '1' : <Field type="number" min="0" step="any" style={{ width: 90 }} aria-label={`Rupees per ${m.cur}`} disabled={!ed} value={(S.fx || FX_DEF)[m.cur] ?? FX_DEF[m.cur]}
            onCommit={v => { const n = +v; if (n > 0) saveSettings({ fx: { ...(S.fx || {}), [m.cur]: n } }); }} />}</td></tr>)}</tbody></table></div>
        <div className="card"><h2>Ideal customer profile</h2><p className="sm mute" style={{ marginTop: 0 }}>Where Ether wins most naturally. Deals that match score higher on Fit and carry an ICP tag.</p>
          {ICPS.map(i => <p className="sm" key={i} style={{ margin: '0 0 8px' }}><span className="chip icp">{i}</span> {ICP_WHY[i]}</p>)}</div>
        <div className="card"><h2>Priority score</h2><table><tbody><tr><th>Factor</th><th>Points</th></tr>{W.map(r => <tr key={r[0]}><td className="sm">{r[0]}</td><td>{r[1]}</td></tr>)}</tbody></table>
          <p className="sm mute">Tier 1: score 75+ or 5,000+ employees, reply within 2 hours. Tier 2: 50 to 74, same day. Tier 3: under 50 or under 1,000 employees, nurture.</p></div>
        <div className="card"><h2>Stage probability</h2><table><tbody><tr><th>Stage</th><th>Win probability, %</th></tr>
          {STAGES.map(s => <tr key={s}><td className="sm">{s}</td><td><Field type="number" min="0" max="100" style={{ width: 90 }} aria-label={`${s} probability`} disabled={!ed} value={prob(s, S)}
            onCommit={v => saveSettings({ prob: { ...S.prob, [s]: Math.max(0, Math.min(100, +v || 0)) } })} /></td></tr>)}</tbody></table>
          <p className="sm mute">Need sample data? <button className="q" style={{ minHeight: 32, padding: '3px 10px' }} disabled={!ed} onClick={sample}>Load sample deals</button> <span>{msg}</span></p></div>
      </div>
    </section>
  );
}
