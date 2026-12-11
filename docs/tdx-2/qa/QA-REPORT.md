# QA report: TDX 2.0 (lab, 2026-12-11)

All checks ran against a local production build with **QA isolation**: `LEADS_QA_ISOLATION=true`, `LEAD_WEBHOOK_URL` pointed at `scripts/qa/mock-lead-receiver.mjs`, no CAPI token, notification and sheet variables empty. No consent was given, so GTM, Pixel and HubSpot tracking did not load. No production lead record, CRM entry, email or WhatsApp message was created.

## 1. Viewport sweep: `viewport-sweep.cjs`, results in `viewport-sweep-results.json`
13 pages × 7 widths (320, 375, 390, 768, 1024, 1440, 1920) = 91 checks.

| Check | Result |
|---|---|
| Horizontal overflow | 0 / 91 (fixed earlier: About facts grid at ≤390 px, mobile header clipping) |
| Exactly one H1 | 91 / 91 |
| Console errors / page errors | 0 / 91 |
| Self-referencing canonical | 91 / 91 |

## 2. Enquiry form end to end: `form-e2e.cjs`
Contact page, one run per journey, 390 px viewport.

| Journey | Country / phone | Empty-submit errors | Bad phone rejected | Budget bands | Success state | External requests |
|---|---|---|---|---|---|---|
| business | Canada, +1 416 555 0134 | 6 flagged | yes | USD | yes | none |
| agency | UK, +44 20 7946 0958 | 6 flagged | yes | project count | yes | none |
| ai | UAE, +971 50 123 4567 | 6 flagged | yes | USD | yes | none |
| strategic | India, 98765 43210 | 6 flagged | yes | stage | yes | none |

The mock receiver got 4 payloads with the correct `niche` per journey (TDX Business Enquiry / TDX Agency Partner / TDX AI Demo Request / TDX Strategic Partnership). Each had phones normalised to E.164 where a `+` was given, the country, service, budget, message and UTM (`utm_source=qa`). HubSpot Forms and Meta CAPI calls were skipped by the isolation flag.

## 3. Unit tests: `scripts/test-tdx-site.mjs`
9 tests covering international phone acceptance, India-only 10-digit rule, INR vs USD budget bands, email validation, step-one validation, lead body shape and calculator arithmetic and edge cases. Run with Node ≥ 22.18: `node --test scripts/test-tdx-site.mjs`. CI is pinned to Node 20 (no TypeScript stripping), so this file is **not** in CI yet. Adding it needs a Node 22 step or a bump to `.nvmrc`; that decision is left to the owner.

## 4. Existing gates
- `npm run quality` (lint, typecheck, 20 Python policy tests, SEO check, build): pass
- `node scripts/security-smoke.mjs`: pass
- `node --test` AI-visibility suites plus TDX tests: 49 / 49 pass
- Protected paths (`app/real-estate-growth-audit`, `app/study-abroad-growth-audit`, `components/FunnelPage.tsx`, `components/MultiStepAuditForm.tsx`): **0 lines of diff** against `main`

## 5. Accessibility
- Lighthouse a11y (axe-core based): 100 on all 13 new pages. Two failures were fixed along the way: low-contrast inactive division tabs, and an invalid `<dl>` structure.
- Skip link, visible focus styles, `aria-expanded` mega-menu with Escape and outside-click close, labelled form fields with `aria-invalid` / `aria-describedby`, focus moved to the step heading, reduced-motion fallbacks (static hero, no reveals, no loops).
- Not done: a manual screen-reader pass (VoiceOver / NVDA) and a standalone axe sweep across all states. Recommended before launch.

## 6. Not tested here (needs owner environment)
- Live HubSpot form mapping for the four new `niche` values, and Apps Script / Sheet column handling for them
- GTM triggers for the new `tdx_*` dataLayer events (see ANALYTICS.md)
- Real-device testing (iOS Safari, Android Chrome) and field Core Web Vitals
