import { amt, band, fdate, inr, isOpen, money, num, score } from '../../shared/logic';
import { icpOf, marketOf, mkt } from '../../shared/markets';
import type { Deal, Person } from '../../shared/types';
import { useStore } from '../store';
import { Av, B, SortHead, sortBy, TierChip, useOpen, useSort } from '../ui';

export function Companies() {
  const { deals, S } = useStore();
  const open$ = useOpen();
  const [sort, toggle] = useSort(['value', -1], ['name']);
  const m = new Map<string, { name: string; domain?: string; industry?: string; hq?: string; employees?: number | null; deals: Deal[] }>();
  for (const d of deals) {
    const k = (d.domain || d.company || '').toLowerCase();
    const c = m.get(k) || { name: d.company, domain: d.domain, industry: d.industry, hq: d.hq, employees: d.employees, deals: [] };
    c.deals.push(d); if (+(d.employees || 0) > +(c.employees || 0)) c.employees = d.employees; m.set(k, c);
  }
  const cs = [...m.values()].map(c => ({ ...c, value: c.deals.filter(isOpen).reduce((a, d) => a + amt(d, S), 0), last: c.deals.map(d => d.lastTouchAt || d.receivedAt).sort().pop() || '', tier: Math.min(...c.deals.map(d => score(d).tier)) }));
  const key: Record<string, (c: typeof cs[number]) => string | number> = { name: c => c.name, emp: c => +(c.employees || 0), value: c => c.value, tier: c => c.tier, last: c => c.last };
  const rows = sortBy(cs, key[sort[0]], sort[1]);
  return (
    <section className="view on" id="v-companies"><div className="vh"><div><h1>Companies</h1><p className="mute sm" style={{ margin: '6px 0 0' }}>{cs.length} companies</p></div></div>
      <div className="card" style={{ padding: '6px 10px' }}><div className="scroll"><table className="stack">
        <SortHead sort={sort} onSort={toggle} cols={[['name', 'Company'], ['emp', 'Employees'], ['', 'Industry, market and ICP'], ['tier', 'Best tier'], ['value', 'Open value'], ['', 'Deals'], ['last', 'Last activity']]} />
        <tbody>{rows.map(c => <tr key={c.name + c.domain} {...open$(c.deals[0].id)}>
          <td><B>{c.name}</B><br /><span className="sm mute">{c.domain || ''}{c.hq ? ' · ' + c.hq : ''}</span></td>
          <td>{c.employees ? num(c.employees) : '–'}<br /><span className="sm mute">{band(+(c.employees || 0))}</span></td>
          <td className="sm">{c.industry || ''}<br /><span className="mute">{mkt(marketOf(c.deals[0])).name}</span>{[...new Set(c.deals.flatMap(d => icpOf(d).map(x => x.seg)))].map(x => <span key={x}> <span className="chip icp">{x}</span></span>)}</td><td><TierChip t={c.tier} /></td><td>{marketOf(c.deals[0]) === 'IN' ? inr(c.value) : <>{money(c.deals[0], c.value, S, true)}<span className="eq">≈ {inr(c.value)}</span></>}</td>
          <td className="sm">{c.deals.map(d => d.stage).join(', ')}</td><td className="sm">{fdate(c.last)}</td>
        </tr>)}</tbody></table></div></div>
    </section>
  );
}

export function Contacts() {
  const { deals } = useStore();
  const open$ = useOpen();
  const [sort, toggle] = useSort(['company', 1], ['name', 'company', 'role']);
  const ps: (Person & { company: string; deal: Deal; last: string })[] = [];
  for (const d of deals) for (const p of d.stakeholders || []) ps.push({ ...p, company: d.company, deal: d, last: d.lastTouchAt || d.receivedAt });
  const key: Record<string, (p: typeof ps[number]) => string> = { name: p => p.name, company: p => p.company, role: p => p.role || '', last: p => p.last || '' };
  const rows = sortBy(ps, key[sort[0]], sort[1]);
  return (
    <section className="view on" id="v-contacts"><div className="vh"><div><h1>Contacts</h1><p className="mute sm" style={{ margin: '6px 0 0' }}>{ps.length} contacts · {ps.filter(p => p.verified).length} verified</p></div></div>
      <div className="card" style={{ padding: '6px 10px' }}><div className="scroll"><table className="stack">
        <SortHead sort={sort} onSort={toggle} cols={[['name', 'Name'], ['', 'Title'], ['company', 'Company'], ['role', 'Buying role'], ['', 'Email'], ['last', 'Last activity']]} />
        <tbody>{rows.map((p, i) => <tr key={p.deal.id + p.name + i} {...open$(p.deal.id)}>
          <td><Av n={p.name} /> <B>{p.name}</B> <span className={p.verified ? 'v' : 'nv'}>{p.verified ? 'verified' : ''}</span></td>
          <td className="sm">{p.title || ''}</td><td className="sm">{p.company}</td><td className="sm">{p.role || 'Unknown'}</td><td className="sm">{p.email || ''}</td><td className="sm">{fdate(p.last)}</td>
        </tr>)}</tbody></table></div></div>
    </section>
  );
}
