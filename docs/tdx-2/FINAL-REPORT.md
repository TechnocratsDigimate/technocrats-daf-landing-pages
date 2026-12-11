# TDX 2.0: final report (sprint status, 11 Dec 2026)

## Verdict
**Not production-ready yet. Do not merge or deploy.**

The code, design and funnels are complete and pass every automated gate the repository has:
- quality: lint, types, policy tests, SEO checks, build
- security smoke test
- 49 node tests
- 91/91 viewport checks
- isolated form E2E on all 4 journeys

Lighthouse lab scores pass for performance (≥90 mobile, 100 desktop), accessibility (100) and SEO (100) on all 13 new pages. It stays "not ready" because:
1. **Mobile LCP (lab) is 1.9–2.8 s on the new pages, above the 2.5 s gate on several pages** (home 2.7 s, /work up to 3.6 s). INP cannot be measured in the lab.
2. **Owner-only steps are open:**
   - lead routing for the 4 new `niche` values in HubSpot and the Sheet
   - GTM triggers for the `tdx_*` events
   - branch protection on `main`
   - content sign-offs (below)
3. **No manual screen-reader or real-device pass** has been done.

## What shipped on the branch
| Area | Delivered |
|---|---|
| Design system | "Signal Editorial": 3 directions rendered, one chosen; scoped tokens, type, motion; `DESIGN-SYSTEM.md` |
| Homepage | 12 sections per brief; signature SVG network hero; division explorer; 6-stage funnel; growth calculator; AI showcase with our own published AI-visibility baseline (0/6 mentions, shown as a fact); own creative; agency section; evidence; founder; finder plus 4 pathways |
| Commercial pages | Performance marketing & lead generation, social media, conversion funnels, AI agents (Pilot), business automation (Pilot), creative studio, AI video production, agency partners (P0), work, products, about, contact |
| Conversion | One accessible 2-step enquiry form, 4 journeys, international (15 countries, USD/INR, E.164), posting to the existing `/api/leads` pipeline |
| Functional features | Growth calculator, service recommender, labelled automation demo, AI visibility integration (snapshot, $99 audit, research), product showcase with real status, portfolio of own campaigns |
| SEO/AEO | Same URLs for home and services; `/contact-us` fixed; 10 new sitemap URLs; JSON-LD; `areaServed`; blog consolidation map **proposed only** |
| Security | 5 security headers; QA isolation flag; no new dependencies or third parties |
| Evidence | `AUDIT.md`, `lighthouse/baseline.md` + `after.md`, `qa/QA-REPORT.md`, `BEFORE-AFTER.md`, screenshots before/after, URL inventory |

## Codex findings: status
| Finding | Status |
|---|---|
| Homepage 683 words | Editorial copy 396 words (−44%); 687 including interactive tool UI |
| Desktop headline 7 lines | 3 lines at all 7 widths |
| Primary CTA below first screen | Above the fold at all 7 widths |
| Cookie banner overlaps copy | Re-positioned via scoped CSS; component untouched |
| Form India-centric / phone / INR-only | Fixed in the new form; tested with CA, UK, UAE and IN numbers |
| Sitemap 68 URLs | 78 now; consolidation of about 30 duplicate posts proposed (`SEO-MIGRATION.md`), awaiting owner choice |
| /free-growth-audit vs /audit | Verified: `/audit` is noindex with no canonical, and there is no redirect between them. Recommendation in `SEO-MIGRATION.md`; `/contact-us` no longer points to `/audit` |

## Honesty constraints applied
- No testimonials, client logos, case studies, results or guarantees (none verified).
- Platform names appear as plain text and are labelled "not partnerships or endorsements".
- No offices outside India; "India-based, working with businesses worldwide".
- AI agents and business automation are labelled **Pilot**; Automation Factory and Digital Store are labelled **In development** with "Register interest", not "Buy".
- Demos are labelled "Simulated demonstration · sample data"; the calculator says "Not a forecast".
- Agency pricing and terms are not published.
- The official logo is not replaced.
- Reference sites (activetheory, lusion, linear, stripe and others) are **not reachable from this sandbox's network allowlist**. They were not fetched or studied live; the design draws on general knowledge of their principles. Nothing was copied.

## Owner decisions needed
1. Confirm or edit the AI-video FAQ answers (likeness consent, AI-content labels, licences), which describe intended practice.
2. Social media page proof: we show our own TDX Live **ad** creatives as "verified own work". Downgrade to "demonstration" if you prefer.
3. Choose a survivor slug per blog cluster before any consolidation redirects.
4. `/audit`: canonical to `/free-growth-audit`, or 308 it there.
5. Accept the LCP trade-off, or approve one of the further optimisations in `lighthouse/after.md`.
6. Add `scripts/test-tdx-site.mjs` to CI (needs a Node 22 step or `.nvmrc` bump).
7. Optional: `NEXT_PUBLIC_BOOKING_URL` for a booking button after enquiry.

## ₹0 confirmation
No purchase, subscription, paid API, domain or paid tool was used or added. Fonts are OFL and self-hosted. fontTools (open source) ran in the sandbox only.

## How to deploy and roll back
See `DEPLOY-ROLLBACK.md`. Merging = deploying. Rollback = revert the merge commit (last good SHA `86cf84c`).
