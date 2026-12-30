# EDMO 360 Campaign Planner — Connected University

An agentic admissions marketing planner built for the **EDMO 360 SDE Intern Assignment**. Marketing users at the fictional **Connected University** (`example.edu`) turn an event brief into channel recommendations, compliance-checked ad copy, a landing page, a registration form, and a simulated launch—with server-enforced approval gates, role-based access control, an audit log, and a plain-language Agent Chat panel.

## Quick Setup (3 commands)

```bash
git clone https://github.com/Pranitshetty12/edmo-360-campaign-planner.git
cd edmo-360-campaign-planner
npm install && npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Run the test suite (17 unit & API integration tests):

```bash
npm test
```

> **Optional LLM provider:** The app works 100% offline using `TemplateTextGenerator`. To enable LLM-backed copy generation, copy `.env.example` to `.env.local` and set `OPENAI_API_KEY` or `GEMINI_API_KEY`. Never commit API keys.

---

## Architecture Sketch

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    Next.js App Router UI (React 19)                     │
│  Brief Form → Channel Recommendations → Drafts & Checks → Launch View  │
│  + Role Switcher (Marketing / Admissions)  + Audit Drawer  + Agent Chat │
└─────────────────────────────────┬───────────────────────────────────────┘
                                  │ HTTP + HttpOnly Role Cookie / Header
┌─────────────────────────────────▼───────────────────────────────────────┐
│                    Server API Layer (src/app/api/*)                     │
│  1. Role Guard (requireMarketingAccess → 403 for Admissions Advisor)    │
│  2. Zod Request Validation                                              │
│  3. Workflow Service (src/lib/workflow.ts)                              │
│     ├── Compliance Engine (src/lib/checks.ts)                           │
│     │     • Channel character limits (e.g., Google 30/90)               │
│     │     • No admission/acceptance/job/salary outcome promises         │
│     │     • Registration form must include active email-consent field   │
│     ├── TextGenerator Interface (src/lib/generator/)                    │
│     │     • TemplateTextGenerator (offline default)                     │
│     │     • LlmTextGenerator (OpenAI / Gemini via env var + fallback)   │
│     └── Atomic JSON File Store (src/lib/storage.ts)                     │
│           • Local: ./data/edmo-store.json | Serverless: /tmp/...        │
│           • Persists campaigns + immutable audit log across reloads     │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## Data Model

All entities are strongly typed in `src/lib/types.ts` and persisted in the JSON store (`StoreData`):

- **`Campaign`**: `id`, `institution` (`Connected University`), `status` (`recommendations | drafts | launched`), `generatorProvider`, `createdAt`, `updatedAt`, `createdBy`, `brief`, `recommendations[]`, `planApprovedAt`, `planApprovedBy`, `drafts`, `launch`.
- **`EventBrief`**: `eventType`, `program`, `title`, `dateTime`, `audience`, `registrationGoal`, `paidBudget`.
- **`CampaignRecommendation`**: `id`, `channel` (`google_search | meta | linkedin | retargeting | organic | email`), `audience`, `reason`, `budget`, `costPerRegistration`, `estimatedRegistrations` (`Math.floor(budget / costPerRegistration)`), `selected`.
- **`Drafts`**:
  - `ads[]` (`AdCopyAsset`): `id`, `channel`, `headline`, `body`, `cta`, `status` (`draft | approved`), `approvedAt`, `approvedBy`.
  - `landingPage` (`LandingPageAsset`): `id`, `heroHeadline`, `heroSubheadline`, `bodyCopy`, `highlights[]`, `ctaText`, `slug`, `status`.
  - `registrationForm` (`RegistrationFormAsset`): `id`, `formTitle`, `introText`, `submitLabel`, `fields[]` (includes `email_consent` of type `consent`), `status`.
- **`LaunchSummary`**: `launchedAt`, `launchedBy`, `totalBudget`, `projectedRegistrations`, `items[]` (`liveId`, `destinationUrl` on `connected.example.edu`, `budget`, `estimatedRegistrations`, `status: 'live'`).
- **`AuditLogEntry`**: `id`, `timestamp`, `userEmail`, `userName`, `userRole`, `action`, `campaignId`, `target`, `details`.

---

## Key Decisions

1. **Server-side enforcement as the single source of truth:** Role checks (`403 Forbidden`), Step 4 compliance checks (`422 Unprocessable Entity`), approval gates (`409 Conflict`), and launch confirmation (`400 Bad Request`) are all enforced in server route handlers and `src/lib/workflow.ts`, not just disabled buttons in the UI.
2. **Edit-invalidates-approval invariant:** Editing or regenerating any previously approved asset immediately resets its status to `draft` and clears `approvedAt`/`approvedBy`, guaranteeing no unreviewed or non-compliant edit can slip through to launch.
3. **Dual-implementation `TextGenerator` interface:** Both `TemplateTextGenerator` (offline, deterministic, zero-key) and `LlmTextGenerator` (OpenAI or Gemini via env vars, with automatic safe fallback) sit behind one TypeScript interface so swapping providers requires zero UI or workflow changes.
4. **Human-in-the-loop Agent Chat (Stretch):** Plain-language commands (e.g., `"Plan a webinar for the Online MBA on Jan 14 with $4,000"`) run the exact same server workflow, and every approval or launch step presents an explicit **Confirm** card before calling the mutation endpoint.
5. **Atomic JSON file persistence:** Writes go to a temporary file and atomically rename into place (`./data/edmo-store.json` locally, `/tmp/edmo-360-store.json` on Vercel) so campaigns and audit logs survive page reloads with zero database setup friction.

---

## What I Would Build Next

- **Postgres + Prisma/Drizzle storage:** Replace the JSON file store with PostgreSQL (e.g., Neon or Supabase) for multi-instance durability, row-level locking, and full-text audit search.
- **Real SSO & fine-grained RBAC:** Integrate university SSO (SAML/OIDC) with institution-scoped tenants and an optional "Compliance Reviewer" role separate from Marketing editors.
- **Live ad-platform connectors:** Replace the simulated launch step with real draft-campaign pushes to Google Ads, Meta Marketing API, LinkedIn Campaign Manager, and Slate/Salesforce CRM.
- **Historical CPR calibration:** Feed actual post-event registration conversion rates back into each channel's `costPerRegistration` model by program and event type.
- **Multi-turn LLM agent with tool calling:** Upgrade the chat panel to stream tool-use steps and support granular edits ("shorten the Google headline to under 30 characters") while keeping explicit human confirmation gates.
