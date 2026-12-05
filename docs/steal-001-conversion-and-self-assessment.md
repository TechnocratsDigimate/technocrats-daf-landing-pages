# STEAL-001 focused conversion update — 5 December 2026

The approved page structure, TDX palette, pricing and private audit engine are preserved. The headline is now “Does ChatGPT Recommend Your Business?” All snapshot conversion links use “Get My Free AI Visibility Snapshot”. Primary buttons use Deep Ink with white text (approximately 19.4:1 contrast); Signal Red remains the brand accent.

## Progressive capture

The hero URL step validates and normalizes the website locally, prefills the existing contact form and focuses Name. It does not submit a lead or fire a Lead event. The snapshot requires only website, name, business email and contact consent. Qualification happens by email; missing business type is recorded as empty, not inferred. Existing older submissions remain compatible.

Business type, preferred meeting time, timezone and optional phone belong to the strategy-call journey. Consultation windows are generated from Mon–Sat 19:00–23:00 Asia/Kolkata, converted separately for each upcoming date into the visitor’s timezone. Changing the timezone refreshes the windows; invalid zones show a fallback and cannot be submitted. These are consultation windows, not a live calendar availability feed. Google Meet appointments are manually confirmed.

Existing consent-controlled UTM attribution, request references, accepted-response validation, same-process duplicate suppression, retry/error handling and configured Meta Lead wiring remain. No paid tool, tracking ID, ad campaign or additional receiver is introduced.

## Genuine self-assessment

The owner explicitly authorized public assessment of https://technocratsdigimate.com/. Six fresh, completed answers were collected on 5 December 2026: three identical, unbranded US buyer-intent prompts on each of ChatGPT and Perplexity. Each prompt used a fresh conversation. ChatGPT used the existing account, temporary chats with personalization off, and the Medium UI setting. Perplexity used signed-out Search. No API purchase, subscription change or private engine run occurred.

Observed result: 0/6 answers mentioned Technocrats Digimate or TDX; 0/6 linked to its domain. Provider comparison counts appearances in the requested five-provider shortlists, not market share or provider quality. There were 27 distinct shortlisted names. First Page Sage, Omniscient Digital and Seer Interactive each appeared in 2/6 shortlists. All other shortlisted names appeared once.

Public evidence: `public/assets/ai-visibility/tdx-self-assessment-2026-12-05.json`. It includes exact prompts, captured UTC timestamps, verbatim excerpts, observed citation URLs, provider shortlists, capture hashes and limitations. Full browser response captures are retained in the task’s local evidence deliverable; no private session URLs, account details or credentials are published. Citation tracking parameters were removed without changing the source destination.

Generate the standalone report with `node scripts/build-ai-self-assessment.mjs`. It also refreshes the existing landing page’s sample-report section. The hero/product demonstration remains explicitly illustrative; the real report is clearly labelled TDX self-assessment, not a customer success story.

Limitations: six responses, one run per prompt/platform; no statistical representativeness, ranking or causality claim. US buyer context was requested; US geolocation and exact model versions were not verified. Gemini and Google AI Search were not measured. Perplexity required sign-in after the third answer, so two additional planned queries were not run and are excluded. Model descriptions and cited provider claims are not independently verified endorsements. Future responses can differ.

Recommendations are based on these answers and a fresh public homepage review: clarify the US offer/internal path (homepage currently explicitly targets Indian businesses), publish inspectable measurement evidence, and develop accurate service information with corroborating relevant third-party references. They do not claim to explain or cure the observed absence.

## Verification

- Twenty focused automated tests passed, including the minimal snapshot, legacy payload compatibility, duplicate handling, consent/Meta gating, no submission at the hero step, and date conversion across US daylight-saving changes and the international date line.
- Existing 20 policy tests, lint, type checks, SEO checks and production build passed. The initial restricted Windows build could not create an output directory; the same build succeeded with the required local access.
- Both pages and expanded report evidence were inspected on desktop/mobile without horizontal overflow. The landing assets total about 85 KB raw / 24 KB gzip before optional vendors. This is not a Lighthouse or field performance score.
- Citation URL check: 25 of 33 unique URLs accepted HTTP HEAD; eight returned 403 to the automated checker, so their current accessibility is unconfirmed. No 404 was returned. These are recorded AI citations, not independently verified source claims.
- Local browser: hero URL and primary CTA visible above the fold at 390 × 844. Website paths/queries were discarded before contact capture. Snapshot success reference `667c03e0-abe1-4e75-bde7-a6f902be01fe`; strategy success `f6a7617c-8c2c-4705-a2ae-fc56e53f4165`. These reached the local mock receiver, not the live lead destination.
- The existing notification mailbox was searched in Inbox and Junk; earlier labelled live test notifications were absent. Production receiver email configuration/execution logs are not available through the connected tools. This does not prove the receiver sent mail.
- Meta Events Manager receipt remains a separate live access check. Client tests and pixel script loading alone do not prove Meta received Lead.

## Live release evidence

PR #16 merged as `74820c1d1fd105c6a6480b774a17a0742d1da45a`. The public landing page, report, evidence JSON and four static assets returned HTTP 200 and matched the tested local contents. The public config and privacy policy also returned 200.

Live browser snapshot `7293da82-6486-42f5-8612-75a4420b044f` and strategy `84017f05-513c-4780-9255-af0aae4e6f63` reached Sheet1 rows 19–20 with the expected enquiry types, consent and `qa / acceptance / steal001_final` attribution. The snapshot stored no business type, phone, timezone or meeting preference. Replaying its exact request returned HTTP 200 with `duplicate:true`.

The deployed page was checked at widths 320, 390, 768 and 1440 without document overflow; form controls had labels and internal anchor destinations existed. The 390 × 844 hero displayed its URL field and primary CTA above the fold. Browser error/warning logs were empty. Strategy times converted to 08:30–12:30 EST for America/New_York. The report rendered at desktop/mobile sizes with six expandable evidence records.

Existing Meta pixel 357870675925394, GTM and GA4 scripts loaded after optional tracking consent. After the owner completed Facebook verification, Events Manager confirmed one processed Lead per form at 21:17:39 and 21:18:06 IST on 5 December. Double-clicks, page refresh and same-ID API retries produced no additional Lead in the controlled session. Diagnostics showed no current errors. See `steal-001-meta-verification.md` for exact event IDs, receipt evidence and limits. Existing automatic website matching was On; this configuration was observed, not changed.

The missing receiver notification behavior was subsequently fixed, authorized and deployed using the same Apps Script receiver. Both automatic emails were received in the configured business Inbox and matched sheet rows 23–24. See `integrations/apps-script/README.md` for source preservation, exact references and operating limits. The public-writer folder permission was removed with explicit owner approval and delivery was retested afterwards.

Process-local lead duplicate protection still does not guarantee deduplication across restarts, multiple instances or uncertain upstream responses. The new mail helper prevents same-day duplicate notification IDs, but does not make sheet append operations idempotent. No paid service or ad was used.
