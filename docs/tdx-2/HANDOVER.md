# TDX 2.0 — Engineering handover

Living document. Updated at every pushed checkpoint. Last update: see git log for this file.

## 1. Repositories (verified 11 Dec 2026)

| Item | Value |
|---|---|
| Production repository (apex site) | https://github.com/TechnocratsDigimate/technocrats-daf-landing-pages |
| Production branch | `main` (Hostinger auto-deploys every push to `main`; branch has **no protection rule**) |
| Deployed commit | `86cf84c7590591e8aca582013eedade837a526ad` (#24) |
| TDX 2.0 development branch | `claude/tdx-website-redesign-y0xdbx` |
| Latest development commit | see `git log -1 origin/claude/tdx-website-redesign-y0xdbx` |
| Pull request | https://github.com/TechnocratsDigimate/technocrats-daf-landing-pages/pull/25 (draft, not to be merged without founder approval) |
| Staging | none exists. Preview locally (section 3). |

**Not the apex site:** `TechnocratsDigimate/TDX-Live` serves `tdxlive.technocratsdigimate.com` (workshop and $99 AI Visibility Audit checkout). It is not changed by TDX 2.0.

### Evidence that this repository serves technocratsdigimate.com

SHA-256 of files served by https://technocratsdigimate.com compared with `main` at `86cf84c`:

| File | Repo | Live |
|---|---|---|
| /ai-visibility-pilot.html (changed in 86cf84c itself) | 2adb1a96815b8750… | 2adb1a96815b8750… MATCH |
| /ai-visibility-self-assessment.html | 95c04ff8db2a21e9… | MATCH |
| /white-label-aeo-geo-services.html | 9d08ecf8664b9e9f… | MATCH |
| /assets/ai-visibility/page.js | 5583394a04723e9b… | MATCH |

Response headers: `x-powered-by: Next.js`, `platform: hostinger`, `server: hcdn`. Hostinger does not expose the deployed SHA, so "deployed commit" is inferred from the byte match on the file changed in that commit.

## 2. Protected production paths (from PROTECTION_RULES.md)

Never modified by TDX 2.0: `app/real-estate-growth-audit/`, `app/study-abroad-growth-audit/`, `components/FunnelPage.tsx`, `components/MultiStepAuditForm.tsx`. Shared files (`BrandHeader`, `Footer`, `WhatsAppLink`, `lib/tracking.ts`, `lib/funnel-data.ts`) are not edited; TDX 2.0 uses its own header/footer/analytics module instead.

Gate before any merge: `git diff main -- app/real-estate-growth-audit app/study-abroad-growth-audit components/FunnelPage.tsx components/MultiStepAuditForm.tsx` must be empty.

## 3. Build, run and test

Node per `.nvmrc` (CI uses it; local run verified on Node 22), Python 3.11 for policy tests.

```bash
npm ci
npm run quality              # lint, type-check, policy tests, SEO check, production build
node scripts/security-smoke.mjs
node --test scripts/test-ai-visibility.mjs scripts/test-ai-visibility-client.mjs scripts/test-aiv-pixel.mjs
npm run build && npx next start -p 3100   # local production preview at http://localhost:3100
```

## 4. Isolated QA configuration (CRM, notifications, analytics)

Never submit test leads against production. Local isolated setup:

```bash
node scripts/qa/mock-lead-receiver.mjs 4599 .qa-leads.jsonl &   # stands in for the Apps Script receiver
LEAD_WEBHOOK_URL=http://127.0.0.1:4599/ LEADS_QA_ISOLATION=true \
  NOTIFICATION_EMAIL= LEAD_GOOGLE_SHEET_URL= npx next start -p 3100
```

- `LEADS_QA_ISOLATION=true` (added in TDX 2.0, unset in production) makes `/api/leads` skip the HubSpot Forms API and Meta CAPI. Leads go only to the mock receiver; inspect `.qa-leads.jsonl` (git-ignored).
- Do not set `META_CAPI_ACCESS_TOKEN` locally.
- Analytics: GTM, Meta Pixel and HubSpot load only after the visitor clicks Accept in the cookie banner. Leave consent un-given (or Reject) in QA so no browser events are sent. To inspect events, accept consent with network requests to googletagmanager.com / facebook.com blocked, and read `window.dataLayer`.
- The AI Visibility snapshot path (`niche: ai_visibility`) has its own handler (`lib/ai-visibility-lead.ts`); the mock receiver accepts it as well. Use `utm_source=qa` for any test that must touch a real receiver: receiver-v3 excludes QA rows.

## 5. Baseline (before TDX 2.0)

- Live URL inventory: `docs/tdx-2/url-inventory-live-2026-12-11.json` (68 sitemap URLs, all HTTP 200, one H1 each).
- Screenshots (live, 375 / 768 / 1440, full page): `docs/tdx-2/screenshots/before/`.
- Lighthouse lab (local production build of `86cf84c`, simulated throttling, headless Chromium): `docs/tdx-2/lighthouse/baseline.md`. Mobile performance 96–98, desktop 100, accessibility 96, SEO 100. Live-host Lighthouse could not be run from this sandbox (its proxy blocks Chrome), so these are lab numbers on the same code, not field data.
- Full audit: `docs/tdx-2/AUDIT.md`.

## 6. Status

See `docs/tdx-2/AUDIT.md` (findings) and the "Progress" section below, updated per checkpoint.

### Progress

- [x] Production repository verified and documented
- [x] Baseline inventory, screenshots, Lighthouse
- [x] QA isolation flag + mock receiver
- [x] Design system ("Signal Editorial") and site shell (checkpoint 2, `cdbdb11`)
- [x] Homepage (`2225322`)
- [x] Commercial pages: agency partners, 7 services, work, products, about, contact (`2225322`)
- [x] Enquiry journeys, international-ready: 4 journeys, 15 countries, USD/INR, E.164 phones (`2225322`)
- [x] Security headers, /contact-us → /contact, sitemap (`afa5afc`)
- [x] Unit tests, isolated form E2E, viewport sweep, Lighthouse after (`34039ce`)
- [x] After screenshots in `screenshots/after/`, docs set, final report, draft PR (checkpoint 3)
- [ ] Owner decisions listed in `FINAL-REPORT.md` → not deployable until those are made
