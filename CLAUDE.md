# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

MADE2FOUND (repo and technical keys still say CoFoundery) — a Next.js web app that helps prospective and existing co-founders understand how they work, compare that descriptively within a team, and record explicit agreements. German is the default locale (`de`), English is also supported.

The actual application lives in `web/`. The repo root also contains a set of markdown "agent" prompt files (`0-Orchestrator.md` through `9-Documentation_Agent.md`, `PROJECT_CONFIG.md`, `QUICK_START.md`) describing a manual multi-agent SDLC workflow (Requirements → Architecture → UX → Frontend → Backend → QA → DevOps) intended for use by a human driving separate agent invocations. These are project scaffolding, not something Claude Code needs to roleplay — ignore them unless the user explicitly invokes that workflow.

**The current product reference is `docs/research/phase-9/`** (9.0 system audit, 9.1–9.3 implementation reports), plus `docs/research/phase-8/phase-8.5a-v3-product-reporting.md`. Some older code, instruments and tables still exist for data compatibility and the account lifecycle — their existence does not make them current. Check those docs before treating any module as the product reference.

Technical keys such as `cofoundery_locale` and other `cofoundery_*` names must not be renamed wholesale during the later rebrand; migrate them deliberately, if at all.

## Product rules (current)

- **No scores, no typology.** No overall alignment/compatibility/founder-fit score, success probability, founder types, traffic lights, hidden ranking, or radar charts. Similarities and differences are descriptive and conversation-oriented, never "compatible/incompatible".
- **Keep the levels separate.** Person (portable workstyle, capability, strengths, direction) ≠ Team (`founder_teams` + `founder_team_members`, 2–4 founders) ≠ Relationship (a concrete pair, not a team) ≠ Venture (die Beta `venture-alignment-v2-beta1` ist seit 12.11.2026 die einzige Fassung und seit 30.11.2026 die Quelle für Profilkarte, Langbericht, Teamreise, Klärblatt und Team-Langbericht; `venture-alignment-v1` bleibt nur lesbar; `assessments.venture_id` = team id) ≠ Founder Setup (20 topics, the system of record for agreements). Commitment Lab, Read My Mind and Founder in the Wild are deliberately pair-scoped.
- **Consent/share contracts are separate and never implied by each other:** research consent, workstyle/alignment share, team membership, advisor grants (person, team review, setup), FIND/discovery opt-in, capability disclosure. Joining a team grants none of them. A historical agreement is never a current team confirmation — confirmations must match the current roster.
- **Research isolation.** Workstyle v5 (like v4 before it) has exactly the 29 product answers (`alignment_answers`) and no research part (no consent, context, timings or research rows). The historical v3 (item version `v0.4`) additionally holds 23 private research/candidate answers (`workstyle_research_responses`). `research`, `core_research`, DEC and FS never reach product reports, FIND or normal advisor views. No silent fallback to older assessment versions.
- Capability: `application_level`, `ownership_wish` and `sourcing` are separate axes; only `own` counts as ownership.

## Commands

All app commands run from `web/` (or via the root `package.json` proxies, which just `--prefix web`). Node is pinned to `24.x` (`engines`).

```bash
cd web
npm run dev            # next dev
npm run build          # next build
npm run lint           # eslint
npm test               # every test file under src/
npm run db:test        # pgTAP suites via `npx supabase test db` (needs Docker + local Supabase)
npm run ci:check       # tsc --noEmit && npm test && next build && npm run db:test — run this before considering a change done
```

`db:test` (`scripts/db-test.mjs`) only runs when a `supabase_db_*` Docker container is up. Otherwise it prints a large "DATENBANKPRUEFUNGEN UEBERSPRUNGEN" banner and **exits 0**, so a green `ci:check` does not prove the DB suites ran. Before merging a migration, run `npx supabase start && npm run db:test` yourself.

### Local development helpers

Both of these are locked to a local Supabase URL (127.0.0.1/localhost, checked via `isLocalSupabaseUrl` in `src/features/auth/devLogin.ts`), not to `NODE_ENV`:

- `npm run dev:seed` — writes a local test profile using the service-role key (`scripts/dev-seed.ts`).
- `/dev-login` — signs in without going through email. Magic-link mails are not sent to real inboxes locally; they land in the local Supabase mail inbox at `http://localhost:54324`.

`npm run ai:worker` (`scripts/ai-worker.ts`) is a laptop-side process. It polls a DB job queue and sends a heartbeat that drives the "AI available" indicator. It logs in with its own account listed in `ai_workers` rather than the service-role key. It needs `AI_WORKER_EMAIL`/`AI_WORKER_PASSWORD` in `web/.env.local`, and optionally `AI_MODEL`/`OLLAMA_URL` (it runs against a local Ollama). `ai:eval`, `tts:build`, `item-analysis` and the `export:*` scripts are further one-off scripts under `web/scripts/`.

### Tests

There is no test runner config (no Vitest/Jest) despite `PROJECT_CONFIG.md` saying "Vitest + Playwright" — that doc is stale. Tests run on Node's built-in test runner (`node:test`) with a custom ESM loader (`web/scripts/register-ts-alias.mjs`) that resolves the `@/*` path alias and strips TypeScript types.

`npm test` matches `src/**/*.test.ts`, so a new test file is picked up by its name alone — do **not** register it anywhere. The pattern is deliberately not restricted to `__tests__/` directories: a suite outside one once went unrun for a long time under a narrower pattern.

To run a single file while iterating:

```bash
cd web
node --import ./scripts/register-ts-alias.mjs --test --experimental-strip-types <path-to-test-file> [more files...]
```

**Many UI tests read page/component source as text** and assert with regexes, `indexOf` ordering and exact literals (e.g. dashboard section order, team homebase order, `ProductShell` menu structure). Restructuring a page usually breaks several suites across features (`grep -rl "<file name>" src --include=*.test.ts`). Update the positive structure assertions to the new layout, but keep the negative guarantees (no score/percentage, no workbook link, loaders stay read-only, etc.).

`npm run test:founder-compat` is a hardcoded fast subset for the legacy compatibility model — a convenience, not a gate. Nothing is gated: **there is no CI in this repo** (no GitHub Actions workflow), so no test, typecheck or lint runs automatically on push, and Vercel deploys `main` on a successful `next build` alone. `npm run ci:check` is the manual stand-in and has to actually be run. `web/vercel.json` exists and configures the daily CONNECT suggestion cron (`0 7 * * *`); it is not a CI test gate.

Supabase/DB logic is tested with pgTAP suites in `supabase/tests/*.sql` (run by `db:test`, see above). Many of them pin visibility/consent and RLS guarantees, so treat them as the spec for those rules.

## Architecture

### Monorepo layout

- `web/` — the Next.js 15 (App Router) + React 19 + TypeScript app. Everything below refers to paths inside `web/` unless stated otherwise.
- `supabase/` — Postgres schema via migrations (`supabase/migrations/`, 260+ files, append-only), Edge Functions (`supabase/functions/`: session create/get/save-progress/complete), and pgTAP DB tests (`supabase/tests/`).
- `docs/` — product/model specs (mostly German). `docs/research/phase-9/` and `docs/research/phase-8/` are current; many other files in `docs/` describe earlier instrument generations.

### Supabase is the source of truth for data model

Any change to tables/columns/policies must go through a **new** migration file in `supabase/migrations/` (never edit an applied migration in place) — this is enforced convention, not just style (see the (now-superseded but still-followed) rule in `SUPABASE_GUIDE.md`). Edge Functions and RLS policies must be kept consistent with the latest migration state. Row-level security is used heavily; much of the real access boundary lives in narrow `SECURITY DEFINER` RPCs (e.g. `get_workstyle_product_team`, `get_public_network_profile`) rather than in table policies, so RLS alone does not describe the contract.

### Feature-based source structure (`web/src/`)

- `src/features/<name>/` — one directory per product feature (co-located `__tests__/`, actions, types). There are 40+ of them (`ls src/features`). When working on a feature, look for the matching directory before introducing new top-level structure.
- `src/app/` — Next.js route segments. Route groups (`(product)`, `(marketing)`, `(public-connect)`) only organise folders; several product pages live outside `(product)` (`app/me/*`, `app/report/*`, `app/join/*`). `api/*` holds route handlers (image serving, the cron target `api/cron/connect-suggestions`, invitation flows).
- `src/lib/supabase/` — `client.ts` (browser), `server.ts` (server components/actions), `middleware.ts` (session refresh, wired into `src/middleware.ts`).
- `src/i18n/` — `next-intl` setup; supported locales are defined in `src/i18n/config.ts` (`de` default, `en`), with per-locale message bundles under `web/messages/<locale>/*.json` split by domain. Keep both locale files in sync when adding copy (parity is tested).

### App chrome, roles and navigation

- There is no `(product)/layout.tsx`. The root `src/app/layout.tsx` wraps **every** page in `ProductShell` (`src/features/navigation/ProductShell.tsx`), and `isProductChromePath` (`productChromePath.ts`) decides whether the chrome renders for a path. Changes to `ProductShell` affect all pages, including Connect.
- Capabilities are combinations, not one role: `hasFounder`, `hasAdvisor`, `hasConnect`/`hasConnectAccount`. In the shell they come from `getDashboardRoleViews` (`features/dashboard/dashboardRoleData.ts`): `hasFounder` = `profiles.roles` contains founder; `hasAdvisor` = roles contains advisor **or** active membership in an advisor org (advisor person grants and team reviews are not counted; the old pair advising no longer counts since 28.12.2026). Post-login routing (`features/auth/postAuthRedirect.ts` → `productEntry.ts` `resolveProductEntryPath`) uses `profiles.roles` only — the two definitions differ.
- `ProductShell` derives `activeView` (`"founder" | "advisor"`) from the path (`/advisor/*` → advisor) or a per-page `ProductNavigationOverride`; `DashboardViewSwitch` shows the founder/advisor toggle only for users with both roles. These flags shape the UI only — every advisor/founder page enforces access server-side (grants, RPCs, RLS); never derive permissions from navigation state.

### Instrument versioning and the current workstyle

Every stored answer belongs to a named questionnaire version (an "instrument"). `src/features/instruments/instruments.ts` lists them:

- `INSTRUMENT_IDS` is mirrored in the `instruments` table, where it is the foreign key for answers. A test keeps the two in sync, so a new ID needs both a migration and a code change.
- An ID never gets a new meaning, and a retired one is archived rather than deleted. DB `status` (`draft`/`archived`) is not a reliable signal of what the product offers.
- **`CURRENT_INSTRUMENT_ID` is legacy despite its name**: it is `founder-compatibility-v1`, the old base/values world that historical readers still need. Do not swap it.
- **The current journey is named in `instruments/workstyle/current.ts`**: `founder-workstyle-pretest-8-5a-v5` (item version `v5.0`, manifest `5.0.0`, 29 questions: 20 two-option choices, 5 influence, 4 unrest; no research part; since 13.11.2026, migration `20270420120000`), survey at `/research/workstyle-pretest?version=8.5a-v5`, report at `/me/profile/workstyle`. Only v5 counts as the current workstyle profile (`workstyle_current_core_assessment`): teams, sharing, FIND and advisors see v5 only; a v4 or v3 profile stays readable for its owner as the earlier version (only while no v5 exists), v4 only resumes, never starts anew (same migration), and v3 likewise (migration `20270302120000`). Comparisons require identical instrument/manifest/item versions; `assertInstrument` throws on a mismatch instead of guessing.

Six product areas: EVI, EXP, EL, VOICE, AMB, ORG. DEC (candidate) and FS (research facet) are not product areas. Do not add constructs.

### Current vs historical surfaces

- **Current reporting** is `src/features/reporting/workstyle/` (`data.ts`, `model.ts`, `IndividualWorkstyle`, `TeamWorkstyleReport`, schema `workstyle-report/1.0.0`): deterministic, score-free, 2–4 members, report → Founder Setup handoff via `setupHandoff.ts`. Product snapshots (`workstyle_product_snapshots`) are only served while current permitted input still equals the stored input — revocation protection, not an archive.
- **Emotionale Kompetenzen** (fifth Ich part since 02.12.2026, instrument `founder-emotional-competence-v1`): own tables `ec_*` (not `assessments`), owner reads via `get_my_emotional_competence`; never FIND. Since 02.12.2026: per-area mutual team share (`ec_team_shares`, `get_ec_team`) and, as an OPTIONAL, beta-labelled programme view `emotional` (only with consent, read via `get_program_person_emotional`). Team and programme get the six areas WAHR/REG/KON/FB/REF/UNS only — never block 8 (strain), VER (trust) or QC; those promises are in the consent texts. Block 8 only with explicit consent (`consent_events` kind `ec_strain`), withdrawal deletes it. Items frozen in `docs/research/emotionale-kompetenzen/` → `web/scripts/build-ec-v1-registry.py`. Flow `/profile/emotionale-kompetenzen`, report `/me/profile/emotionale-kompetenzen` (describes answers only; no levels until experts have rated the options).
- **Current routes:** `/me/profile`, `/me/profile/workstyle`, `/profile` (editor), `/discovery*`, `/connections`, `/teams/[teamId]` (+ `/workstyle`, `/setup`, `/roles`, pair labs), `/founder-alignment/vorhaben*` (venture alignment — current despite the old path prefix), `/advisor/*`, `/team-intake*`.
- **Blog (public, outside the product chrome):** `/blog`, `/blog/[slug]`, `/blog/feed.xml`, admin at `/admin/blog` (`features/blog/`, table `blog_posts`). Language per post (`de`/`en`), path draft → approved → published, never automatic. It must not touch members, teams, accounts or research data, and it carries no tracking.
- **Legacy routes removed (28.12.2026).** The old pages are gone: `/me/base`, `/me/values`, `/me/report`, `/report/*`, `/matching/*`, `/workspaces/*`, `/session/*`, `/invite/[sessionId]/*`, `/advisor/report`, `/advisor/snapshot`, `/advisor/session`, `/advisor/invite/*`, `/team-invite/*`, `/debug/*`, and under `/founder-alignment/` the `pilot`, `profil`, `versionen`, `workbook`, `prepare-conversation`, `suche`, `vorhaben/antworten` and `vorhaben/bestaetigen` pages. `next.config.mjs` redirects stored links to the current pages. Do not bring them back.
- **Legacy code still present** (not part of the current journey, do not build on it): the v1 compatibility/scoring model in `src/features/scoring/` and `src/features/questionnaire/`, and v1 report code in `src/features/reporting/` (the `build*Section` builders, `founderMatchingEngine.ts`, `actions.ts`). No page shows v1 content anymore; the remaining caller is the invitation flow (`finalizeInvitationIfReady` on the dashboard still writes `report_runs`), which is the next cleanup step. `reporting/` also holds current code such as `profileReadModel.ts` and `workstyle/`.
- **Old pair advising removed (28.12.2026).** Proposing/approving/inviting a pair advisor (`relationship_advisors`), the advisor session sheet, the advisor-initiated pair invite (`advisor_team_invites`) and new Founder Setup grants for such advisors are gone. Kept on purpose, because a consent must stay revocable: `FounderRelationshipAdvisorPanel` (team page) and `FounderSetupAdvisorAccessPanel` (setup page) list existing access with a revoke button only. Advisors accompany teams through programs and team reviews. The legacy tables (`relationship_advisors`, `founder_alignment_workbook_advisors`, `advisor_team_invites`, `founder_team_advisor_setup_grants`, `report_runs`, …) and the account-deletion/scrub/export functions stay load-bearing until a deliberate migration drops the tables.
