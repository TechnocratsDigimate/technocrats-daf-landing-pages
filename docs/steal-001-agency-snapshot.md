# STEAL-001 landing page release

Updated 5 December 2026 (IST). Local evidence and live integration evidence are distinct.

## Implementation

The existing /ai-visibility-pilot.html retains its standalone architecture, /api/leads endpoint and server-only LEAD_WEBHOOK_URL. The approved light purple/coral SaaS design includes floating intelligence cards, responsive navigation, keyboard-operable sample tabs, platform availability states, methodology, business and white-label agency use cases, FAQ, terms and privacy links.

All product figures and response excerpts are labelled illustrative. No fictional customers, testimonials or growth claims. Axiforma is used only when installed locally; the fallback is Avenir Next / Segoe UI / system sans. No font purchase or external font download.

Pricing: free snapshot, $149 diagnostic, $497 implementation sprint and custom managed services, in USD. Paid scope is agreed before payment. No payment is collected here.

Calendly is not a dependency. No further event creation or upgrade is attempted. The strategy CTA opens the integrated form. Appointments are manually confirmed by email with a Google Meet link, subject to calendar availability; the form never creates a booking. Preferred operator hours are Monday–Saturday, 7–11 PM IST.

## Both conversion journeys

| Journey | formType | enquiryType | consentStatus |
| --- | --- | --- | --- |
| Free snapshot | ai_visibility_snapshot | free_snapshot | snapshot_request_consent_v1 |
| Free strategy call | ai_visibility_demo | strategy_call | demo_request_consent_v1 |

Both collect name, business email, public website, business type, preferred meeting time and timezone. Snapshot phone is optional. Snapshot visitors can enter “email only”; a call is not required. Visitors can edit the browser-detected IANA timezone. It is validated on client and server, retained without guessing date conversions, and used for manual scheduling.

The receiver receives enquiry type, time and timezone as top-level fields and in answers / allQuestionnaireAnswers. Existing flattened lead columns remain. Legacy snapshot role/market submissions remain compatible.

Validation includes required contact consent, allowed business type, valid email/public website, timezone, bounded lengths, optional phone validation, honeypot, origin check and process-local rate limiting. Website paths, queries and credentials are not forwarded; the website is not fetched.

The browser retains a UUID across unchanged retries and prevents simultaneous submissions. The server rejects in-flight duplicates and mismatched reuse, and returns duplicate acknowledgement for accepted references for ten minutes. This bounded cache is process-local: the receiver must deduplicate requestId durably across restarts/instances and uncertain network responses.

Only a successful HTTP response with JSON {"ok":true} or the verified legacy {"success":true} is accepted. Missing configuration, HTML login pages, rejection, timeout and network errors never show success. Details remain after failure. The success reference is an acceptance correlation ID, not proof of downstream email delivery.

The handler calls only the configured webhook. It does not invoke legacy direct Meta/HubSpot calls. No webhook, inbox destination or operator credential is returned to the browser. Protected funnels, shared tracking components and audit-engine/operator code are unchanged.

## Tracking

Optional tracking is denied by default and separate from request consent. The page shares td_tracking_consent. No optional script or behavioral event fires without acceptance. Withdrawing acceptance reloads to unload vendor scripts.

/api/ai-visibility/config returns only validated public NEXT_PUBLIC_GTM_ID and NEXT_PUBLIC_META_PIXEL_ID; unset values return null. No fallback or invented production ID is added. The existing container receives consent_granted and its existing pixel_id contract.

Events: ai_visibility_page_view; ai_visibility_cta_click; ai_visibility_form_start / ai_visibility_demo_form_start; ai_visibility_request_accepted / ai_visibility_demo_request_accepted; ai_visibility_form_error / ai_visibility_demo_form_error.

After a consented, non-duplicate acknowledgement, an already loaded configured Meta pixel receives trackSingle, its public pixel ID, and standard Lead with a fixed enquiry description. No name, email, website, phone, meeting time, timezone, request reference or raw query is sent to these events. The page does not install a second pixel loader. If GTM has not loaded the pixel, there is no direct Lead call; live verification is required.

GTM must map accepted events to existing GA4 / Google Ads destinations where configured. Inspect for duplicate automatic form tracking before container changes. Do not also fire a GTM Meta Lead tag for these events if the direct configured pixel path is active. No container change or paid ad was made.

## Local verification

- Repository lint, type checking, 20 policy tests and SEO checks passed.
- Production build with inherited Hostinger Webpack fix is checked before release.
- Seventeen focused tests pass: twelve real server-handler tests with injected transport and five real-client-script tests with minimal DOM / mocked vendor function. This is not a live Meta test.
- Existing gRPC / Firebase local compatibility smoke passed.
- Production dependency audit returned zero known vulnerabilities.
- Browser tested at 320, 390, 768 and 1440 CSS pixels; no horizontal document overflow.
- All internal anchors resolve; inputs have labels; consent is required; visible focus and reduced-motion styles exist. Sample tabs support arrows/Home/End; unavailable data is not shown as zero. Mobile menu, source disclosure and FAQ work.
- Browser success through built Next.js API to a LOCAL MOCK receiver:
  - Snapshot: 8f33c1ba-bf5d-4ecf-bf66-04dfc00b44e3, free_snapshot, America/New_York, email only.
  - Strategy: 3963d0fc-3617-4eed-bd5c-8da17e816efb, strategy_call, America/Los_Angeles, Tuesday 10 AM.
- Both references and enquiry/timezone fields matched receiver records. No real appointment or email was created by local tests.
- Page HTML, CSS and JS total approximately 80 KB uncompressed / 23 KB gzip. No external imagery, font download, new library or framework runtime on this standalone page before optional tracking. This is an asset-budget check, not a Lighthouse/Core Web Vitals score.

Reproduce with npm run quality, node scripts/security-smoke.mjs, and node --test scripts/test-ai-visibility.mjs scripts/test-ai-visibility-client.mjs.

## Release and live verification

Inherited PR #10 fixes the Hostinger GLIBC/SWC/Turbopack issue using Webpack. Preserve that change and PR #8 security remediation. Existing integration deploys main; no hosting service, DNS or payment setting is changed.

Before declaring launch verified:

1. Pass the latest PR gate and merge the exact tested head.
2. Verify public HTML and three assets return 200 and match release content. Merge or old-page HTTP 200 is insufficient.
3. Submit labelled internal tests through both live forms. Match references in actual lead destination and inbox; verify enquiry/timezone fields and retry deduplication. Exclude tests from commercial reporting.
4. Check public tracking configuration, consent and actual Meta Lead delivery. Mock vendor queue calls do not prove Events Manager receipt.
5. Keep private operator access separate. This page adds no operator login, engine access or credential disclosure. Existing private operator authentication is outside this repository and has not been independently audited.

Rollback: revert focused landing-page/API/config changes through normal checks. Retain hosting/security fixes, protected funnels and existing receiver records.

## Live release evidence, 5 December 2026

PR #9 merged as 333820d7dd9b3a5857d490579a0bb9ac8f68f429. The public page, all three assets, configuration endpoint and privacy policy return HTTP 200. Release file hashes match after normalizing Git line endings. Existing public GTM and Meta IDs are configured. Browser inspection confirms no optional vendor scripts after rejection; consent loads the existing GTM container, GA4 and Facebook pixel script.

Live browser tests reached Technocrats DAF Leads, Sheet1 rows 13 and 14, with distinct enquiryType, preferredTime, timezone and consent values. Snapshot request b5c18c0e-4718-4376-a67c-09e3fadfba55 and strategy request 41e8b6dd-3fb5-435f-80e7-d5163ec39d0c were stored. Initial UI returned an error because the existing receiver acknowledges with success:true rather than ok:true. A direct diagnostic using the existing local receiver configuration confirmed HTTP 200 application/json with success:true; no endpoint or credential was exposed. The focused follow-up supports that exact legacy format and rejects contradictory/false acknowledgements. Verify live success after that deployment.

These are labelled internal tests, not acquired customers. No appointments were created. Notification inbox receipt and Meta Events Manager receipt are not yet verified. Durable duplicate prevention across application restarts remains the receiver's responsibility; the new process-local acknowledgement cache does not provide that guarantee.
## Final live acceptance evidence

After PR #11 (31f7af68748f91f1eb6fd3454022aaf1def2a1eb), both live browser forms show confirmed success. Sheet1 row 17 contains snapshot 06da8192-4d0a-421e-947d-c08e8bd22ed6; row 18 contains strategy 6aae786c-95b4-4597-8c7e-f23a2e2791cc. Names are prefixed STEAL ACCEPTANCE, with synthetic example.com email addresses and explicit do-not-contact/do-not-book instructions. Enquiry types, meeting preferences, timezones and consent matched. The snapshot retry returned HTTP 200, duplicate:true; a fresh sheet search still found exactly one matching row. This proves same-process accepted-request deduplication, not durability across restarts.

Both success states were captured on the live page (snapshot desktop, strategy mobile). The browser logged no errors/warnings. The configured Facebook pixel script and its matching pixel configuration loaded after consent, alongside the existing GA4 configuration. The public GTM container was inspected: its Meta tag initializes the existing pixel and sends PageView; no extra Meta Lead tag was observed in that container. Standard Lead wiring is covered by the client tests and is invoked after non-duplicate acceptance. The browser tooling cannot inspect vendor network receipts, and Meta Events Manager is not connected: end-to-end Meta Lead receipt remains unverified. No success events are inferred from script loading alone. Google Ads/GA4 conversion mapping also requires container/destination access; no fabricated ID was added.

A final narrow-screen inspection found expanded sample cards overlapping text. A CSS-only repair makes the cards flow vertically at widths <=700px, retaining offset cards, palette and the unchanged desktop composition. Expanded-state checks at 320/390px show gaps between every card and no horizontal overflow.

Read-only SSH recheck on 5 December confirmed the existing private operator is running, health status ok, bound only to loopback, non-root user, read-only filesystem and no-new-privileges. No operator deployment or setting was changed. A separate off-host backup destination remains outside this page-release scope.

Remaining limits: persistent receiver deduplication across instances/restarts; notification inbox receipt (source-sheet delivery is verified); Meta Events Manager receipt and Google destination conversion mappings; no field Core Web Vitals or full assistive-technology audit. Earlier internal diagnostic rows remain clearly labelled and should be excluded from commercial reporting. No test appointment was created, and additional development/ad expenditure was zero.
