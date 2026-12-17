/* Sample recorded conversations for the sample deals, so the Conversations screen can be tried
   without connecting Google accounts. Every company, person and line here is fictional.
   Times are anchored to each deal's received date, so they stay relative to today. */
import type { Conversation, ConvLine, ConvMessage, ConvParty, Deal, Member } from './types';

type Raw = [hoursAfterReceived: number, who: string, body: string];

export function buildConversations(deals: Deal[], team: Member[], nowMs = Date.now()): Conversation[] {
  const D = new Map(deals.map(d => [d.id, d]));
  const M = new Map(team.map(m => [m.id, m]));
  const out: Conversation[] = [];
  const at = (d: Deal, h: number) => new Date(Math.min(+new Date(d.receivedAt) + h * 36e5, nowMs - 15 * 6e4)).toISOString();
  const person = (d: Deal, first: string): ConvParty => {
    const p = [d.from, ...(d.stakeholders || [])].find(x => x?.name && x.name.replace(/^Dr\.\s*/, '').startsWith(first));
    return p ? { name: p.name, email: p.email } : { name: first };
  };
  const member = (id: string): ConvParty => { const m = M.get(id); return { name: m?.name || id, email: m?.email, internal: true }; };
  const party = (d: Deal, who: string) => (/^m\d+$/.test(who) ? member(who) : person(d, who));
  const fmt = (p: ConvParty) => (p.email ? `${p.name} <${p.email}>` : p.name || '');

  function email(id: string, dealId: string, accountId: string, title: string, msgs: Raw[], o: { alsoIn?: string[]; cc?: string[] } = {}) {
    const d = D.get(dealId); if (!d) return;
    const parties = new Map<string, ConvParty>();
    const messages: ConvMessage[] = msgs.map(([h, who, body], i) => {
      const from = party(d, who);
      const to = party(d, i === 0 ? (/^m\d+$/.test(who) ? (d.from?.name || '').replace(/^Dr\.\s*/, '').split(' ')[0] : accountId) : msgs[i - 1][1]);
      [from, to].forEach(p => parties.set(p.email || p.name || '', p));
      return { at: at(d, h), from: fmt(from), to: fmt(to), cc: (o.cc || []).map(w => fmt(party(d, w))).join(', '), body, dir: from.internal ? 'out' : 'in' };
    });
    (o.cc || []).forEach(w => { const p = party(d, w); parties.set(p.email || p.name || '', p); });
    out.push({ id, kind: 'email', accountId, alsoIn: o.alsoIn, dealId, title, participants: [...parties.values()], startedAt: messages[0].at, lastAt: messages[messages.length - 1].at, source: 'sample', messages });
  }

  function talk(id: string, kind: 'meeting' | 'call', dealId: string, accountId: string, title: string, h: number, mins: number, who: string[], lines: [string, string][], o: { alsoIn?: string[]; recording?: string; summary?: Conversation['summary']; notes?: string } = {}) {
    const d = D.get(dealId); if (!d) return;
    const start = at(d, h);
    const step = (mins * 60_000) / Math.max(lines.length, 1);
    const transcript: ConvLine[] = lines.map(([w, text], i) => { const p = party(d, w); return { at: new Date(+new Date(start) + i * step).toISOString(), speaker: p.name || w, text, internal: !!p.internal }; });
    out.push({
      id, kind, accountId, alsoIn: o.alsoIn, dealId, title, participants: who.map(w => party(d, w)), startedAt: start,
      lastAt: new Date(+new Date(start) + mins * 60_000).toISOString(), durationMin: mins, source: 'sample', transcript, notes: o.notes,
      recording: o.recording ? { label: o.recording } : undefined, summary: o.summary ? { ...o.summary, at: start } : undefined,
    });
  }

  /* Kaveri Mart: scheduling discovery (Riya's mailbox, engineer copied) */
  email('cv-s01-e1', 's01', 'm3', 'Re: AI for store operations at Kaveri Mart', [
    [3, 'm3', 'Hi Ananya,\n\nThanks for the detailed note on store repair requests and manager hiring. Could we do a 45-minute discovery call with you, Vikram from IT and Neha from support ops this week? I will bring Ishita, who leads our retail deployments.\n\nBest,\nRiya'],
    [20, 'Ananya', 'Hi Riya,\n\nThursday 3 pm works for all three of us. Vikram will want to understand how this connects to our ServiceNow instance and whether store data leaves India.\n\nAnanya'],
    [22, 'm3', 'Perfect, invite sent for Thursday 3 pm. Ishita will cover the ServiceNow connector and data residency. Could you share a sample of last month\'s repair tickets (anonymised is fine) before the call?\n\nRiya'],
  ], { cc: ['m9'], alsoIn: ['m9'] });

  /* Sampark Telecom: proposal questions from procurement (Riya's mailbox, engineer copied) */
  email('cv-s03-e1', 's03', 'm3', 'Ether proposal: call quality scoring and ticket triage', [
    [150, 'm3', 'Hi Kabir,\n\nAttached is our proposal covering call quality scoring, ticket triage, technician scheduling and churn alerts, with a phased rollout starting with two circles.\n\nHappy to walk your team through it.\n\nRiya'],
    [175, 'Ritu', 'Hi Riya,\n\nI have taken over the commercial review from Kabir. Three points before we can schedule the review with our CTO:\n1. We need quarterly billing, not annual upfront.\n2. Please confirm all call recordings are processed and stored in India.\n3. Can the pilot pricing be held if go-live slips by a quarter?\n\nRitu Bansal, Procurement'],
    [181, 'm3', 'Hi Ritu,\n\n1. Quarterly billing is fine.\n2. Yes: processing and storage stay in our Mumbai region; Aditya will send the data-flow diagram today.\n3. Let me confirm with our deal desk and come back by Friday.\n\nRiya'],
    [199, 'Ritu', 'Thanks Riya. Point 3 is the one our CFO will ask about. Please send it before the review.\n\nRitu'],
  ], { cc: ['m8'], alsoIn: ['m8'] });

  talk('cv-s03-m1', 'meeting', 's03', 'm3', 'Sampark x Ether: use-case workshop', 96, 55, ['m3', 'm8', 'Kabir', 'Manish', 'Ritu'], [
    ['m3', 'Thanks for making time. The goal today is to agree which two use cases go into the first phase.'],
    ['Kabir', 'Call quality scoring is the priority. Today our QA team samples about two percent of calls and the scores arrive two weeks late.'],
    ['m8', 'We can score every call within an hour of it ending. For the pilot we would connect to your call recording store and your ticketing system read-only.'],
    ['Manish', 'Read-only is important. Our security team will not approve write access in phase one.'],
    ['m8', 'Understood. Phase one needs read access to recordings and tickets only. Writing scores back can come later.'],
    ['Kabir', 'What about churn alerts? Marketing has been asking for that for a year.'],
    ['m3', 'Churn alerts need billing and usage data, which adds a second integration. I would suggest phase two so phase one ships in eight weeks.'],
    ['Ritu', 'Our procurement cycle is about six weeks, so the proposal needs to land this month if we want a Q1 start.'],
    ['m3', 'We will send it by Friday with a phased plan and pricing per phase.'],
    ['Manish', 'Please include the security questionnaire answers with it. Otherwise it stalls with my team.'],
    ['m8', 'I will attach our standard pack and the data-flow diagram.'],
  ], {
    alsoIn: ['m8'], recording: 'Recording in the organiser\'s Google Drive (sample, no file)',
    summary: { summary: 'Sample summary. Sampark wants call quality scoring first: QA samples about 2% of calls today and scores arrive two weeks late. Phase one will use read-only access to recordings and tickets; churn alerts move to phase two because they need billing data. Procurement takes about six weeks, so the proposal must land this month for a Q1 start.', nextSteps: ['Riya: send the phased proposal with pricing per phase by Friday', 'Aditya: attach the security pack and data-flow diagram'], risks: ['Security will not approve write access in phase one', 'Six-week procurement cycle puts a Q1 start at risk'], sentiment: 'positive', at: '' },
  });

  talk('cv-s03-c1', 'call', 's03', 'm3', 'Call with Manish Arora (IT) on security review', 205, 14, ['m3', 'Manish'], [
    ['Manish', 'I went through the questionnaire. Two gaps: you did not say how long transcripts are kept, and whether your staff can see call audio.'],
    ['m3', 'Transcripts are kept for 90 days by default and you can set it shorter. Our staff cannot access audio unless you open a support ticket and approve it.'],
    ['Manish', 'Good. Put both in writing and I can sign off the security section this week.'],
    ['m3', 'I will email it today.'],
  ], { recording: 'Phone recording link added by hand (sample, no file)', notes: 'Logged by hand after a phone call.' });

  /* Arogya Hospitals: trial check-in and IT questions (Meera and Sana) */
  talk('cv-s04-m1', 'meeting', 's04', 'm5', 'Arogya trial check-in: nurse rostering', 200, 40, ['m5', 'm7', 'Meera', 'Arvind'], [
    ['m5', 'We are two weeks into the trial. How are the nursing leads finding the rostering app?'],
    ['Meera', 'Two wards use it daily. Building next week\'s roster went from four hours to under one.'],
    ['m7', 'We saw the same in the logs. The escalation tracker is used less, mostly because night staff have not been trained.'],
    ['Meera', 'That is fair. Night shift training is on us. Can your team run a 30-minute session at 9 pm?'],
    ['m7', 'Yes, I can run it Thursday.'],
    ['Arvind', 'Before we extend to more wards I need SSO with our Azure AD. Shared logins will not pass audit.'],
    ['m7', 'SSO is supported. I will send the setup steps; it is about a day of work for your IT team.'],
    ['m5', 'Then the plan is SSO this week, night shift training Thursday, and a readout with your COO at the end of the trial.'],
  ], { alsoIn: ['m7'], recording: 'Recording in the organiser\'s Google Drive (sample, no file)' });

  email('cv-s04-e1', 's04', 'm7', 'SSO setup for the Arogya trial', [
    [215, 'm7', 'Hi Arvind,\n\nAs promised, here are the Azure AD SSO steps for the trial workspace. You will need an enterprise application with SAML and the two attributes in the attached guide. Most teams finish in a day.\n\nSana'],
    [240, 'Arvind', 'Thanks Sana. We have created the app. One question: can we restrict access to the two trial wards\' staff group only?\n\nArvind'],
    [243, 'm7', 'Yes. Assign only that group to the enterprise application and nobody else can sign in.\n\nSana'],
  ], { cc: ['m5'], alsoIn: ['m5'] });

  /* SevaConnect: trial review (Riya, with Aditya) */
  talk('cv-s14-m1', 'meeting', 's14', 'm3', 'SevaConnect trial: week 2 review', 300, 35, ['m3', 'm8', 'Gaurav', 'Imran', 'Swati'], [
    ['Gaurav', 'The QA team likes the scores, but they want to see why a call got a low score, not just the number.'],
    ['m8', 'Each score links to the exact moments in the call. I will turn that view on for your QA leads today.'],
    ['Imran', 'Coaching notes are good for English calls. Hindi and Bengali calls are weaker.'],
    ['m8', 'We have improved models for Hindi and Bengali. I can switch your trial over this week and we compare.'],
    ['Swati', 'For the client account health app, our client success managers need it inside their CRM, not another tab.'],
    ['m3', 'Noted. We can embed it; let us scope that for the readout.'],
    ['Gaurav', 'If the Hindi results improve, I am comfortable taking this to our COO.'],
  ], { alsoIn: ['m8'], recording: 'Recording in the organiser\'s Google Drive (sample, no file)' });

  email('cv-s14-e1', 's14', 'm8', 'Hindi and Bengali coaching notes', [
    [330, 'm8', 'Hi Imran,\n\nWe switched your trial to the improved Hindi and Bengali models yesterday. Could your QA leads compare 20 calls from each language against last week?\n\nAditya'],
    [352, 'Imran', 'Hi Aditya,\n\nWe compared 25 Hindi calls. Coaching notes are clearly better; two of five leads said they would use them as-is. Bengali is next.\n\nImran'],
  ], { cc: ['m3'], alsoIn: ['m3'] });

  /* Pratham Securities: security annex (Arjun, Karan copied) */
  email('cv-s15-e1', 's15', 'm4', 'Revised proposal and security annex', [
    [120, 'Varun', 'Hi Arjun,\n\nOur CISO Anjali has reviewed the first proposal. We need a security annex covering SEBI cyber resilience requirements before this goes to the board.\n\nVarun'],
    [124, 'm4', 'Hi Varun,\n\nUnderstood. Karan will draft the annex with our SEBI mapping. Could Anjali take a 20-minute call to confirm the controls she wants covered?\n\nArjun'],
    [150, 'Varun', 'Anjali is free tomorrow at 11.\n\nVarun'],
  ], { cc: ['m6', 'Anjali'], alsoIn: ['m6'] });

  talk('cv-s15-c1', 'call', 's15', 'm4', 'Call with Anjali Mehta (CISO)', 170, 18, ['m4', 'm6', 'Anjali'], [
    ['Anjali', 'Three things for the annex: where client data is processed, how you log admin access, and your incident notification time.'],
    ['m6', 'Processing stays in India. Every admin action is logged and you can export the logs to your SIEM.'],
    ['Anjali', 'And notification?'],
    ['m6', 'Six hours for a confirmed incident. SEBI asks for six, so we match it.'],
    ['Anjali', 'Put the SIEM export format in the annex. If that is in order I can approve it.'],
    ['m4', 'We will send the revised proposal with the annex by Monday.'],
  ], { alsoIn: ['m6'], recording: 'Phone recording link added by hand (sample, no file)', notes: 'Logged by hand after a phone call.' });

  /* Navyug Small Finance Bank: discovery before the workshop (Arjun, with Karan) */
  talk('cv-s02-m1', 'meeting', 's02', 'm4', 'Navyug discovery: month-end close', 30, 45, ['m4', 'm6', 'Rohit', 'Priya', 'Lakshmi'], [
    ['Rohit', 'Month-end close takes us nine working days. The board wants five.'],
    ['Priya', 'Most of the time goes into matching vendor invoices against purchase orders. It is manual in spreadsheets.'],
    ['m6', 'That is a good first use case. We would read invoices and POs from your ERP and flag only the mismatches for your team.'],
    ['Lakshmi', 'Treasury reporting is the other pain point, but that can wait.'],
    ['m4', 'Then let us run a use-case workshop with your finance controllers to map the close process step by step.'],
    ['Rohit', 'Agreed. Priya will set it up.'],
  ], { alsoIn: ['m6'], recording: 'Recording in the organiser\'s Google Drive (sample, no file)' });

  /* Deccan Auto Components: security questionnaire (Arjun) */
  email('cv-s05-e1', 's05', 'm4', 'Vendor security questionnaire', [
    [200, 'Kavita', 'Hi Arjun,\n\nPlease find our vendor security questionnaire attached. Our IT committee meets on the 25th, so we need it back a week before.\n\nKavita Joshi'],
    [205, 'm4', 'Thanks Kavita. Vivek is filling in the technical sections; we will return it well before the deadline.\n\nArjun'],
  ], { cc: ['m10'], alsoIn: ['m10'] });

  /* Jeevan Pharma: kickoff after the win (Riya) */
  email('cv-s13-e1', 's13', 'm3', 'Kickoff: rep call compliance review', [
    [500, 'm3', 'Hi Anil,\n\nThank you again for choosing Ether. Sana will lead the deployment. Could we hold a kickoff next week with your compliance team and IT?\n\nRiya'],
    [510, 'Anil', 'Hi Riya,\n\nWednesday works. Ruchi will join for compliance and Hemant for IT.\n\nAnil'],
  ], { cc: ['m7'], alsoIn: ['m7'] });

  /* RapidRoute Logistics: booking discovery (Meera) */
  email('cv-s06-e1', 's06', 'm5', 'Discovery call: delivery delay alerts', [
    [30, 'm5', 'Hi Farah,\n\nCould we book 30 minutes to understand how rider vehicle-change requests and delay alerts work today?\n\nMeera'],
    [60, 'Farah', 'Hi Meera,\n\nNext week is better, our peak season ends Friday. Tuesday or Wednesday afternoon?\n\nFarah'],
  ]);

  return out;
}
