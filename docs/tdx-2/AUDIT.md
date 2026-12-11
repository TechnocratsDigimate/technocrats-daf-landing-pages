# TDX 2.0 — Baseline audit (11 Dec 2026)

Scope: https://technocratsdigimate.com at `main` 86cf84c. Method: headless Chromium (Playwright) against production for inventory, content and screenshots; Lighthouse 12 against a local production build of the same commit (the sandbox proxy blocks Chrome from reaching the live host). Independent Codex QA findings are merged in and marked [Codex].

## 1. Architecture

- Next.js 16.4.5 (App Router, React 18.3), Tailwind 3.4, TypeScript. Static HTML pages in `public/` for the AI Visibility pilot, self-assessment and three articles.
- Hosting: Hostinger Node.js, auto-deploy on push to `main`. CI: `.github/workflows/quality.yml` runs on PRs and on `main` (lint, types, Python policy tests, SEO check, build, security smoke, AI Visibility tests).
- Lead pipeline: forms → `POST /api/leads` → (a) HubSpot Forms API, fire-and-forget; (b) Meta CAPI `Lead` if `META_CAPI_ACCESS_TOKEN`; (c) Google Apps Script receiver (`LEAD_WEBHOOK_URL`) → Google Sheet + notification email. AI Visibility snapshot leads use `lib/ai-visibility-lead.ts`.
- Tracking: consent-gated (opt-in) GTM `GTM-T55Z3JH6`, Meta Pixel 357870675925394, HubSpot 246581458; Google consent mode default denied. UTM capture only after consent.
- Dependencies: `npm audit --omit=dev` → 0 vulnerabilities.
- Rollback: Hostinger deploys `main`; revert the merge commit on `main` (or redeploy 86cf84c in hPanel).

## 2. URL inventory

68 sitemap URLs, all 200, one H1 each, self-canonical except where noted (`url-inventory-live-2026-12-11.json`).

| Finding | Severity | Action |
|---|---|---|
| ~30 near-duplicate blog posts: 6× "free AI tools replace ₹20,000 stack", 4+3× "Meta ads CPL rising", 3+2+2+2× "Meta ads lead quality", 3× real-estate Meta ads, 3× Reels ads, 2× "AI changing Meta ads" | High (cannibalisation, thin duplication) | Consolidation redirect map proposed in `SEO-MIGRATION.md`; owner chooses the survivor per cluster before any redirect ships |
| `/audit` is `noindex, nofollow`, no canonical; `/contact-us` (legacy, possibly linked externally) 308 → `/audit` | Medium | `/contact-us` → new indexable `/contact` |
| `/free-growth-audit` self-canonical, indexable; `/audit` is a separate noindexed short form | Info [Codex asked] | Verified: no redirect between them; no canonical conflict. Kept as is |
| `/courses`, `/courses/*`, `/free-google-ai-tool` have no canonical | Low | Add self-canonicals when touched |
| Sitemap `lastModified` is a fixed 7 Jun 2026 for most static pages | Low | Update for changed pages |

## 3. Homepage content

- Word count in `<main>`: 706 (this audit) / 683 [Codex] — difference is counting method (innerText of main vs visible text). Not extreme, but repetitive:
  - The 7-stage Ads → Sale model appears twice (hero card and "connected system" section).
  - "Growth audit" is explained three times (problem section, "What your audit documents", closing band).
  - Two separate "diagnose/leak" sections say the same thing.
- Desktop H1 is 15 words at 62px and wraps to ~7 lines [Codex]; primary CTA sits below the first screen on desktop [Codex].
- Positioning is India-only ("Built for Indian businesses"); no AI automation, creative or agency-partner offer on the homepage; no founder page; no portfolio.
- Trust: no testimonials or case studies (none are verified — `ASSETS_REQUIRED.md` lists them as missing). Correctly, none are invented.
- Cookie consent banner overlaps the hero supporting copy on first load [Codex].

## 4. Funnel

| Item | Finding |
|---|---|
| `/free-growth-audit` form | India-centric: phone must be a 10-digit Indian mobile; budgets only in INR; "Not running ads yet" is hard-disqualified [Codex] |
| International phone acceptance | Unverified/false for non-Indian numbers in this form [Codex]; AI Visibility snapshot form is separate (US-oriented) |
| Booking | `NEXT_PUBLIC_BOOKING_URL` (value lives in Hostinger env, not in repo) |
| WhatsApp | +91 94677 44000 via `WhatsAppLink` |
| Thank-you pages | `/thank-you/*`, disallowed in robots |
| Meta `Lead` | Shared between Indian funnels and AI Visibility (CHECKPOINT blocker 3) |
| UTM attribution | Captured only after analytics consent (owner decision pending) |

## 5. Technical

- Lighthouse lab baseline (`lighthouse/baseline.md`): mobile perf 96–98, desktop 100, a11y 96, BP 100, SEO 100. The redesign must not regress these.
- Security headers on production: only `content-security-policy: upgrade-insecure-requests`. Missing: HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`/`frame-ancestors`, `Permissions-Policy`. Fix in `next.config.mjs` headers (low risk).
- robots.txt: allows all, blocks `/api/` and `/thank-you/`, lists sitemap. OK.
- Structured data: Organization (layout), WebSite + Service (home). `areaServed` lists Indian cities and Dubai — narrower than the international positioning.
- Console errors on live blog posts: images from `images.unsplash.com` were blocked by this sandbox's network policy, not necessarily a production error. Re-check from an unrestricted network.
- Accessibility: shared `BrandHeader` "TD" badge white on #F02D2B = 4.1:1 (pre-existing, in a shared file).

## 6. Product readiness (what can be published as available)

| Offering | Status | Evidence |
|---|---|---|
| Performance marketing, Meta/Google Ads, lead generation, tracking, landing pages | Available | Existing service pages, live funnels |
| Social media marketing | Available | `/services/social-media-marketing` |
| TDX AI Visibility — free snapshot | Available | `/ai-visibility-pilot.html` live form |
| TDX AI Visibility — $99 audit | Available | tdxlive.technocratsdigimate.com/ai-visibility-audit (checkout live) |
| AI Visibility pilot $149 / $497 | Available | pilot page |
| White-label AEO/GEO for agencies | Available | `/white-label-aeo-geo-services.html` |
| TDX Academy (courses, workshops) | Available | `/courses`, TDX Live |
| AI agents, business/marketing/sales automation | Pilot (scoped per project; no published case study) | No public product or verified deployment |
| TDX Automation Factory | In development | No public product |
| TDX Digital Store | In development | No public storefront verified |
| Creative studio / AI video | Available as service; portfolio = own campaigns only | TDX Live workshop ad creatives (own work, Nov 2026) |
| Client case studies, testimonials, results | None verified | Must not be shown |
