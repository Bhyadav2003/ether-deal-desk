# Ether Deal Desk

A CRM and deal desk for an enterprise AI platform's sales team: inbound triage, scoring and routing, a deal board, deployments, tasks and role-based access. It runs locally with one command.

> **Concept by Bhupender. Not an official Ether product.** Every company and person in the sample data is fictional.

The source of truth for screens, copy, colours, scoring logic and sample data is `ether-deal-desk-reference.html`, the original single-file prototype. This app keeps its behaviour and swaps its built-in APIs for real ones:

| Prototype | This app |
|---|---|
| `db` | REST API on SQLite (`./data/deal-desk.db`) |
| `sample` (AI) | Server routes that call Claude with the Anthropic SDK |
| `mcp` Firecrawl | `POST /api/verify`, which calls the Firecrawl API on the server |
| `mcp` Gmail | Optional Google OAuth (drafts only, never sends) |

## Quick start

You need Node 20 or newer.

```bash
npm install
```

```bash
cp .env.example .env    # optional: the app runs without any keys
```

```bash
npm run dev
```

Open http://localhost:5173. The API runs on http://localhost:3001, and Vite forwards `/api` to it. On first run the database is created and filled with the 15 sample deals and 11 team members. Dates are set relative to today.

### Production build (one port)

```bash
npm run build && npm start
```

The app and the API are then served together on http://localhost:3001 (or `PORT`).

### Reset the data

```bash
npm run reset-db
```

This wipes the database and loads the sample data again. **Setup → Load sample data** in the app does the same for deals only.

### Put it online (Render, free plan)

`render.yaml` describes the service. In Render: **New → Blueprint**, pick this repository, and click **Apply**. Render builds the app, serves it on one port, and gives you a `https://….onrender.com` link.

- The free plan sleeps after about 15 minutes without visitors. The first visit after that takes about 30–60 seconds to load.
- Its disk is temporary, so every restart re-seeds the sample data. Visitors' edits do not last, which keeps a public demo clean.
- There is no login: anyone with the link can use "Viewing as" and edit. Leave the API keys unset for a public demo.

## Markets, currencies and ICP

Ether runs projects in **India, Singapore, the UAE and Japan**, and plans to start in the **US in 2027**.

- Each deal has a market (set in the deal panel, or read from its HQ or email domain). Its amount is entered and shown in that market's currency (SGD, AED, JPY, USD), with the **Indian-equivalent size** beside it.
- All totals, forecasts and charts are in rupees, using the rates in **Deal sizing → Markets and exchange rates** (defaults are approximate: replace them with your finance team's rates).
- The compliance checklist and Claude drafts follow the deal's market (for example PDPA in Singapore, the UAE PDPL, APPI in Japan). It is a starting checklist, not legal advice.
- **Ideal customer profile**: logistics, compliance, insurance and companies with messy internal ops (spreadsheets, email approvals, WhatsApp hand-offs). Matching deals get an ICP tag and score higher on Fit. Dashboard and Analytics show pipeline by market and by ICP, and Deals and Analytics can filter by both.
- The sample data includes one fictional deal per foreign market: Straits Freight Logistics (Singapore), Gulf Shield Insurance (UAE), Hoshino Trading Co. (Japan) and Harborline 3PL (US, pilot for the 2027 launch).

## Environment variables

Every key stays on the server. The browser never receives one. It only sees `/api/status`, which reports which integrations are on.

| Variable | Default | What it does |
|---|---|---|
| `PORT` | `3001` | API port (and the single port in production) |
| `ANTHROPIC_API_KEY` | — | Turns on email parsing, reply and proposal drafts, and reading Firecrawl results |
| `ANTHROPIC_MODEL` | `claude-sonnet-5-5` | The Claude model to use |
| `ANTHROPIC_FALLBACKS` | `default` | Server-side refusal fallback (see below). Set `off` to turn it off |
| `FIRECRAWL_API_KEY` | — | Turns on **Verify with Firecrawl** |
| `GMAIL_ENABLED` | `false` | Feature flag for the Gmail integration (phase 2) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | — | Google OAuth client for Gmail |
| `GOOGLE_REDIRECT_URI` | `http://localhost:3001/api/gmail/callback` | Must match the redirect URI on the OAuth client |
| `TEAM_CAPTURE_ENABLED` | `false` | Records team members' email threads and meetings with deal contacts (see Conversations below) |
| `CAPTURE_INTERVAL_MINUTES` | `15` | How often the server syncs each connected account (minimum 5) |
| `CAPTURE_LOOKBACK_DAYS` | `30` | How far back the first sync of a new account reads |
| `TOKEN_ENCRYPTION_KEY` | derived from the client secret | Encrypts stored Google tokens (AES-256-GCM) |
| `APP_URL` | `http://localhost:5173` | Where to return after Gmail sign-in (use `http://localhost:3001` in production) |
| `DB_PATH` | `data/deal-desk.db` | SQLite file location |

### What works without keys

Everything except the three integrations. Deals, board, tasks, team, analytics and settings all work, and edits are saved to SQLite. Without keys:

- **Claude:** the draft buttons are disabled with a tooltip. Pasted emails are still parsed and scored by the prototype's rule-based `heuristic()`, and the panel says so.
- **Firecrawl:** **Verify** is disabled with a tooltip.
- **Gmail:** the inbound desk and the deal panel show **Connect Gmail** instructions.

The sidebar status dots show what is connected.

## Getting the keys

**Anthropic (Claude).** Create an API key in the [Claude Console](https://console.anthropic.com) under *API keys* and put it in `.env` as `ANTHROPIC_API_KEY`. Calls are billed to that Console organization.

The server streams every request and handles `refusal` stop reasons. For models that support it (Sonnet 5.5, Opus 5.5, Opus 5, Fable 5.1 and 5.2), it also turns on Anthropic's server-side refusal fallback: `fallbacks: "default"` with the `server-side-fallback-2026-07-01` beta. If the model declines, the same call is retried on a fallback model. Set `ANTHROPIC_FALLBACKS=off` to turn this off.

**Firecrawl.** Sign up at [firecrawl.dev](https://firecrawl.dev) and copy the API key from the dashboard into `FIRECRAWL_API_KEY`.

The endpoint, checked against Firecrawl's current docs at docs.firecrawl.dev/features/alexandria, is `POST https://api.firecrawl.dev/v2/scrape` with an `alexandria` body. It runs two data providers:

- `thecompaniesapi` → `companies/enrich`, for the company (headcount, industry, HQ);
- `fullenrich` → `people/lookup`, for named contacts.

Each check uses Firecrawl credits, and the app asks you to confirm before every call. Claude then turns the raw result into `{employees, industry, hq, people[]}`, and you review it before anything is saved.

**Google (Gmail, optional).**

1. In the [Google Cloud console](https://console.cloud.google.com), create a project and enable the **Gmail API**.
2. Set up the **OAuth consent screen**. Choose *External* in testing mode and add yourself as a test user. Add the scopes `gmail.readonly` and `gmail.compose`.
3. Create **OAuth client ID** credentials of type *Web application*. Add the authorised redirect URI `http://localhost:3001/api/gmail/callback`.
4. Put the client ID and secret in `.env` and set `GMAIL_ENABLED=true`.
5. Restart the app, then click **Connect Gmail** on the inbound desk.

**The app never sends email.** It can search threads, read a thread and create a draft in your Gmail. You review and send the draft yourself from Gmail. The server has no send route, and `gmail.compose` is used only for `drafts.create`. OAuth tokens are stored in the local SQLite `settings` table. **Disconnect** deletes them.

## Conversations: recorded email, meetings and calls

The **Conversations** screen shows every email thread, meeting and call with your deal contacts, recorded automatically from each team member's Google account. You can review it per account, per deal or by type, and search across full email bodies and transcripts. Each deal's panel also lists its conversations and has **Log a call**.

**What gets recorded.** Each connected account is synced every `CAPTURE_INTERVAL_MINUTES`:

- **Gmail threads** where someone on the thread is a contact on a deal, or has an email address at the deal company's domain. Threads with only team members, or with people at no deal company, are never stored. Personal addresses such as gmail.com only match a deal by exact email, never by domain. Quoted reply history is stripped, so each message shows only what was new.
- **Google Calendar meetings** that have already happened and include a deal contact. For Google Meet meetings, the server also saves the **Meet transcript** (speaker by speaker) and a link to the **recording** in Google Drive, through the Google Meet REST API. Google deletes transcript entries 30 days after a meeting, so syncing keeps a copy in the desk. A transcript only exists if someone turned on transcription in Meet.
- **Phone calls**, plus meetings outside Meet, are logged by hand from the deal panel, with an optional transcript and a recording link. Google has no API for phone calls.

When the same thread or meeting is in several team members' accounts, it is stored once and shows "also in …".

Recorded activity keeps each deal current: its last touch, its first-reply time (for the SLA) and its engagement flags (replied, meeting held). With `ANTHROPIC_API_KEY` set, **Summarise with Claude** writes a summary, next steps, risks and sentiment for any conversation.

**Without Google set up**, the screen shows fictional sample conversations for the sample deals, labelled **Sample**. Logging calls by hand works either way.

**Setting up capture**

1. Use the same Google Cloud project and OAuth client as the Gmail steps above. You don't need to set `GMAIL_ENABLED` for capture.
2. Enable the **Gmail API**, the **Google Calendar API** and the **Google Meet REST API**.
3. On the OAuth consent screen, add these scopes:
   - `gmail.readonly`
   - `calendar.events.readonly`
   - `meetings.space.readonly`

   All three are read-only. Nothing in Google is sent, changed or deleted.
4. Set `TEAM_CAPTURE_ENABLED=true` and restart.
5. Each person picks themselves in **Viewing as** (in production, signs in), opens **Conversations → Team Google accounts** and clicks **Connect my Google account**. Admins and sales leaders can sync or disconnect anyone's account.

**Privacy and access.**

- **Who sees what:** conversations follow the role matrix in **Team and access**. By default:
  - admins and sales leaders can review, relink and remove conversations;
  - account executives and forward-deployed engineers can read them;
  - leadership viewers have no access.
- **Your own account:** each person can connect, sync and disconnect their own Google account.
- **Tokens:** stored encrypted (AES-256-GCM).
- **Disconnecting:** revokes Google access. Conversations already recorded stay in the desk until removed.
- **Before turning this on for real people:** tell the team what is recorded and why, and check your company policy and local law on email monitoring and call recording. Meet itself tells participants when a meeting is recorded or transcribed.
- **In production:** use a Google Workspace service account with domain-wide delegation, approved by your Workspace admin, instead of a separate sign-in per person. Store tokens in a secrets manager.

## Access control: what is real and what is a demo

The **Viewing as** switch in the top bar is a **demo switch**. Anyone with the app open can pick any team member, and the browser sends that member's id in an `X-Demo-User` header.

The server still enforces the role matrix. Every data route goes through `requireAccess(module, level)` in `server/access.ts`, which checks the member's role (`RDEF`) and any per-person overrides:

- An FDE can edit a deal's deployment but not its stage or value.
- A view-only user cannot change anything.
- Unknown users get `401`. Users without enough access get `403`.

The UI hides what you cannot do, but the server is what actually stops it.

**In production this is not enough.** A real deployment should:

- sign users in with single sign-on (OIDC or SAML through the company identity provider) and take identity from a verified session or token, never from a header the client chooses;
- keep the same `requireAccess` checks on every API route, using the signed-in user;
- store data in a managed database with backups and audit logging, not a local SQLite file;
- keep OAuth tokens encrypted at rest.

## Folder structure

```
ether-deal-desk/
├─ ether-deal-desk-reference.html   original prototype (source of truth)
├─ index.html                       Vite entry: fonts, theme bootstrap
├─ public/ether-logo.png            logo extracted from the prototype
├─ shared/                          used by both browser and server
│  ├─ logic.ts                      scoring, sizing, SLAs, routing, deployments, access, prompts
│  ├─ sample.ts                     buildSample(): the 15 sample deals
│  ├─ conversations.ts              matching conversations to deals, activity, transcript parsing
│  ├─ sampleConversations.ts        sample email threads, meetings and calls
│  └─ types.ts                      Deal, Task, Member, Settings…
├─ server/                          Express + TypeScript API
│  ├─ index.ts                      routes, SSE streaming, static serving in production
│  ├─ db.ts                         SQLite schema, seeding, data access
│  ├─ schemas.ts                    zod validation for every request body
│  ├─ access.ts                     X-Demo-User identity + requireAccess(module, level)
│  ├─ ai.ts                         Anthropic SDK calls (extract, drafts, verify parsing)
│  ├─ firecrawl.ts                  Firecrawl Alexandria enrichment
│  ├─ gmail.ts                      Google OAuth, thread search/read, draft creation
│  ├─ capture.ts                    per-member Google sign-in, Gmail/Calendar/Meet sync
│  ├─ env.ts                        .env loading
│  └─ reset.ts                      npm run reset-db
├─ src/                             React app
│  ├─ App.tsx                       shell: sidebar, top bar, routing, theme
│  ├─ store.tsx                     app state, optimistic saves
│  ├─ api.ts                        fetch client + SSE reader
│  ├─ ui.tsx                        shared components
│  ├─ styles.css                    the prototype's CSS (variables, light/dark, mobile)
│  ├─ panel/DealPanel.tsx           the deal side panel
│  └─ views/                        Dashboard, Analytics, Inbound, Deals, Conversations, Deployments,
│                                   Companies (+ Contacts), Tasks, Team, Setup
└─ data/                            SQLite database (git-ignored)
```

## API summary

| Method and path | Access |
|---|---|
| `GET /api/status` | open |
| `GET/POST/PATCH/DELETE /api/deals[/:id]` | read: any deal module; PATCH: deals edit, or deployments edit for `dep`/`fde` only, or tasks edit for next step and activity only |
| `GET/POST/PATCH/DELETE /api/tasks[/:id]` | tasks |
| `GET/POST/PATCH /api/team[/:id]` | read open; write: team edit |
| `GET/PUT /api/settings` | read open; write: setup edit |
| `POST /api/ai/extract` | inbound edit. Returns a scored, routed deal for review (not saved yet) |
| `POST /api/ai/draft-reply`, `/api/ai/draft-proposal` | deals edit. Server-sent events stream |
| `POST /api/verify`, `/api/ai/verify-parse` | deals edit |
| `/api/gmail/*` | only when `GMAIL_ENABLED=true` |
| `GET /api/conversations[/:id]` | conversations view. Filters: `dealId`, `accountId`, `kind`, `q` (full text) |
| `POST /api/conversations` | conversations or deals edit. Logs a call or meeting by hand |
| `PATCH/DELETE /api/conversations/:id` | conversations edit (relink to a deal, remove) |
| `POST /api/conversations/:id/summarize` | conversations or deals edit, needs Claude |
| `GET /api/capture/accounts`, `POST /api/capture/connect`, `/sync`, `/accounts/:id/disconnect` | your own account, or conversations edit for anyone's |

PATCH merges fields the way the prototype's `save()` did. A stage change sets `stageAt`, plus `wonAt`, `lostAt` and `lostFrom` where they apply.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | API (tsx watch) and web (Vite) together |
| `npm run build` | type-check, build the client, bundle the server into `dist/` |
| `npm start` | run the production build on one port |
| `npm run reset-db` | wipe and re-seed the database |
| `npm run typecheck` | TypeScript only |
