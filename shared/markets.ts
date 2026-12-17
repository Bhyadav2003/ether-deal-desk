/* Markets, currencies and the ideal customer profile (ICP).
   A deal's amount is kept in its own market's currency, which is the figure the customer is quoted.
   Every total (pipeline, forecast, won) is converted to rupees with the rates in Settings, so each
   foreign deal also shows its Indian-equivalent size. */
import type { Deal, Settings } from './types';

export type MarketId = 'IN' | 'SG' | 'AE' | 'JP' | 'US';
export interface Market { id: MarketId; name: string; cur: string; sym: string; status: string; region: string }

export const MARKETS: Market[] = [
  { id: 'IN', name: 'India', cur: 'INR', sym: '₹', status: 'Home market', region: 'Ether cloud, Mumbai' },
  { id: 'SG', name: 'Singapore', cur: 'SGD', sym: 'S$', status: 'Live projects', region: 'Customer VPC or nearest Ether region' },
  { id: 'AE', name: 'UAE', cur: 'AED', sym: 'AED ', status: 'Live projects', region: 'Customer VPC or nearest Ether region' },
  { id: 'JP', name: 'Japan', cur: 'JPY', sym: '¥', status: 'Live projects', region: 'Customer VPC or nearest Ether region' },
  { id: 'US', name: 'United States', cur: 'USD', sym: '$', status: 'Planned for 2027', region: 'To be decided with the US launch' },
];
export const MARKET_IDS = MARKETS.map(m => m.id) as [MarketId, ...MarketId[]];
export const mkt = (id?: string) => MARKETS.find(m => m.id === id) || MARKETS[0];

/** Rupees per one unit of each currency. Approximate defaults; the team sets its own in Setup. */
export const FX_DEF: Record<string, number> = { INR: 1, SGD: 68, AED: 24, JPY: 0.58, USD: 88 };
export const fx = (cur: string, S: Partial<Settings>) => (cur === 'INR' ? 1 : +((S.fx || {})[cur] || FX_DEF[cur] || 1));

/** The deal's market: set by hand, else read from its HQ or email domain. */
export function marketOf(d: Pick<Deal, 'market' | 'hq' | 'domain'>): MarketId {
  if (d.market && MARKET_IDS.includes(d.market as MarketId)) return d.market as MarketId;
  const h = (d.hq || '').toLowerCase(), dom = (d.domain || '').toLowerCase();
  if (/singapore/.test(h) || /\.sg$/.test(dom)) return 'SG';
  if (/dubai|abu dhabi|sharjah|ajman|\buae\b|emirates/.test(h) || /\.ae$/.test(dom)) return 'AE';
  if (/japan|tokyo|osaka|yokohama|nagoya|kyoto|fukuoka/.test(h) || /\.jp$/.test(dom)) return 'JP';
  if (/\b(usa|us|united states)\b|new york|san francisco|chicago|texas|dallas|houston|boston|seattle|atlanta|california|new jersey/.test(h)) return 'US';
  return 'IN';
}

/** Format an amount in a currency: lakh and crore for rupees, K and M for the rest. */
export function fmtCur(v: number, cur: string) {
  v = Math.round(v || 0);
  if (cur === 'INR') return v >= 1e7 ? '₹' + (v / 1e7).toFixed(2) + ' Cr' : v >= 1e5 ? '₹' + (v / 1e5).toFixed(1) + ' L' : '₹' + v.toLocaleString('en-IN');
  const sym = MARKETS.find(m => m.cur === cur)?.sym || cur + ' ';
  return sym + (v >= 1e6 ? (v / 1e6).toFixed(v >= 1e8 ? 0 : 1) + 'M' : v >= 1e4 ? Math.round(v / 1e3) + 'K' : v.toLocaleString('en-US'));
}

/* ideal customer profile */
export const ICPS = ['Logistics', 'Compliance', 'Insurance', 'Messy internal ops'] as const;
export type Icp = typeof ICPS[number];
export const ICP_WHY: Record<Icp, string> = {
  'Logistics': 'Many hand-offs between hubs, carriers, riders and customers; exceptions handled by people on email and chat.',
  'Compliance': 'Checks, evidence and approvals that are repetitive, auditable and still run on spreadsheets.',
  'Insurance': 'Claims, underwriting and servicing queues with high volume, documents and regulator audit trails.',
  'Messy internal ops': 'Work held together by spreadsheets, email approvals, WhatsApp groups and too many tools.',
};
const IND: [Icp, RegExp][] = [
  ['Logistics', /logist|freight|shipping|courier|supply chain|warehous|3pl|transport|last.?mile|cargo|port/i],
  ['Compliance', /complian|regtech|kyc|aml|audit|risk|legal|trade control|export control|sanction/i],
  ['Insurance', /insur|reinsur|takaful|claims/i],
];
const MESSY = /spreadsheet|excel|google sheet|manual|by hand|email approvals?|whatsapp|copy.?past|back.?and.?forth|too many tools|disconnected|re-?keying|paper|scattered|patchwork|swivel/i;

/** Which ICP segments a deal matches, with the reason for each. */
export function icpOf(d: Pick<Deal, 'industry' | 'body' | 'useCases' | 'notes'>): { seg: Icp; why: string }[] {
  const out: { seg: Icp; why: string }[] = [];
  const text = [d.industry, (d.useCases || []).join(' ')].join(' ');
  for (const [seg, re] of IND) { const m = text.match(re); if (m) out.push({ seg, why: `"${m[0]}" in industry or use cases` }); }
  const mm = [d.body, d.notes].join(' ').match(MESSY);
  if (mm) out.push({ seg: 'Messy internal ops', why: `mentions "${mm[0]}"` });
  return out;
}
export const isIcp = (d: Parameters<typeof icpOf>[0]) => icpOf(d).length > 0;
