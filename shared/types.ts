/* Data shapes shared by the server and the browser. They mirror the records in the reference prototype. */

export type Level = 'edit' | 'view' | 'none';

export interface Person {
  name: string;
  title?: string;
  email?: string;
  role?: string;
  verified?: boolean;
}

export interface Touch {
  at: string;
  kind: string;
  note?: string;
  by?: string;
}

export interface Integration { name: string; status: string }
export interface Approval { name: string; owner: string; status: string }

export interface Deployment {
  stage: string;
  effortDays?: number | null;
  loggedHours?: number;
  goLive?: string;
  integrations?: Integration[];
  approvals?: Approval[];
  compliance?: string[];
  risks?: string;
}

export interface FormLead {
  name: string;
  title?: string;
  email: string;
  phone?: string;
  company: string;
  size: string;
  message?: string;
}

export interface Deal {
  id: string;
  code?: string;
  company: string;
  domain?: string;
  industry?: string;
  hq?: string;
  /** Market code (IN, SG, AE, JP, US). Blank means read it from the HQ or domain. */
  market?: string;
  employees?: number | null;
  channel?: string;
  receivedAt: string;
  subject?: string;
  from?: Person;
  stakeholders?: Person[];
  body?: string;
  useCases?: string[];
  cases?: string[];
  deployment?: string;
  systems?: string[];
  signals?: { timeline?: boolean; replacing?: boolean; security?: boolean };
  seniority?: string;
  engagement?: { replied?: boolean; meeting?: boolean; more?: boolean };
  stage: string;
  ae?: string;
  fde?: string;
  nextStep?: string;
  nextDate?: string;
  cadenceDays?: number;
  closeDate?: string;
  /** Annual amount in the deal's own currency (see market). */
  amount?: number | string;
  tierOverride?: string;
  firstReplyAt?: string;
  lastTouchAt?: string;
  touches?: Touch[];
  notes?: string;
  dep?: Deployment;
  stageAt?: string;
  wonAt?: string;
  lostAt?: string;
  lostFrom?: string;
  updatedAt?: string;
  verifiedAt?: string;
  draftReply?: string;
  draftProposal?: string;
  threadId?: string;
  threadUrl?: string;
  form?: FormLead;
}

export interface Task {
  id: string;
  title: string;
  due?: string;
  owner?: string;
  dealId?: string;
  done?: boolean;
  createdAt?: string;
  doneAt?: string;
  fromDeal?: boolean;
}

export interface Member {
  id: string;
  name: string;
  email: string;
  title?: string;
  role: string;
  status: 'Active' | 'Invited' | 'Suspended' | string;
  access?: Partial<Record<string, Level>>;
}

export interface Settings {
  builderShare: number;
  builderPrice: number;
  userShare: number;
  userPrice: number;
  vpcFee: number;
  onpremFee: number;
  modelPerHead: number;
  aes: string;
  fdes: string;
  prob: Record<string, number>;
  /** Rupees per unit of each foreign currency, e.g. { SGD: 68 }. */
  fx?: Record<string, number>;
}

export interface Status {
  db: boolean;
  ai: boolean;
  model: string;
  firecrawl: boolean;
  gmail: { enabled: boolean; configured: boolean; connected: boolean };
  capture: { enabled: boolean; configured: boolean; connected: number; intervalMin: number };
}

/* Conversations recorded from team members' Google accounts (or logged by hand). */
export type ConvKind = 'email' | 'meeting' | 'call';
export interface ConvParty { name?: string; email?: string; internal?: boolean }
export interface ConvMessage { at: string; from: string; to?: string; cc?: string; body: string; dir: 'in' | 'out' }
export interface ConvLine { at?: string; speaker: string; text: string; internal?: boolean }
export interface ConvSummary { summary: string; nextSteps: string[]; risks: string[]; sentiment: string; at: string }
export interface Conversation {
  id: string;
  kind: ConvKind;
  /** Team member whose account it was recorded from (or who logged it). */
  accountId: string;
  /** Other team members whose accounts saw the same thread or meeting. */
  alsoIn?: string[];
  dealId?: string | null;
  title: string;
  participants: ConvParty[];
  startedAt: string;
  lastAt: string;
  source: 'gmail' | 'meet' | 'manual' | 'sample';
  url?: string;
  messages?: ConvMessage[];
  transcript?: ConvLine[];
  transcriptNote?: string;
  recording?: { url?: string; label?: string };
  durationMin?: number;
  notes?: string;
  summary?: ConvSummary;
  snippet?: string;
  updatedAt?: string;
}
/** A conversation without its message bodies or transcript, for lists. */
export type ConvLite = Omit<Conversation, 'messages' | 'transcript'> & { count: number };
export interface CaptureAccount {
  memberId: string;
  email?: string;
  connected: boolean;
  connectedAt?: string;
  lastSyncAt?: string;
  lastError?: string;
  syncing?: boolean;
  count: number;
}

/** What Claude (or the heuristic parser) pulls out of an email or form. */
export interface Extracted {
  company?: string;
  domain?: string;
  industry?: string;
  hq?: string;
  employees?: number | null;
  from?: { name?: string; title?: string; email?: string };
  stakeholders?: Person[];
  useCases?: string[];
  deployment?: string;
  systems?: string[];
  signals?: { timeline?: boolean; replacing?: boolean; security?: boolean };
  seniority?: string;
  subject?: string;
  summary?: string;
}

/** Result of /api/ai/verify-parse. */
export interface VerifyParsed {
  employees: number | null;
  industry?: string;
  hq?: string;
  people: { email?: string; name?: string; title?: string; found?: boolean }[];
}
