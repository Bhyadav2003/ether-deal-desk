/* Business logic ported from ether-deal-desk-reference.html. Keep this in step with the reference:
   scoring, sizing, stage probabilities, routing, deployments and access all live here and are
   used by both the browser and the server. */
import type { Deal, Extracted, Level, Member, Person, Settings, VerifyParsed } from './types';
import { FX_DEF, fmtCur, fx, icpOf, marketOf, mkt } from './markets';

export const STAGES = ['New inbound', 'Qualified', 'Discovery booked', 'Use-case workshop', 'Guided trial', 'Proposal', 'Security & procurement', 'Won', 'Lost', 'Nurture'];
export const BOARD = STAGES.slice(0, 8);
export const CLOSED = ['Won', 'Lost', 'Nurture'];
export const OPENST = BOARD.slice(0, 7);
export const PROB_DEF: Record<string, number> = { 'New inbound': 5, 'Qualified': 10, 'Discovery booked': 20, 'Use-case workshop': 35, 'Guided trial': 50, 'Proposal': 65, 'Security & procurement': 80, 'Won': 100, 'Lost': 0, 'Nurture': 0 };
export const ROLES = ['Champion', 'Economic buyer', 'IT / security', 'Procurement', 'User', 'Unknown'];
export const SEN: Record<string, string> = { cxo: 'CXO or founder', vp: 'VP', director: 'Director or head', manager: 'Manager', ic: 'Individual contributor' };
export const DEPS = ['Not stated', 'Ether cloud', 'Own VPC', 'On-prem'];
const OPS = /retail|logist|bank|bfsi|financ|insur|staff|health|hospital|telecom|manufact|fmcg|food|hospitality|pharma|e-?commerce|supply/i;
export const DEF: Settings = { builderShare: 5, builderPrice: 1500, userShare: 40, userPrice: 250, vpcFee: 1500000, onpremFee: 4000000, modelPerHead: 0, aes: 'Riya, Arjun, Meera', fdes: 'Karan, Sana, Aditya, Ishita, Vivek', prob: PROB_DEF, fx: { ...FX_DEF } };
export const FDE_TEAM = [
  { n: 'Karan', full: 'Karan Mehta', focus: 'BFSI, on-prem and core banking' },
  { n: 'Sana', full: 'Sana Qureshi', focus: 'Healthcare, pharma and data privacy' },
  { n: 'Aditya', full: 'Aditya Rao', focus: 'Telecom and contact-centre AI' },
  { n: 'Ishita', full: 'Ishita Banerjee', focus: 'Retail, quick commerce and supply chain' },
  { n: 'Vivek', full: 'Vivek Nair', focus: 'Manufacturing and SAP integrations' },
];
export const CAP = 22;
export const DSTAGES = ['Scoping', 'Security review', 'Build', 'UAT', 'Sign-offs', 'Live', 'Hypercare'];
export const CASES: Record<string, [string, string, string]> = {
  calls: ['Support call review', 'Eternal support', 'An agent reviews delivery partner support calls at about 95% accuracy, for about ₹0.20 a call instead of ₹60, and can score every call.'],
  hiring: ['Talentflow hiring app', 'Blinkit people team', 'Built by one manager; now handles 80% of Blinkit store manager hiring.'],
  close: ['Month-end close app', 'Eternal finance', 'A deputy manager rebuilt the close on Ether; retiring the old software saves about ₹1.8 Cr a year.'],
  treasury: ['Treasury app', 'Eternal treasury', 'Two people built a treasury app over Diwali for about ₹17,000 Cr of assets; in final testing.'],
  oncall: ['On-call triage agent', 'Eternal engineering', 'A Slack agent triages tickets and runs data investigations: 10,000+ tasks, about 2,500 engineer hours saved.'],
  partner: ['Delivery partner requests agent', 'Zomato central logistics', 'Vehicle-change requests resolved in 2 to 3 hours instead of 7 to 8; satisfaction up from 65% to 70–75%.'],
  pricing: ['Poultry pricing engine', 'Hyperpure category team', 'Daily prices for 11 cities set in under 25 minutes instead of five and a half hours.'],
  inventory: ['Offer inventory agent', 'District, UAE dining', 'Manages restaurant offer inventory; booking losses down nearly 37%, about ₹41.5 L a month.'],
  portfolio: ['Portfolio management app', 'Built by an intern', 'Used daily by 1,239 account managers.'],
  repairs: ['Store repair prioritisation', 'Blinkit stores', 'Teams prioritise and handle store repair requests such as cold room fixes on Ether.'],
};
const REG = /bfsi|bank|insur|broking|financ|health|hospital|pharma|telecom/i;
export const PROOF = `Ether facts you may cite (from Ether's launch blog, Dec 2026):
- Ran for nine months inside Eternal (Zomato, Blinkit, District, Hyperpure): 3,363 builders, 5,000+ apps, workflows and agents, used by 15,000+ colleagues.
- Support call review agent: about 95% accuracy, about Rs 0.20 per review versus Rs 60 manually.
- Blinkit's Talentflow hiring app handles 80% of store manager hiring.
- Finance team replaced month-end close software with an app on Ether, saving about $200K a year.
- On-call triage Slack agent: 10,000+ tasks, about 2,500 engineer hours saved.
- Delivery partner vehicle-change requests: resolution down from 7-8 hours to 2-3 hours.
- Hyperpure poultry pricing for 11 cities: from 5.5 hours to under 25 minutes.
- District restaurant offer inventory agent: booking losses down nearly 37%.
- Deployment: Ether cloud (Mumbai region), customer VPC, or fully on-premise. Models: OpenAI, Anthropic, Google Gemini or customer's own endpoint.
- 1,100+ connectors plus custom connectors. Identity provider sign-in, roles, scoped permissions, full audit trail, spend limits, guardrails such as masking personal data.
- Contact page offers: a live walkthrough on the customer's use case, a connector review, and a guided trial under their own permissions.`;

export const EXTRACT = `You turn an inbound enterprise sales email into a deal record for a sales team. Return ONLY JSON with these keys:
{"company":string,"domain":string,"industry":string,"hq":string,"employees":number|null,"from":{"name":string,"title":string,"email":string},"stakeholders":[{"name":string,"title":string,"email":string,"role":"Champion"|"Economic buyer"|"IT / security"|"Procurement"|"User"|"Unknown"}],"useCases":[short noun phrases],"deployment":"Not stated"|"Ether cloud"|"Own VPC"|"On-prem","systems":[tool names mentioned],"signals":{"timeline":bool,"replacing":bool,"security":bool},"seniority":"cxo"|"vp"|"director"|"manager"|"ic","subject":string,"summary":string}
Rules: use only what the email states. "hq" is "City, Country" when the country is stated or obvious. employees only if the email states a headcount, else null. Include the sender and everyone in CC in stakeholders. "timeline" = a date, quarter or urgency; "replacing" = an existing tool or contract being replaced; "security" = security review, data residency, VPC or on-prem. Domain from the sender's email. Use empty strings when unknown.`;

/* helpers */
export const now = () => Date.now();
export const hrs = (a: string | number | Date | undefined, b: string | number | Date) => (+new Date(b) - +new Date(a as string)) / 36e5;
export const days = (iso?: string): number | null => (iso ? Math.floor((now() - +new Date(iso)) / 864e5) : null);
export const ymd = (d: Date) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const today = () => ymd(new Date());
export const fdate = (iso?: string) => (iso ? new Date(iso.length === 10 ? iso + 'T00:00' : iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '');
export const inr = (v?: number) => { v = Math.round(v || 0); return v >= 1e7 ? '₹' + (v / 1e7).toFixed(2) + ' Cr' : v >= 1e5 ? '₹' + (v / 1e5).toFixed(1) + ' L' : '₹' + v.toLocaleString('en-IN'); };
export const num = (v: unknown) => (+(v as number) || 0).toLocaleString('en-IN');
export const list = (s: unknown) => String(s || '').split(',').map(x => x.trim()).filter(Boolean);
export const band = (e?: number | null) => (!e ? 'Unknown' : e > 5000 ? '5,000+' : e > 1000 ? '1,001–5,000' : e > 200 ? '201–1,000' : e > 50 ? '51–200' : '1–50');
export const isOpen = (d: Deal) => !CLOSED.includes(d.stage);
export const uid = (p?: string) => (p || 'd') + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const prob = (st: string, S: Settings) => +((S.prob || PROB_DEF)[st] ?? PROB_DEF[st] ?? 0);
export const first = (n?: string) => String(n || '').split(/\s+/)[0];

export interface Score { parts: [string, number, number][]; total: number; tier: number }
export function score(d: Deal): Score {
  const E = +(d.employees || 0) || 0;
  const size = E >= 5000 ? 25 : E > 1000 ? 18 : E > 200 ? 8 : 0;
  const it = (d.stakeholders || []).some(s => /\bIT\b|security|CIO|CISO|CTO|infosec/i.test((s.title || '') + ' ' + (s.role || ''))) ? 4 : 0;
  const sen = Math.min(20, (({ cxo: 20, vp: 16, director: 12, manager: 6, ic: 2 } as Record<string, number>)[d.seniority || ''] || 0) + it);
  const uc = Math.min(15, 5 * (d.useCases || []).length);
  const sg = d.signals || {}, sig = 5 * (['timeline', 'replacing', 'security'] as const).filter(k => sg[k]).length;
  // Fit: Ether's ICP (logistics, compliance, insurance) scores highest, other ops-heavy industries next,
  // plus evidence of messy internal ops (spreadsheets, email approvals...) or, failing that, named systems.
  const ic = icpOf(d), core = ic.some(x => x.seg !== 'Messy internal ops'), messy = ic.some(x => x.seg === 'Messy internal ops');
  const fit = Math.min(15, (core ? 10 : OPS.test(d.industry || '') ? 6 : 0) + (messy ? 5 : (d.systems || []).length ? 3 : 0));
  const en = d.engagement || {}, eng = (en.replied ? 4 : 0) + (en.meeting ? 4 : 0) + (en.more ? 2 : 0);
  const parts: [string, number, number][] = [['Company size', size, 25], ['Stakeholder seniority', sen, 20], ['Use-case breadth', uc, 15], ['Intent signals', sig, 15], ['Fit: ICP and messy ops', fit, 15], ['Engagement', eng, 10]];
  const total = parts.reduce((a, p) => a + p[1], 0);
  let tier = E && E < 1000 ? 3 : (total >= 75 || E >= 5000) ? 1 : total >= 50 ? 2 : 3;
  if (d.tierOverride) tier = +d.tierOverride;
  return { parts, total, tier };
}
export function size(d: Deal, S: Settings) {
  const E = +(d.employees || 0) || 0, n = (d.useCases || []).length;
  const dep = d.deployment === 'Own VPC' ? +S.vpcFee : d.deployment === 'On-prem' ? +S.onpremFee : 0;
  const val = (x: number) => x * S.builderShare / 100 * S.builderPrice * 12 + x * S.userShare / 100 * S.userPrice * 12 + x * S.modelPerHead * 12;
  const landE = Math.round(E * Math.min(.4, .1 * Math.max(1, n)));
  return { land: E ? val(landE) + dep : 0, expand: E ? val(E) + dep : 0, landE };
}
/** The deal's currency and its rupee rate. */
export const curOf = (d: Deal, S: Settings) => { const c = mkt(marketOf(d)).cur; return { cur: c, rate: fx(c, S) }; };
/** Deal value in rupees: its own amount converted, else the estimate (which is in rupees). */
export const amt = (d: Deal, S: Settings) => (+(d.amount || 0) > 0 ? +(d.amount as number) * curOf(d, S).rate : size(d, S).land);
/** A rupee value shown in the deal's currency, with the Indian equivalent for foreign deals. */
export function money(d: Deal, inrV: number, S: Settings, short = false) {
  const { cur, rate } = curOf(d, S);
  if (cur === 'INR') return inr(inrV);
  return short ? fmtCur(inrV / rate, cur) : `${fmtCur(inrV / rate, cur)} (≈ ${inr(inrV)})`;
}
export const closeOf = (d: Deal) => d.closeDate || ymd(new Date(new Date(d.receivedAt || now()).getTime() + 60 * 864e5));
export const isForm = (d: Pick<Deal, 'channel'>) => /form/i.test(d.channel || '');
export const SRCN = (d: Pick<Deal, 'channel'>) => (isForm(d) ? 'Website form' : 'Email');
export const BAND_EMP: Record<string, number> = { '1–50 employees': 25, '51–200 employees': 120, '201–1,000 employees': 600, '1,001–5,000 employees': 3000, '5,000+ employees': 5000 };
export const FORM_SIZES = Object.keys(BAND_EMP);
export const sla = (t: number) => (t === 1 ? 2 : t === 2 ? 8 : 72);
export function stalled(d: Deal) { if (!isOpen(d) || d.stage === 'New inbound') return false; return (days(d.lastTouchAt || d.receivedAt) as number) >= 7 || !!(d.nextDate && d.nextDate < today()); }
export const waitingList = (deals: Deal[]) => deals.filter(d => !d.firstReplyAt && d.stage !== 'Lost');

/** The reference's save(): merge a patch into a deal, stamping stage-change dates. */
export function applyPatch(d: Deal, patch: Partial<Deal>): Deal {
  const p: Partial<Deal> = { ...patch };
  const at = new Date().toISOString();
  if (p.stage && p.stage !== d.stage) { p.stageAt = at; if (['Lost', 'Nurture'].includes(p.stage) && !CLOSED.includes(d.stage)) p.lostFrom = d.stage; }
  if (p.stage === 'Won' && d.stage !== 'Won') p.wonAt = at;
  if (p.stage === 'Lost' && d.stage !== 'Lost') p.lostAt = at;
  return { ...d, ...p, updatedAt: at };
}

/* team and access */
export const MODS: [string, string][] = [['dashboard', 'Dashboard'], ['analytics', 'Analytics'], ['inbound', 'Inbound desk'], ['deals', 'Deals'], ['conversations', 'Conversations'], ['deployments', 'Deployment center'], ['companies', 'Companies'], ['contacts', 'Contacts'], ['tasks', 'Tasks'], ['team', 'Team and access'], ['setup', 'Deal sizing and priority']];
export const VIEWS = MODS.map(m => m[0]);
export const RDEF: Record<string, Partial<Record<string, Level>> & { all?: Level }> = {
  'Admin': { all: 'edit' },
  'Sales leader': { dashboard: 'edit', analytics: 'edit', inbound: 'edit', deals: 'edit', conversations: 'edit', deployments: 'view', companies: 'edit', contacts: 'edit', tasks: 'edit', team: 'view', setup: 'edit' },
  'Account executive': { dashboard: 'view', analytics: 'view', inbound: 'edit', deals: 'edit', conversations: 'view', deployments: 'view', companies: 'edit', contacts: 'edit', tasks: 'edit', team: 'none', setup: 'view' },
  'Forward-deployed engineer': { dashboard: 'view', analytics: 'none', inbound: 'none', deals: 'view', conversations: 'view', deployments: 'edit', companies: 'view', contacts: 'view', tasks: 'edit', team: 'none', setup: 'none' },
  'Leadership viewer': { dashboard: 'view', analytics: 'view', inbound: 'view', deals: 'view', conversations: 'none', deployments: 'view', companies: 'view', contacts: 'view', tasks: 'none', team: 'none', setup: 'view' },
};
export const RDESC: Record<string, string> = { 'Admin': 'Full control, including roles, access and settings', 'Sales leader': 'Runs the pipeline and settings; sees deployments', 'Account executive': 'Works inbound and deals; reads deployments', 'Forward-deployed engineer': 'Owns deployments; reads deals and accounts', 'Leadership viewer': 'Read-only dashboards and pipeline' };
export const DEF_TEAM: Member[] = [
  { id: 'm1', name: 'Bhupender', email: 'bhupender@ether.example', title: 'Deal desk owner', role: 'Admin', status: 'Active' },
  { id: 'm2', name: 'Neel Kapoor', email: 'neel.kapoor@ether.example', title: 'Head of Enterprise Sales', role: 'Sales leader', status: 'Active' },
  { id: 'm3', name: 'Riya Sharma', email: 'riya.sharma@ether.example', title: 'Enterprise AE, West and South', role: 'Account executive', status: 'Active' },
  { id: 'm4', name: 'Arjun Malhotra', email: 'arjun.malhotra@ether.example', title: 'Enterprise AE, BFSI', role: 'Account executive', status: 'Active' },
  { id: 'm5', name: 'Meera Iyer', email: 'meera.iyer@ether.example', title: 'Enterprise AE, mid-market', role: 'Account executive', status: 'Active' },
  { id: 'm6', name: 'Karan Mehta', email: 'karan.mehta@ether.example', title: 'FDE, BFSI and on-prem', role: 'Forward-deployed engineer', status: 'Active' },
  { id: 'm7', name: 'Sana Qureshi', email: 'sana.qureshi@ether.example', title: 'FDE, healthcare and pharma', role: 'Forward-deployed engineer', status: 'Active' },
  { id: 'm8', name: 'Aditya Rao', email: 'aditya.rao@ether.example', title: 'FDE, telecom and CX', role: 'Forward-deployed engineer', status: 'Active' },
  { id: 'm9', name: 'Ishita Banerjee', email: 'ishita.banerjee@ether.example', title: 'FDE, retail', role: 'Forward-deployed engineer', status: 'Active' },
  { id: 'm10', name: 'Vivek Nair', email: 'vivek.nair@ether.example', title: 'FDE, manufacturing', role: 'Forward-deployed engineer', status: 'Active' },
  { id: 'm11', name: 'Tanvi Rao', email: 'tanvi.rao@ether.example', title: "Founder's office", role: 'Leadership viewer', status: 'Invited' },
];
export const AES = (team: Member[]) => team.filter(m => m.role === 'Account executive' && m.status !== 'Suspended').map(m => first(m.name));
export const FDES = (team: Member[]) => team.filter(m => m.role === 'Forward-deployed engineer' && m.status !== 'Suspended').map(m => first(m.name));
export function acc(mod: string, m: Member | undefined): Level {
  if (!m || m.status === 'Suspended') return 'none';
  const r = RDEF[m.role] || {};
  return (m.access && m.access[mod]) || r[mod] || r.all || 'none';
}
const RANK: Record<Level, number> = { none: 0, view: 1, edit: 2 };
export const atLeast = (have: Level, need: Level) => RANK[have] >= RANK[need];

/* deployments */
export function comp(d: Deal) {
  const i = (d.industry || '').toLowerCase(), m = marketOf(d);
  if (m !== 'IN') return compIntl(d, m, i);
  const c = ['DPDP Act 2023: notice, consent, purpose limits and breach reporting for personal data', 'CERT-In directions (2022): report cyber incidents within 6 hours and keep logs for 180 days'];
  if (/bank|nbfc|financ/.test(i)) c.push('RBI Master Direction on outsourcing of IT services (2023): due diligence, audit rights, exit plan', 'RBI rules on storing payment system data only in India');
  if (/insur/.test(i)) c.push('IRDAI information and cyber security guidelines (2023)');
  if (/broking|securit/.test(i)) c.push('SEBI cyber security and cyber resilience framework (CSCRF, 2024)');
  if (/health|hospital/.test(i)) c.push('Patient data: mask identifiers in prompts, log every access, keep data in the client tenant');
  if (/pharma/.test(i)) c.push('UCPMP 2024 pharma marketing code: review criteria for rep-call checks');
  if (/telecom/.test(i)) c.push('Telecom licence security conditions on subscriber data; call recording consent');
  if (/customer experience|bpm|bpo/.test(i)) c.push('Flow-down clauses from BFSI end clients (RBI, IRDAI audit rights); call recording consent');
  if (d.deployment === 'On-prem' || d.deployment === 'Own VPC') c.push('Data residency: data and model endpoints stay in the client environment in India');
  return c;
}
/** Starting checklist outside India. A prompt for the review, not legal advice: confirm with counsel. */
function compIntl(d: Deal, m: string, i: string) {
  const fin = /bank|financ|insur|takaful|payment/.test(i), ins = /insur|takaful/.test(i), c: string[] = [];
  if (m === 'SG') {
    c.push('PDPA 2012: consent, purpose limits, protection and data breach notification to the PDPC');
    if (fin) c.push('MAS Technology Risk Management Guidelines and MAS Outsourcing Guidelines (third-party and cloud risk)');
  }
  if (m === 'AE') {
    c.push('UAE Personal Data Protection Law (Federal Decree-Law 45 of 2021); DIFC or ADGM data protection rules if the client sits in a free zone');
    if (fin) c.push(ins ? 'Central Bank of the UAE insurance regulations, including outsourcing and IT controls' : 'Central Bank of the UAE outsourcing and IT controls');
  }
  if (m === 'JP') {
    c.push('APPI (Act on the Protection of Personal Information): purpose of use, cross-border transfer consent or equivalent safeguards');
    if (fin) c.push('FSA guidance on IT systems risk and outsourcing for financial institutions');
  }
  if (m === 'US') {
    c.push('State privacy laws where data subjects live (for example CCPA/CPRA in California); SOC 2 report usually requested');
    if (fin) c.push(ins ? 'State insurance data security laws based on the NAIC model law' : 'GLBA safeguards rule for customer financial data');
    if (/health|hospital/.test(i)) c.push('HIPAA business associate agreement for patient data');
  }
  c.push(`Data residency: agree where data and model endpoints run (${mkt(m).region})`, 'Confirm the list with the client\'s counsel: this is a starting checklist, not legal advice');
  return c;
}
export function defApprovals(d: Deal) {
  const r = REG.test(d.industry || ''), i = (d.industry || '').toLowerCase(), a: [string, string][] = [['Client InfoSec questionnaire', 'Client'], ['Data processing agreement', 'Both'], ['Ether legal counsel review', 'Ether']];
  if (/bank|nbfc|financ|insur/.test(i)) a.push(['Client IT outsourcing committee', 'Client']);
  if (/broking|securit/.test(i)) a.push(['Client compliance officer sign-off', 'Client']);
  if (/health|hospital|pharma/.test(i)) a.push(['Client DPO sign-off', 'Client']);
  a.push(['Change advisory board', 'Client'], ['Business UAT sign-off', 'Client']);
  return a.map(([name, owner]) => ({ name, owner, status: name === 'Ether legal counsel review' && !r ? 'Not needed' : 'Pending' }));
}
export const effAuto = (d: Deal) => { const p = d.dep || ({} as NonNullable<Deal['dep']>); return 4 * Math.max(1, (d.useCases || []).length) + 2 * (p.integrations || []).length + (({ 'Own VPC': 4, 'On-prem': 8, 'Ether cloud': 0 } as Record<string, number>)[d.deployment || ''] ?? 2) + (REG.test(d.industry || '') ? 3 : 0); };
export const eff = (d: Deal) => (+(d.dep?.effortDays || 0) > 0 ? +(d.dep!.effortDays as number) : effAuto(d));
export const remain = (d: Deal) => Math.max(0, eff(d) - (+(d.dep?.loggedHours || 0) || 0) / 8);
export const book30 = (d: Deal) => { const g = d.dep?.goLive ? Math.max(1, (+new Date(d.dep.goLive + 'T00:00') - now()) / 864e5) : 60; return remain(d) * Math.min(1, 30 / g); };
export const depLive = (d: Deal) => ['Live', 'Hypercare'].includes(d.dep?.stage || '');
export const depActive = (d: Deal) => !!d.dep && d.stage !== 'Lost' && d.stage !== 'Nurture';
export type Gate = [string, 'st-ok' | 'st-bl' | 'st-wt', number];
export function gate(d: Deal): Gate {
  const p = d.dep || ({} as NonNullable<Deal['dep']>), ap = (p.approvals || []).filter(a => a.status !== 'Not needed'), pend = ap.filter(a => a.status === 'Pending'), si = DSTAGES.indexOf(p.stage);
  if (depLive(d)) return ['Live in production', 'st-ok', pend.length];
  if (p.goLive && p.goLive < today()) return ['Go-live date passed', 'st-bl', pend.length];
  if (pend.length && si >= 3) return [`Blocked: ${pend.length} approval${pend.length > 1 ? 's' : ''} before production`, 'st-bl', pend.length];
  if (pend.length) return [`${pend.length} approval${pend.length > 1 ? 's' : ''} open`, 'st-wt', pend.length];
  return ['Ready for production', 'st-ok', 0];
}
/** "Start deployment plan": least-loaded engineer unless one is set already. */
export function newDeployment(d: Deal, deals: Deal[]) {
  const loads = (n: string) => deals.filter(x => x.fde === n && x.dep && !depLive(x)).reduce((a, x) => a + remain(x), 0);
  const fde = d.fde || FDE_TEAM.map(p => p.n).sort((a, b) => loads(a) - loads(b))[0];
  const dep = { stage: 'Scoping', effortDays: null, loggedHours: 0, goLive: ymd(new Date(now() + 45 * 864e5)), integrations: (d.systems || []).map(s => ({ name: s, status: 'Planned' })), approvals: defApprovals(d), risks: '' };
  return { dep, fde };
}

/* inbound: parsing and routing */
export function toDeal(x: Extracted, extra: Partial<Deal> = {}): Deal {
  const f = x.from || {};
  const sh = (x.stakeholders || []).filter(p => p && p.name) as Person[];
  if (f.name && !sh.some(p => p.name === f.name)) sh.unshift({ name: f.name, title: f.title, email: f.email, role: 'Champion' });
  return {
    id: uid(), code: 'ETH-' + String(Math.floor(Math.random() * 9000) + 1000), company: x.company || 'Unknown company', domain: x.domain || '', industry: x.industry || '', hq: x.hq || '', employees: +(x.employees || 0) || 0, channel: 'Email', receivedAt: new Date().toISOString(), subject: x.subject || '', from: { name: f.name || '', title: f.title || '', email: f.email || '' },
    stakeholders: sh.map(p => ({ name: p.name, title: p.title || '', email: p.email || '', role: ROLES.includes(p.role || '') ? p.role : 'Unknown', verified: false })), body: '', useCases: x.useCases || [], deployment: DEPS.includes(x.deployment || '') ? x.deployment : 'Not stated', systems: x.systems || [],
    signals: { timeline: !!x.signals?.timeline, replacing: !!x.signals?.replacing, security: !!x.signals?.security }, seniority: SEN[x.seniority || ''] ? x.seniority : 'manager', engagement: { replied: false, meeting: false, more: false }, stage: 'New inbound', ae: '', fde: '', nextStep: 'First reply', nextDate: today(), cadenceDays: 3, firstReplyAt: '', lastTouchAt: '', touches: [], notes: x.summary || '', ...extra,
  };
}
/** Least-loaded AE for Tier 1 and 2, an engineer for Tier 1, and the next step. */
export function route(d: Deal, deals: Deal[], team: Member[]): Deal {
  const t = score(d).tier, aes = AES(team), fdes = FDES(team);
  const load = (n: string) => deals.filter(x => isOpen(x) && x.ae === n).length;
  if (t < 3 && aes.length) d.ae = aes.slice().sort((a, b) => load(a) - load(b))[0];
  if (t === 1 && fdes.length) d.fde = fdes[Math.floor(Math.random() * fdes.length)];
  if (t === 3) { d.nextStep = 'Nurture reply with case studies'; d.cadenceDays = 7; }
  if (t === 1) d.nextStep = 'First reply within 2 hours';
  return d;
}
/** Simple parsing used when Claude is not available. */
export function heuristic(from: string, cc: string, sub: string, body: string): Extracted {
  const m = from.match(/^(.*?)<([^>]+)>(?:\s*,\s*(.*))?$/) || [];
  const email = (m[2] || from.match(/\S+@\S+/)?.[0] || '').trim(); const dom = email.split('@')[1] || '';
  const name = (m[1] || '').trim() || email.split('@')[0]; const title = (m[3] || '').trim(); const t = title.toLowerCase();
  const sen = /chief|ceo|cfo|cto|cio|coo|founder|president/.test(t) ? 'cxo' : /vp|vice/.test(t) ? 'vp' : /director|head/.test(t) ? 'director' : 'manager';
  const ccs = list(cc).map(c => { const e = c.match(/\S+@\S+/)?.[0]?.replace(/[<>]/g, '') || ''; return { name: c.replace(/<.*?>/, '').replace(e, '').trim() || e, title: '', email: e, role: 'Unknown' }; });
  const b = body.toLowerCase();
  return {
    company: (dom.split('.')[0] || 'Unknown').replace(/^./, c => c.toUpperCase()), domain: dom, from: { name, title, email }, stakeholders: [{ name, title, email, role: 'Champion' }, ...ccs], useCases: [], subject: sub, seniority: sen,
    deployment: /on-?prem/.test(b) ? 'On-prem' : /vpc|own cloud|tenant|aws|azure/.test(b) ? 'Own VPC' : 'Not stated',
    signals: { timeline: /q[1-4]|this month|weeks|urgent|by (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/.test(b), replacing: /replac|renew|contract/.test(b), security: /security|on-?prem|vpc|residen|compliance/.test(b) },
    systems: [], employees: +(body.match(/(\d[\d,]{2,})\s+(employees|people|staff)/i)?.[1] || '').replace(/,/g, '') || null,
  };
}

/* AI prompts (word for word from the reference) */
export function emailExtractPrompt(from: string, cc: string, sub: string, body: string) { return `${EXTRACT}\n\nFrom: ${from}\nCC: ${cc}\nSubject: ${sub}\n\n${body}`; }
export function formExtractPrompt(F: { name: string; title?: string; email: string; company: string; size: string; message?: string }) {
  return `${EXTRACT}\n\nThis came from the website "Talk to our team" form, not an email.\nName: ${F.name}\nJob title: ${F.title || ''}\nWork email: ${F.email}\nCompany: ${F.company}\nCompany size: ${F.size}\nMessage: ${F.message || ''}`;
}
export function gmailExtractPrompt(rawThreadJson: string) { return `${EXTRACT}\n\nGmail thread (first messages, JSON):\n${rawThreadJson}`; }
export function draftPrompt(d: Deal, kind: 'reply' | 'proposal') {
  const s = score(d), isP = kind === 'proposal';
  const m = mkt(marketOf(d)), ic = icpOf(d).map(x => x.seg);
  const brief = JSON.stringify({ company: d.company, industry: d.industry, hq: d.hq, market: m.name, currency: m.cur, marketStatus: m.status, icp: ic, quotedAmount: +(d.amount || 0) > 0 ? `${d.amount} ${m.cur} a year` : undefined, employees: d.employees, tier: s.tier, stage: d.stage, from: d.from, stakeholders: d.stakeholders, useCases: d.useCases, deployment: d.deployment, systems: d.systems, signals: d.signals, emailSubject: d.subject, emailBody: d.body, owner: d.ae, engineer: d.fde });
  const ask = isP
    ? `Write a one-page proposal in plain text (no markdown symbols, use short headings in sentence case on their own lines) from Ether to ${d.company}. Sections: Their goals (from the email), Proposed use cases (one line each: what Ether would build and the closest matching Eternal result from the facts, only where it genuinely matches), Deployment and controls, Guided trial plan (4 weeks, week by week, who is involved from both sides), Commercials (say pricing follows Ether's price book and will be confirmed; do not quote any figure), Next steps with owners. Under 450 words. Never invent facts, numbers or customers beyond the list.`
    : `Write the first reply email from ${d.ae || 'the account executive'} at Ether to ${d.from?.name || 'the sender'}. Plain text, under 150 words, warm and specific to their use cases, cite at most one matching fact from the list, offer a live walkthrough on their use case with two time options this week, ${s.tier === 1 ? 'mention that a forward-deployed engineer will join' : 'keep it light'}${d.deployment !== 'Not stated' ? ', confirm Ether supports their deployment preference' : ''}. No pricing. Start with "Hi" and the first name. Sign off with the owner's first name and "Ether". Return only the email body.`;
  const note = m.id === 'IN' ? '' : `\nThis is a ${m.name} deal: quote any price in ${m.cur}, not rupees, and refer to ${m.name} data protection rules, not Indian ones.${m.id === 'US' ? ' Ether plans to start US projects in 2027: propose a pilot timed for that.' : ''}`;
  return `${PROOF}\n\nDeal:\n${brief}\n\n${ask}${note}`;
}
export function verifyParsePrompt(people: { name: string; email?: string }[], raw: string) {
  return `From this enrichment result, return ONLY JSON {"employees":number|null,"industry":string,"hq":string,"people":[{"email":string,"name":string,"title":string,"found":boolean}]}. "found" is true only when the result clearly contains that person at this company. Use null or "" when absent.\nPeople asked about: ${JSON.stringify(people)}\nResult:\n${raw}`;
}
/** Fallback when Claude can't read the enrichment result. */
export function verifyFallback(raw: string): VerifyParsed {
  const m = raw.match(/employee[a-z_]*"?\s*:\s*"?(\d[\d,]*)/i);
  return { employees: m ? +m[1].replace(/,/g, '') : null, people: [] };
}
/** Turn a verify result into a deal patch, as the reference does. */
export function verifyPatch(d: Deal, x: VerifyParsed): Partial<Deal> {
  const patch: Partial<Deal> = { verifiedAt: new Date().toISOString() };
  if (x.employees) patch.employees = x.employees;
  if (x.industry && !d.industry) patch.industry = x.industry;
  if (x.hq && !d.hq) patch.hq = x.hq;
  patch.stakeholders = (d.stakeholders || []).map(p => { const h = (x.people || []).find(y => y.found && ((y.email && y.email === p.email) || (y.name && y.name.toLowerCase() === String(p.name).toLowerCase()))); return h ? { ...p, verified: true, title: h.title || p.title } : p; });
  return patch;
}
/** Pull the first JSON object out of a model reply. */
export function parseJson<T>(text: string): T {
  const s = text.indexOf('{'), e = text.lastIndexOf('}');
  if (s < 0 || e < s) throw new Error('No JSON in the reply');
  return JSON.parse(text.slice(s, e + 1)) as T;
}
