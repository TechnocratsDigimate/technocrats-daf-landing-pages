# STEAL-001 organic acquisition sprint — 5 December 2026

## Release scope

The approved landing design, pricing, private operator and audit engine are preserved. No new paid service, ad, backlink, application or subscription was used.

- Added `/ai-visibility` and three owner-reviewed articles through the existing Next.js blog infrastructure. Owner explicitly approved the complete drafts in the session on 5 December 2026. AI assistance is disclosed; automated review is not described as human review.
- Added the commercial page, self-assessment and hub to the sitemap; article modification dates use actual recorded dates. Removed build-time `lastmod` inflation on root/index pages where a reliable content update date was unavailable.
- Added links from the shared footer and landing footer. New hub/article CTAs point to the same free snapshot form. Existing funnels keep their header CTA.
- Added accurate Organization and Service data to the standalone landing page. Removed the unsupported LocalBusiness subtype and unverified Chandigarh/Punjab address from global organization data. No Canadian mailing address is represented as an office.
- Existing robots rules still allow public pages and disallow `/api/` and `/thank-you/`. No training-bot policy or private access control was relaxed. No speculative AI schema or `llms.txt` added.
- Retired the generic Indexing API bulk-ping script. Google's API is limited to eligible job/livestream pages, not these service/article URLs. The manual workflow now prints sitemap guidance without credentials or network writes.
- Corrected the main site's GTM startup and consent-mode commands. Added one `generate_lead` command per non-duplicate consented acceptance to the verified existing `G-BJE9N4D6Q2` destination. Existing GTM has only the base Google tag and consent-triggered Meta PageView; it has no GA4 lead mapping. Do not add another GTM lead tag for the same accepted events without removing this direct command.
- Consented recognised search/AI referrers are reduced to hostnames and retained through the article-to-form session. No referrer paths, queries, form values or lead identifiers enter the new GA4 command. Unknown or missing referrers remain unattributed; this is not exhaustive AI attribution.
- Owner approved Search Console URL-prefix verification and sitemap submission. The existing consent-gated GTM snippet failed Google's verification. A static Google ownership meta tag was prepared for the same approved account, preserving tracking consent.

## Evidence baseline

Original file `public/assets/ai-visibility/tdx-self-assessment-2026-12-05.json` is unchanged: 0/6 mentions and 0/6 citations, three prompts on each of ChatGPT and Perplexity.

Expanded record `public/assets/ai-visibility/tdx-expanded-panel-2026-12-05.json`: 20 distinct unbranded US buyer-intent prompts, 23 completed answers (15 ChatGPT, 8 Perplexity), 0/23 TDX mentions. No TDX domain appears among captured links in 22 answers; citation capture for Perplexity Q06 is unavailable/null. The report labels the result **0/22 captured citation observations**, not 0/23. Full responses, exact prompts, timestamps, citation URLs and text hashes are preserved. Models and US geolocation are unverified; platform coverage differs by prompt. Perplexity was signed in on its existing free plan using incognito, unlike the original signed-out baseline. This is an expanded pre-publication baseline, not a causal improvement claim.

Selected comparator mentions in these same answers: WebFX, Mavlers and RankNexus 3/23 each; SEOprofy, Seer Interactive, E2M, NoGood and Go Fish Digital 2/23 each. Count each selected provider once per response, including caveats. These are observations of AI output, not independently verified recommendations, market share or an exhaustive leaderboard.

## Weekly commercial measurement procedure

Owner: Gautam Punj. Review each Monday in IST, using the previous complete Monday–Sunday period and the same property reporting timezone. This document does not create a scheduled automation.

1. **Availability and discovery:** run `python scripts/verify-organic.py --output <dated-local-output.json>` against production. Check sitemap receipt and inspect the commercial URL plus the three articles in the verified HTTPS URL-prefix Search Console property. Record last crawl, Google-selected canonical and actual index status. Do not equate HTTP 200 or sitemap success with indexing.
2. **Search demand:** export Search Console performance for Web search, country United States, page filter containing the hub, articles or commercial URL. Record impressions, clicks, CTR and average position, alongside all-country totals. Keep date range and filters with each export. Newly verified or processing data is unavailable, not zero. Do not infer all-platform AI visibility from Google performance reports.
3. **Traffic:** in GA4 property `355564409` / stream `4661059481`, verified measurement ID `G-BJE9N4D6Q2`, use Traffic acquisition with landing page and session source/medium. Record Organic Search and observed AI referrals (`chatgpt.com`, `chat.openai.com`, `perplexity.ai`, `gemini.google.com`, `copilot.microsoft.com`, `claude.ai`) separately. Filter US where available. Referrers can be missing; do not classify every direct session as AI. Compare week-over-week only after actual collection is verified.
4. **Requests and qualification:** inspect the existing private DAF lead sheet. Deduplicate request IDs. Separate `snapshot` and `strategy_call`; exclude internal QA, `example.com`, spam and obvious duplicates. Mark a snapshot qualified only after confirming a real US agency/business, relevant need, authorised contact and fit by email. A form submission is not automatically qualified. Use existing operator records; do not expose the lead sheet publicly.
5. **Revenue:** reconcile accepted paid scopes to actual payment receipts in the existing billing/payment records. Record transaction date, original currency, amount received and refunds; keep USD project totals separate from INR rather than guessing an exchange rate. Quotes, invoices and booked calls are not collected revenue. The US payment route still requires a real verified settlement path before claiming revenue readiness. Report unavailable if receipt access is missing.
6. **AI panel:** repeat exactly the recorded prompt/platform pairs in fresh sessions. Preserve mode, sign-in status, location evidence and collection dates. Record failed/missing answers separately. Save a new immutable dated file; never overwrite either baseline. Compare matched pairs per platform first. Flag model/access changes. Keep prompts stable for at least the first four weekly comparisons; new buyer questions form a separate cohort.
7. **Decision:** prioritise pages producing qualified enquiries. If impressions exist but clicks are weak, inspect title/snippet relevance. If visits exist but requests are weak, review intent and the form journey. If requests are unqualified, adjust the service explanation or buyer targeting. If diagnostics do not convert to paid scope, review the finding, fit and payment path before producing more articles.

## Validation and limitations

Before release: lint, TypeScript, 20 policy tests, SEO checks and production build passed. 30 API/client/notification tests passed (mocked transports, not integration proof), including four new consent, GA4 command and organic attribution cases. Security smoke passed after allowing its local loopback test; it does not test cloud credentials. Real desktop/mobile rendering checked; a missing inherited blog image was found and replaced for these three articles with an original local diagram. No horizontal overflow observed at the tested mobile width.

PR #19 merged as `c0098b12100c942b811b62b96900e9d477675ee2`; both PR and main quality gates passed. Live verification on 5 December 2026 passed seven HTTP pages and 21 internal links/images, including canonical, sitemap and crawler user-agent checks. The public ownership meta tag was present.

Search Console ownership was verified using the HTML tag for the explicitly approved `punj.sunny@gmail.com` account and HTTPS URL-prefix property. Sitemap submission succeeded on 5 December. The previous read date remained 1 December with 60 discovered pages, so this is submission receipt, not proof of processing the new URLs. The commercial URL was reported unknown to Google/not indexed. Its indexing request succeeded and entered the priority crawl queue. Overview metrics are processing; do not report them as zero. Domain-wide DNS verification remains separate and unnecessary for this HTTPS property.

GA4 realtime showed a real landing page view before this release's acceptance test. The first post-release browser snapshot reached sheet row 28 and notification Inbox UID 618 (reference `81e88a52-a33c-40dd-8039-e5507d539d69`, 22:24:32 IST). Attribution was blank because the returning browser retained the old script under the unchanged URL. Public HTTP headers confirmed a seven-day JS cache lifetime. A focused follow-up increments the script URL version before repeating GA4/attribution acceptance. This first receipt is delivery proof only, not attribution proof. All QA contacts are excluded from qualified-customer totals.

## Primary technical references

- https://developers.google.com/search/docs/fundamentals/ai-optimization-guide
- https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap
- https://developers.google.com/search/apis/indexing-api/v3/using-api
- https://developers.google.com/search/docs/appearance/structured-data/sd-policies
- https://developers.openai.com/api/docs/bots
- https://docs.perplexity.ai/docs/resources/perplexity-crawlers
- https://schema.org/Service
