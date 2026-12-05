# STEAL-001 CHECKPOINT

Single source of truth for continuing STEAL-001 work. Update after every completed milestone.
Commercial target: first USD 1,000 collected, then USD 10,000/month. Additional spend: INR 0.

## State recovered on 5 December 2026 (Claude Code takeover from Codex)

Codex completed and merged to `main` (PRs #8–#20, head `0feee12`):
- Live landing page `/ai-visibility-pilot.html` (approved design, snapshot + strategy-call forms, consent-gated GTM/GA4/Meta).
- Genuine TDX self-assessment `/ai-visibility-self-assessment.html` (0/6 mentions, 0/6 citations) and expanded panel JSON (0/23 mentions, 0/22 captured citations). Both baselines are immutable.
- Hub `/ai-visibility` + three owner-approved articles: white-label AEO/GEO, audit method for mentions/citations, SEO vs AEO vs GEO.
- Lead receiver (Apps Script → Sheet + email), Meta Lead verification (one Lead per accepted form), Search Console verification + sitemap submission.
- Details: `docs/steal-001-*.md`, `integrations/apps-script/README.md`.

No uncommitted Codex work was found (fresh clone, clean tree). Stale remote branches were not touched.

## Milestone 1 — Technical SEO / entity clarity / hub (Claude, branch `claude/steal-001-continuation-jh81i0`)

Changed files:
- `app/layout.tsx` — site-wide Organization: description now states the US AI-visibility offer alongside India performance marketing; `areaServed` IN + US; `knowsAbout`. Same `@id` as the landing page's Organization.
- `app/page.tsx` — removed the duplicate, conflicting homepage Organization (no `@id`, empty `sameAs`). WebSite now has `@id` + publisher reference. `ProfessionalService` (a LocalBusiness subtype with no address) replaced by an accurate `Service` with `provider` → Organization. Visible content unchanged.
- `app/ai-visibility/page.tsx` — CollectionPage + ItemList + BreadcrumbList JSON-LD; new visible "Buyer questions, answered directly" section (5 answer-ready Q&As, each linking to the relevant article, pricing or self-assessment). No FAQ/AI-specific schema added.
- `content/blog/drafts/` (NEW, not read by the site or the SEO gate):
  - `how-to-check-if-chatgpt-recommends-your-business.json` — priority article #1 (owner-facing DIY method).
  - `we-audited-our-own-ai-visibility.json` — priority article #3, every figure taken from the two published evidence files.
  - Priority article #2 (white-label) is already live.

Test results (local, this branch):
- `npm run lint`, `type-check` — pass. Policy tests 20/20 pass. `seo:check` pass. `npm run build` pass (exit 0).
- `test-ai-visibility.mjs` 13/13, `test-ai-visibility-client.mjs` 11/11, `security-smoke.mjs` pass.
- Protected pages `app/real-estate-growth-audit/`, `app/study-abroad-growth-audit/`: no diff; both return 200 on the local production server.
- Local render: `/ai-visibility` 200, one H1, valid JSON-LD, no horizontal overflow at 1440px or iPhone 13, no page errors. Draft URLs return 404 (correct: unpublished).

## Milestone 2 — Live verification (production, read-only, no lead submitted)

- `scripts/verify-organic.py` against production: 7 pages HTTP 200, 21 internal links/images 200, canonicals self-referencing, one H1 each, no noindex, sitemap contains all sprint pages (66 URLs), robots allows public pages and blocks `/api/` for Googlebot, OAI-SearchBot and PerplexityBot UA probes. **0 errors.**
- QA URL in headless Chromium (desktop 1440 + iPhone 13): 200; no GTM/Meta/GA request before consent; consent panel shown; after "Accept" only `/api/ai-visibility/config` + GTM `GTM-T55Z3JH6` load; hero URL step sends no POST and no Lead, normalises the URL (path/query dropped) and focuses Name; all inputs labelled; snapshot requires website/name/email/consent; strategy form requires its 7 fields; no horizontal overflow; hero CTA above the fold on both. UTM params remain in the URL for submit-time capture.
- Meta dataset 357870675925394 (read-only API): 5 Dec — 40 PageView, 16 raw Lead rows (8 BROWSER + 8 SERVER in 3 hourly buckets matching the QA test window); quality endpoint counts 9 Lead events → browser/server pairs are being deduplicated. Lead EMQ 8.3, no diagnostics, 0 delayed events. All of these are QA leads, not customers.

## Blockers / owner decisions

1. **Publish milestone 1**: merge branch `claude/steal-001-continuation-jh81i0` to `main` (Hostinger auto-deploys main). Not merged by Claude: production change needs owner approval.
2. **Approve the two draft articles** (read them in `content/blog/drafts/`). To publish: move to `content/blog/automated/`, set `status: "approved"`, `datePublished`/`dateModified` to the publish date, add `reviewer` + `humanReview` like the existing three, run `npm run quality`, merge. Publish article #3 only after milestone 1 is live (it states the entity update was made). Add both URLs to `PAGES` in `scripts/verify-organic.py`.
3. **Meta Lead signal is shared**: the pixel's `Lead` also serves Indian funnels and existing ad set "TD | Lead Gen | 260624" optimises on it. Before any STEAL-001 campaign, create a custom conversion `Lead` where `content_category = ai_visibility` and optimise on that. Exclude QA leads (rows 19–28, utm_source=qa) from reporting. No ad/pixel change was made.
4. **UTM capture depends on analytics consent** (by design in `page.js`). Visitors who reject/ignore the banner arrive in the sheet without campaign source. Owner/legal decision whether first-party UTM storage on the lead record should be consent-independent; not changed.
5. Search Console indexing status / GA4 reports need the owner's logged-in session (not accessible from this environment).
6. US payment collection route still unverified (see organic-growth doc) — required before the first USD 1,000 can be collected.

## Exact next action

Owner: review + merge `claude/steal-001-continuation-jh81i0`, then run `python scripts/verify-organic.py --output <file>` and confirm `/ai-visibility` shows the "Buyer questions" section live. Then approve or edit the two drafts.
