/* Pipeline by market (local currency with the Indian equivalent) and by ideal customer profile. */
import { amt, inr, isOpen, prob } from '../../shared/logic';
import { fmtCur, fx, ICP_WHY, ICPS, icpOf, marketOf, MARKETS } from '../../shared/markets';
import type { Deal, Settings } from '../../shared/types';
import { Fr } from '../ui';

export function MarketCard({ deals, S }: { deals: Deal[]; S: Settings }) {
  const open = deals.filter(isOpen);
  const rows = MARKETS.map(m => {
    const ds = open.filter(d => marketOf(d) === m.id), v = ds.reduce((a, d) => a + amt(d, S), 0), w = ds.reduce((a, d) => a + amt(d, S) * prob(d.stage, S) / 100, 0);
    const won = deals.filter(d => d.stage === 'Won' && marketOf(d) === m.id).length;
    return { m, n: ds.length, v, w, won, rate: fx(m.cur, S) };
  });
  return (
    <div className="card"><h2>Pipeline by market</h2>
      <table className="mkt"><thead><tr><th>Market</th><th>Open</th><th style={{ textAlign: 'right' }}>Open value</th></tr></thead>
        <tbody>{rows.map(r => <tr key={r.m.id}>
          <td><b style={{ fontWeight: 500 }}>{r.m.name}</b> <span className="sm mute">{r.m.cur}</span><br /><span className="sm mute">{r.m.status}</span></td>
          <td>{r.n}{r.won ? <span className="eq">{r.won} won</span> : null}</td>
          <td style={{ textAlign: 'right' }}>{!r.n ? '–' : r.m.cur === 'INR' ? inr(r.v) : fmtCur(r.v / r.rate, r.m.cur)}
            {r.n > 0 && <span className="eq">{r.m.cur !== 'INR' ? `≈ ${inr(r.v)} · ` : ''}weighted {inr(r.w)}</span>}</td>
        </tr>)}</tbody></table>
      <p className="sm mute" style={{ margin: '8px 0 0' }}>Foreign deals are quoted in local currency and converted to rupees for every total. Rates (₹ per unit) are set in Deal sizing. US projects are planned for 2027.</p></div>
  );
}

export function IcpCard({ deals, S }: { deals: Deal[]; S: Settings }) {
  const open = deals.filter(isOpen);
  const seg = [...ICPS, 'Outside ICP'] as const;
  const rows = seg.map(s => {
    const ds = open.filter(d => (s === 'Outside ICP' ? !icpOf(d).length : icpOf(d).some(x => x.seg === s)));
    return [s, ds.length, ds.reduce((a, d) => a + amt(d, S), 0)] as const;
  });
  const mx = Math.max(1, ...rows.map(r => r[2]));
  const inIcp = open.filter(d => icpOf(d).length), share = open.length ? Math.round(inIcp.length / open.length * 100) : 0;
  return (
    <div className="card"><h2>Ideal customer profile</h2>
      <p className="sm mute" style={{ margin: '-6px 0 8px' }}>{share}% of open deals fit the ICP. A deal can match more than one segment.</p>
      <div className="fun">{rows.map(r => <Fr key={r[0]} label={r[0]} w={r[2] / mx * 100} right={`${r[1]} · ${inr(r[2])}`} />)}</div>
      <details style={{ marginTop: 8 }}><summary className="sm">Why these segments</summary>
        {ICPS.map(s => <p className="sm" key={s} style={{ margin: '6px 0 0' }}><b style={{ fontWeight: 500 }}>{s}.</b> {ICP_WHY[s]}</p>)}</details></div>
  );
}
