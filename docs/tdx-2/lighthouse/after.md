# Lighthouse — after (TDX 2.0 redesign)

**Lab data, not field data.** Lighthouse 12, headless Chromium, run against a local production build (`next build && next start`) of branch `claude/tdx-website-redesign-y0xdbx` on 2026-12-11. Default simulated throttling (mobile: Moto G Power, slow 4G, 4× CPU; desktop preset). The baseline (`baseline.md`) was measured the same way on `main` @ 86cf84c, so the two are comparable. Real-user (CrUX / field) data does not exist for the new pages until they ship.

Columns: Performance | Accessibility | Best practices | SEO | LCP | CLS | TBT

| Page-mode | Perf | A11y | BP | SEO | LCP | CLS | TBT |
|---|---|---|---|---|---|---|---|
| about-desktop | 100 | 100 | 100 | 100 | 0.5 s | 0.001 | 0 ms |
| about-mobile | 97 | 100 | 100 | 100 | 2.6 s | 0.001 | 80 ms |
| agency_partners-desktop | 100 | 100 | 100 | 100 | 0.6 s | 0.007 | 20 ms |
| agency_partners-mobile | 95 | 100 | 100 | 100 | 2.4 s | 0 | 180 ms |
| contact-desktop | 100 | 100 | 100 | 100 | 0.6 s | 0 | 20 ms |
| contact-mobile | 98 | 100 | 100 | 100 | 1.9 s | 0 | 160 ms |
| home-desktop | 100 | 100 | 100 | 100 | 0.6 s | 0 | 10 ms |
| home-mobile | 93 | 100 | 100 | 100 | 2.7 s | 0 | 200 ms |
| products-desktop | 100 | 100 | 100 | 100 | 0.5 s | 0.001 | 0 ms |
| products-mobile | 96 | 100 | 100 | 100 | 2.5 s | 0 | 150 ms |
| services_ai_agents-desktop | 100 | 100 | 100 | 100 | 0.6 s | 0.001 | 10 ms |
| services_ai_agents-mobile | 97 | 100 | 100 | 100 | 2.1 s | 0 | 170 ms |
| services_ai_video_production-desktop | 100 | 100 | 100 | 100 | 0.6 s | 0 | 10 ms |
| services_ai_video_production-mobile | 94 | 100 | 100 | 100 | 2.5 s | 0 | 180 ms |
| services_business_automation-desktop | 100 | 100 | 100 | 100 | 0.6 s | 0.001 | 10 ms |
| services_business_automation-mobile | 94 | 100 | 100 | 100 | 2.5 s | 0 | 180 ms |
| services_conversion_funnels-desktop | 100 | 100 | 100 | 100 | 0.6 s | 0 | 0 ms |
| services_conversion_funnels-mobile | 94 | 100 | 100 | 100 | 2.6 s | 0 | 160 ms |
| services_creative_studio-desktop | 100 | 100 | 100 | 100 | 0.6 s | 0 | 20 ms |
| services_creative_studio-mobile | 93 | 100 | 100 | 100 | 2.7 s | 0 | 220 ms |
| services_performance_marketing_lead_generation-desktop | 100 | 100 | 100 | 100 | 0.6 s | 0 | 0 ms |
| services_performance_marketing_lead_generation-mobile | 95 | 100 | 100 | 100 | 2.5 s | 0 | 170 ms |
| services_social_media_marketing-desktop | 100 | 100 | 100 | 100 | 0.6 s | 0 | 10 ms |
| services_social_media_marketing-mobile | 94 | 100 | 100 | 100 | 2.6 s | 0 | 190 ms |
| work-desktop | 100 | 100 | 100 | 100 | 0.7 s | 0 | 10 ms |
| work-mobile | 95 | 100 | 100 | 100 | 2.8 s | 0 | 110 ms |

## Legacy and protected pages (regression check, same build)

| Page | Mobile perf | A11y | LCP | Baseline mobile perf / LCP |
|---|---|---|---|---|
| /free-growth-audit | 98 | 96 | 2.3 s | 98 / 2.3 s |
| /ai-visibility | 96 | 96 | 2.1 s | 97 / 2.2 s |
| /real-estate-growth-audit (protected) | 97 | 96 | 2.2 s | not measured |
| /blog/white-label-aeo-geo-services-agencies | 100 | 100 | 1.2 s | not measured |

## Gate status (lab)

| Gate | Target | Result |
|---|---|---|
| Mobile performance | ≥ 90 | **Pass**: 93–98 on all 13 new pages |
| Desktop performance | ≥ 95 | **Pass**: 100 on all 13 |
| Accessibility | ≥ 95 | **Pass**: 100 on all 13 (legacy pages unchanged at 96) |
| SEO | ≥ 95 | **Pass**: 100 on all 13 |
| CLS | ≤ 0.1 | **Pass**: max 0.007 |
| LCP (mobile, lab) | ≤ 2.5 s | **Not consistently met.** 1.9–2.8 s; run-to-run variance about ±0.3 s. Home 2.7 s in 4 of 4 runs with the final config; /work 2.8–3.6 s. Desktop 0.5–0.7 s. |
| INP | ≤ 200 ms | **Not measurable in lab.** It is a field metric. TBT (lab proxy) is 0–220 ms. |

### What was done for LCP
- Fonts subset to Latin plus site punctuation, with the variable weight axis limited: 128 KB → 58 KB. Mono is now a 5 KB static instance.
- Only Inter Tight is preloaded. Removing that preload as well caused font-swap CLS of 0.13–0.14, so it was kept.
- Decorative motion (hero particles, orbits, marquee, flows) starts after `load` + idle, so first paint is static.
- Replaced 2 large CSS `blur()` glows and 2 full-section `mask-image`s with radial gradients.
- /work: the first image is eager with `fetchpriority=high` and quality 60.

### Remaining LCP gap
LCP is the hero subline in every case except /work, and observed LCP is 130–260 ms on the local build. The simulated figure is dominated by hydration work charged before LCP. Further options, not done:
- server-render the remaining client islands (header mega-menu)
- split the homepage tools into lazy chunks
- drop the hero subline into the H1 block

Each needs design sign-off. Verify field LCP in Search Console / CrUX 28 days after launch.
