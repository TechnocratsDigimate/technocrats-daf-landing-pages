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

## Milestone 3 — Owner-supplied articles integrated (draft-protected)

Source of truth: `content/ai-visibility-articles/*.json` (owner-supplied wording, verbatim; only headings, links, the baseline table and the standard snapshot button were added — listed per file in `integrationEdits`). Author: Technocrats Digimate (Organization). No person, credentials or review history invented.

| # | Intent | URL (after approval) | SEO title |
|---|---|---|---|
| 1 | Educational | /how-to-check-chatgpt-visibility.html | How to Check If ChatGPT Recommends Your Business |
| 2 | Commercial | /white-label-aeo-geo-services.html | White-Label AEO & GEO Services for Marketing Agencies |
| 3 | Original research | /tdx-ai-visibility-baseline.html | We Audited Our Own AI Visibility: Here's What We Found |

Changed files: `scripts/build-ai-articles.mjs` (generator: publish / `--preview` / `--check`), `lib/ai-visibility-articles.ts`, `app/sitemap.ts`, `app/ai-visibility/page.tsx` (lists approved articles; buyer-question links follow a replacement; hero text contrast fix), `next.config.mjs` (approval-gated 301/308 from superseded URL), `app/blog/[slug]/page.tsx` + `lib/blog/*.ts` (review date read from each article's `humanReview.date` instead of a hardcoded 5 Dec 2026 — output for the existing 3 articles unchanged), `public/assets/ai-visibility/article.css|article.js`, `scripts/verify-organic.py` (checks approved articles automatically), `package.json` (`seo:check` now also runs `build-ai-articles --check`), `.gitignore` (`/.preview/`). Superseded my own earlier drafts in `content/blog/drafts/` (deleted, never published).

Draft protection: generator writes to `public/` only when `status: "approved"` AND `datePublished`, `dateModified`, `approvedBy`, `approvedOn` are set; reverting to draft deletes the page. Sitemap, hub listing and the redirect from `/blog/white-label-aeo-geo-services-agencies` → `/white-label-aeo-geo-services.html` all switch on only at approval. CI fails if `public/` and sources drift.

Fact verification (5 Dec 2026):
- Article 3 numbers checked by the generator against `public/assets/ai-visibility/tdx-self-assessment-2026-12-05.json` on every build: 3 questions, 2 platforms, 6 answers, 0 mentions, 0 citations, research date 2026-12-05 — all match. Model versions/US geolocation unverified — matches evidence limitations.
- Snapshot scope ($0, one website + US market, 5 prompts, ≤2 platforms, evidence summary + up to 3 priorities, human-reviewed, no card), $149 / $497 / custom pricing, agency-labelled reporting, "client contact coordinated through you", no passwords, not a self-serve subscription, competitor presence — all match `public/ai-visibility-pilot.html`.
- Google claim verified on the live page (HTTP 200, title "Google's Guide to Optimizing for Generative AI Features on Google Search"): "The best practices for SEO continue to be relevant because our generative AI features on Google Search are rooted in our core Search ranking and quality systems."
- $799/$497 example is explicitly labelled hypothetical in the copy.
- Owner note (not changed): article 3 says "We intend to expand our initial measurement set"; an expanded 20-prompt / 23-answer panel (0/23 mentions) already exists in `tdx-expanded-panel-2026-12-05.json`. True as written, but you may want to mention it.

Tests:
- State A (committed, all draft): `npm run quality` exit 0 (lint, types, 20/20 policy, SEO + article sync check, build). API 13/13, client 11/11, security smoke pass. Protected pages no diff, 200. Article URLs 404, absent from sitemap; old white-label blog 200.
- State B (simulated approval in a throwaway copy, not committed): build exit 0; 3 articles 200, text/html, no robots noindex, self-canonical, exact SEO titles/descriptions, 1 H1, Article+Organization+BreadcrumbList JSON-LD valid, 2 snapshot CTAs each; in sitemap; old white-label URL → 308 to new URL and removed from sitemap; 21 internal links 200 with no redirect chain; desktop 1440 + iPhone 13: no overflow, no console errors; axe-core WCAG 2.1 AA: 0 violations on all three articles.
- Remaining a11y item (pre-existing, not changed): shared `BrandHeader` "TD" badge white on #F02D2B = 4.1:1. Shared with protected pages, so left for an approved change.

## Milestone 4 — Approval and publication (6 December 2026 IST)

- Owner approval received in session: "APPROVED FOR PUBLICATION. Reviewer: Gautam Punj, Founder, Technocrats Digimate Pvt. Ltd." All three articles: `status: approved`, `approvedOn`/`datePublished`/`dateModified` 2026-12-06 (IST date of approval). Research date remains 2026-12-05.
- Article 3: added a separate "Expanded assessment" section at owner's instruction — 20 questions, 23 answers (15 ChatGPT, 8 Perplexity), 0 mentions, 0 site citations of 22 answers with captured links (Q06 Perplexity capture unavailable). Verified against `tdx-expanded-panel-2026-12-05.json` and now enforced by the generator (`expandedEvidenceChecks`; negative test with a wrong count fails the build). Original 0/6 baseline table unchanged.
- Gates before PR: `npm run quality` exit 0 (lint, types, 20/20 policy, SEO + article sync, build); API 13/13, client 11/11, security smoke pass; protected pages and `public/ai-visibility-pilot.html` no diff. Local production server: 3 articles 200, one H1, Article JSON-LD, 2 snapshot CTAs, no noindex, 0 axe violations desktop + mobile, 22 internal links 200; old white-label URL 308 → new URL.

## Milestone 5 — Live in production (verified 6 December 2026, ~20:08 IST)

PR #21 squash-merged as `b56bee3cd4f761cd5781a5f1e98c526cf25c0491` after the required `quality` check passed on head `0d24424`. Hostinger auto-deploy went live about 1.5 minutes after the merge.

Live URLs:
- https://technocratsdigimate.com/how-to-check-chatgpt-visibility.html
- https://technocratsdigimate.com/white-label-aeo-geo-services.html
- https://technocratsdigimate.com/tdx-ai-visibility-baseline.html

Production evidence (`scripts/verify-organic.py`, 0 errors):
- **Pages:** 9 pages return 200 with self-referencing canonicals, one H1 each and no noindex. 24 internal links/images return 200.
- **Structured data:** each article has Article + Organization + BreadcrumbList. `datePublished` and `dateModified` are 2026-12-06, and the author is `#organization`.
- **Sitemap:** HTTP 200. All three articles are listed with lastmod 2026-12-06. The old white-label blog URL is no longer listed.
- **Redirect:** `/blog/white-label-aeo-geo-services-agencies` returns 308 to `/white-label-aeo-geo-services.html`. The trailing-slash variant takes two 308 hops to the same place.
- **Crawlers:** robots.txt allows Googlebot, OAI-SearchBot and PerplexityBot on the pages and blocks `/api/`.
- **Article 3 content:** the separate 0/6 baseline table and the expanded 20/23 section are both live, and the approval line names Gautam Punj, Founder.
- **Browser and accessibility:** desktop 1440 and iPhone 13 show no overflow or console errors, 2 snapshot CTAs per article, and 0 axe WCAG 2.1 AA violations on all three articles.
- **Unchanged files:** the landing page and the self-assessment are byte-identical to the repo (sha256 `f0487564…` and `95c04ff8…`). The protected pages have no diff since `0feee12`.

## Blockers / owner decisions

1. ~~Publish milestones 1–3~~ Done: PR #21, live 6 Dec 2026.
2. ~~Content review~~ Done (approved by Gautam Punj, 6 Dec 2026). To publish future articles, follow the same steps: To publish one: in its JSON set `status: "approved"`, `datePublished`, `dateModified`, `approvedBy` (real reviewer name) and `approvedOn`; run `npm run ai-articles:build` then `npm run quality`; commit; merge to main. Then run `python scripts/verify-organic.py --output <file>` against production and submit the sitemap in Search Console.
3. **Meta Lead signal is shared**: the pixel's `Lead` also serves Indian funnels and existing ad set "TD | Lead Gen | 260624" optimises on it. Before any STEAL-001 campaign, create a custom conversion `Lead` where `content_category = ai_visibility` and optimise on that. Exclude QA leads (rows 19–28, utm_source=qa) from reporting. No ad/pixel change was made.
4. **UTM capture depends on analytics consent** (by design in `page.js`). Visitors who reject/ignore the banner arrive in the sheet without campaign source. Owner/legal decision whether first-party UTM storage on the lead record should be consent-independent; not changed.
5. **Search Console (owner, logged in):** no Search Console tool is connected to this session, and Google retired the anonymous sitemap ping. Resubmit `https://technocratsdigimate.com/sitemap.xml` under Sitemaps, then use URL Inspection → Request indexing for the 3 article URLs. GA4 reports also need the owner's session.
6. US payment collection route still unverified (see organic-growth doc) — required before the first USD 1,000 can be collected.

## Exact next action

Owner: in Search Console, resubmit the sitemap and request indexing for the three article URLs, then record the date. Next Monday, run the weekly measurement procedure in `docs/steal-001-organic-growth.md`. Before any STEAL-001 Meta campaign, create the `content_category = ai_visibility` custom conversion (blocker 3).

## 8 Dec 2026: consent-gated education pixel + $99 audit CTA (PR, not merged)

Branch `claude/aiv-consent-pixel-audit-cta`. Awaiting founder approval; do not merge without it.

- `public/assets/ai-visibility/aiv-pixel.js`: Meta Pixel 357870675925394 loads only after `td_tracking_consent=accepted`. One PageView + one ViewContent per page, `trackSingle`, autoConfig off, revoke on reject. ViewContent `content_ids` = `tdx-aiv-edu-<page>` (hub: `tdx-aiv-edu-hub`; blog: `tdx-aiv-edu-blog-<slug>`), `content_category` `ai_visibility_education`, no value.
- Loaded on the 3 static guides (generator now adds a cookie panel + "Cookie preferences" footer button), `/ai-visibility` and the 3 AI Visibility blog posts. Not on the pilot, self-assessment or protected pages.
- Audit audiences (URL contains `tdxlive.technocratsdigimate.com/ai-visibility-audit`) cannot match these pages.
- $99 audit CTA added beside the free snapshot CTA (snapshot, $149 and $497 offers unchanged). UTMs: `utm_source=technocratsdigimate&utm_medium=referral&utm_campaign=aiv_education&utm_content=<page>_audit_cta`.
- Privacy policy section 4: one added sentence on education-page Meta events.
- Do NOT add a Meta PageView tag in GTM: it would duplicate these events.
- Rollback: revert the merge commit on main; Hostinger auto-deploys main.
