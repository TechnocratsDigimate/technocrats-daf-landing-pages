# SEO migration: TDX 2.0

## Principle
No indexed URL is removed. The redesign reuses the existing URLs for the homepage and both existing service pages, adds new URLs, and changes only two legacy redirect targets.

## URL map

| URL | Before | After | Status | Canonical |
|---|---|---|---|---|
| `/` | Old homepage (`app/page.tsx`) | TDX 2.0 homepage (`app/(site)/page.tsx`) | 200 | self |
| `/services/performance-marketing-lead-generation` | Old service page | TDX 2.0 service page. SEO title kept: "Performance Marketing & Lead Generation Agency \| Technocrats Digimate" | 200 | self |
| `/services/social-media-marketing` | Old service page | TDX 2.0 service page. SEO title kept | 200 | self |
| `/contact-us`, `/contact-us/` | 308 → `/audit` (a **noindex** page) | 308 → `/contact` (indexable) | 308 | n/a |
| `/testimonial`, `/testimonial/` | 308 → `/#proof` (anchor removed in redesign) | 308 → `/work` | 308 | n/a |
| `/contact` | none | new | 200 | self |
| `/agency-partners` | none | new (P0 white-label funnel) | 200 | self |
| `/about`, `/work`, `/products` | none | new | 200 | self |
| `/services/conversion-funnels`, `/ai-agents`, `/business-automation`, `/creative-studio`, `/ai-video-production` | none | new | 200 | self |
| Every other URL (blog, courses, audits, AI visibility, static HTML, thank-you) | unchanged | unchanged | — | unchanged |

All new URLs are in `app/sitemap.ts` with `lastModified` 2026-12-11. Previous sitemap: 68 URLs. Now: 78 (10 new, no duplicates, none removed).

## /free-growth-audit vs /audit (Codex finding)
Verified live on 11 Dec 2026:
- `/free-growth-audit`: 200, self-canonical, indexable. This is the public audit funnel.
- `/audit`: 200, `noindex, nofollow`, no canonical. It is a legacy form endpoint.
- No redirect exists between them.

**Recommendation (not applied, needs owner decision):** keep `/audit` noindexed and add `<link rel="canonical" href="/free-growth-audit">`, or 308 `/audit` → `/free-growth-audit` once it is confirmed that no live ad or QR code depends on `/audit`'s exact form. The `/contact-us` redirect no longer points into `/audit`.

## Blog consolidation (proposed, NOT applied)
The live sitemap has about 30 near-duplicate posts competing for the same queries. Proposed survivors are the most general slug in each cluster. **The owner must confirm each survivor against Search Console clicks before any 308 ships.** Redirecting the wrong survivor loses rankings.

| Cluster | Proposed survivor | Redirect to survivor |
|---|---|---|
| Free AI tools stack (6) | `/blog/free-ai-tools-replace-marketing-stack-india` | `free-ai-tools-replace-20000-marketing-stack`, `-india`, `-20000-month-…`, `-20000-rupee-…`, `-20000-rupees-…` |
| Meta CPL rising (7) | `/blog/why-meta-ads-cpl-is-rising-and-how-to-fix-it` | `meta-ads-cpl-rising-every-week-how-to-fix`, `…-fix-it`, `meta-ads-cpl-rising-how-to-fix-it`, `why-meta-ads-cpl-rising-and-how-to-fix-it`, `why-meta-ads-cpl-rising-every-week-how-to-fix`, `why-meta-ads-cpl-rising-how-to-fix-it` |
| Meta lead quality (11) | `/blog/meta-ad-leads-not-converting-fix-lead-quality` | `meta-ad-lead-quality-problem-fix`, `-india`, `meta-ad-lead-quality-problem-india`, `meta-ad-leads-dont-convert-fix-lead-quality`, `meta-ad-leads-dont-convert-lead-quality-fix`, `meta-ad-leads-not-converting-lead-quality-fix`, `meta-ad-leads-quality-problem-fix`, `meta-ads-lead-quality-problem-fix`, `-india`, `meta-ads-lead-quality-problem-india` |
| Real estate Meta ads (3) | `/blog/meta-ads-real-estate-india-quality-leads` | `…-quality-lead-generation`, `…-quality-leads-system` |
| Reels ads (3) | `/blog/instagram-reels-ads-indian-businesses-hooks-formats` | `…-conversions`, `…-converts` |
| AI changing Meta ads (2) | `/blog/ai-changing-meta-ads-2026-indian-marketers` | `…-guide` |

When approved:
1. Add the 308s to `next.config.mjs`.
2. Remove the redirected posts from the sitemap source.
3. Merge any unique paragraphs into the survivor.
4. Resubmit the sitemap in Search Console.

## AEO / GEO
- Every new page has a unique title, meta description, self canonical, one H1 and Open Graph data via `metadata`.
- JSON-LD:
  - WebSite on home
  - Service plus BreadcrumbList on service pages and agency partners
  - ContactPage
  - AboutPage plus Person (founder)
  - FAQ content is rendered as visible `<details>`; no FAQPage schema is used, to avoid rich-result policy issues on commercial pages
  - Organization `areaServed` extended to the markets served remotely, with no offices claimed
- Question-led FAQ blocks on every service page give answer engines quotable, factual answers.
- No location pages were created. International reach is expressed through the form (15 countries, USD/INR), copy ("India-based, working with businesses worldwide") and schema. This follows the brief's "no thin location pages / no fake offices".
