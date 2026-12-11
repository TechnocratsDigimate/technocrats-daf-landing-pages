# Before / after

Screenshots: `screenshots/before/` (live site, 11 Dec 2026) vs `screenshots/after/` (local production build of this branch).

| Measure | Before (main @ 86cf84c) | After (this branch) |
|---|---|---|
| Homepage editorial copy (`<main>` words, excluding interactive tool UI) | 706 (Codex measured 683) | **396 (−44%)**. Total visible text including calculator, demo and finder UI: 687 |
| Desktop hero headline | 7 lines | **3 lines** at every width from 320 to 1920 px (measured) |
| Primary CTA position | Below first screen (Codex) | Above the fold at every width: bottom edge at 446 px (390×844), 696 px (1440×900), 717 px (1920×900) |
| Cookie banner | Full-width bar overlapping supporting copy | Compact card: right-anchored on ≥768 px, over the decorative visual, not the CTAs; compact on mobile |
| Enquiry form | India-centric, INR budgets, 10-digit phone | 15 countries plus Other, USD or INR by country, international phone with country code, 4 journeys |
| Agency partner funnel | Only a static HTML page for white-label AEO | Dedicated `/agency-partners` funnel with its own lead journey |
| Commercial pages | 2 service pages | 7 service pages plus agency, work, products, about, contact |
| Security headers | CSP upgrade-insecure-requests only | + HSTS, nosniff, Referrer-Policy, X-Frame-Options, Permissions-Policy |
| `/contact-us` | 308 → noindexed `/audit` | 308 → indexable `/contact` |
| Sitemap | 68 URLs | 78 URLs (none removed) |
| Lighthouse home, mobile (lab) | Perf 96, A11y 96, SEO 100, LCP 2.2 s | Perf 93, A11y 100, SEO 100, LCP 2.7 s |
| Lighthouse home, desktop (lab) | Perf 100, A11y 96 | Perf 100, A11y 100 |
| Fabricated claims | None found on audited pages | None: no testimonials, client logos, results or offices; demos labelled |

Mobile performance and LCP on the homepage are slightly worse than baseline. The richer page (interactive tools, signature visual, three type families) costs about 0.5 s of simulated LCP after optimisation. See `lighthouse/after.md`.
