# STEAL-001 agency snapshot page

Status checked 5 December 2026 (IST). Implemented and locally tested; not deployed or commercially validated.

## Change

The existing public /ai-visibility-pilot.html now leads with a free AI visibility snapshot for US agency owners. It uses the existing TDX brand artwork in monochrome, Deep Ink #040E18, Signal Red #F02D2B, white and Mist Grey. The paid $497 USD pilot remains an optional next step.

The page includes an explicitly illustrative report preview, five-prompt / up-to-two-platform sample scope, evidence and coverage methodology, agency ownership and white-label terms, five required qualification fields, required contact consent, optional tracking consent, email fallback and FAQs. No testimonials, client logos, measured results or revenue promises were added. The free offer's delivery timing and capacity are confirmed by email, not guaranteed on-page.

The existing standalone public-page architecture is retained. No framework, package, service subscription or ad spend was added. The existing lead endpoint and server-only webhook configuration are reused. Protected real-estate and study-abroad pages and shared tracking/components are unchanged.

## Lead routing

POST /api/leads dispatches only the snapshot niche, form type or page to lib/ai-visibility-lead.ts. Other funnels retain their existing handler.

The isolated flow:

- Requires valid name, email, public website, market, allowed role, UUID request reference and explicit snapshot_request_consent_v1.
- Keeps the existing flattened fields and answers / allQuestionnaireAnswers webhook shape.
- Strips website paths, credentials, query strings and fragments; does not fetch the submitted website.
- Includes a honeypot, origin checks compatible with the named production proxy and best-effort process-local rate limiting.
- Calls only LEAD_WEBHOOK_URL; does not make the legacy direct HubSpot/Meta calls for snapshot requests.
- Uses a 10-second upstream timeout. A 2xx response must also contain JSON { "ok": true } before success.
- Returns a request reference, honors upstream duplicate: true, and never counts duplicate/rejected/failed acknowledgements as conversions.
- Keeps the reference on an unchanged browser retry. Edits create a new reference.

Required existing server configuration: LEAD_WEBHOOK_URL; NOTIFICATION_EMAIL and LEAD_GOOGLE_SHEET_URL are forwarded when configured. Their values are never returned to the browser or logged by the new handler.

**Acceptance is not downstream delivery:** the reference is an acknowledgement correlation ID, not proof of inbox receipt. The live receiver must support the email-only request, ai_visibility niche, explicit acknowledgement and request-ID deduplication. No verified claim is made about its current behavior. Dedupe persistence belongs to that receiver; the page does not introduce a database. Rate limiting is bounded and process-local, not a durable/global abuse control.

## Tracking

Uses the existing td_tracking_consent preference and GTM infrastructure, without changing lib/tracking.ts. This static page does not inherit the React layout's loaders.

Before acceptance / after rejection: no optional vendor script, no behavioral event, no persistent UTM storage and no Meta server-side event from this flow. Submitted contact details are sent only when the visitor submits the consented request.

After acceptance, /api/ai-visibility/config exposes only a valid public NEXT_PUBLIC_GTM_ID. The configured container loads once. A missing ID leaves local events available but does not load a container. Unlike legacy components, this page does not silently use a fallback ID.

| Event | Meaning |
| --- | --- |
| ai_visibility_page_view | Page viewed with optional consent |
| ai_visibility_cta_click | CTA clicked; fixed cta_location only |
| ai_visibility_form_start | First form input; no values |
| ai_visibility_request_accepted | Non-duplicate positive receiver acknowledgement |
| ai_visibility_form_error | Submission failure; generic failure category |

All include only the fixed page path and funnel type, plus fixed event metadata. No name, email, website, market, request reference or raw URL enters these events. Consented campaign parameters are allowlisted for the lead payload; query values resembling email addresses are rejected. Changing acceptance to rejection saves the choice and reloads to unload vendor scripts.

The GTM container still requires event-to-destination mapping and a live DebugView/realtime check. Configure one conversion tag for ai_visibility_request_accepted, not CTA clicks or form-start events. Inspect the container for overlapping automatic form/page tracking before publishing changes. No GTM/GA4/Meta configuration was changed or verified in this task.

## Verification completed

- Repository lint and TypeScript checks passed.
- Existing 20 policy tests and SEO checks passed.
- Production build passed: 79 app pages generated. The standalone public HTML is served separately from that route count.
- Existing local gRPC/Firebase security compatibility smoke passed; no cloud integration was tested.
- Thirteen new tests passed: nine real-handler tests with injected transport and four real-client-script tests with a mocked DOM. CI runs both files.
- In-app browser checked the actual page at 320, 390, 768 and 1440 CSS-pixel widths; no horizontal overflow observed.
- Inspected desktop/full-page and mobile rendering; CTA navigation, FAQ expansion and required contact-consent validation worked.
- Browser submission through the built Next.js API reached a **local-only mock receiver**. The success reference matched the received record: c4840e1f-fff0-4116-baed-128dc0eaafc7. Role, website, niche and consent arrived correctly.
- Browser failure showed no success state. After rejecting optional cookies, no third-party script was present.
- Tests cover missing configuration, invalid fields/consent, private URL stripping, cross-origin/proxy behavior, upstream HTTP errors, HTTP-200 HTML, {ok:false}, duplicates, timeout, rate limiting, retry IDs, tracking consent and absence of form values from analytics events.
- Protected-page diff is empty. Dependency manifest/lockfile unchanged from merged PR #8.

Reproduce with npm ci, npm run quality, node scripts/security-smoke.mjs, and node --test scripts/test-ai-visibility.mjs scripts/test-ai-visibility-client.mjs.

The first restricted Windows build could not start a Next.js child process. Rerunning with local process access passed. Existing React 18 and middleware deprecation warnings remain.

## Public status and release blockers

Read-only public checks on 5 December 2026:

- https://technocratsdigimate.com/ai-visibility-pilot.html: **404**.
- https://technocratsdigimate.com/privacy-policy: **200**.
- https://technocratsdigimate.com/api/leads: **405** on GET (expected method response; not a routing test).
- PR #7 and security remediation PR #8 are merged. Merge alone does not prove Hostinger published the page.

No production change, real lead submission, live email, payment, paid tool, or advertisement was initiated. The deployment failure's current root cause was not established from the repository/public responses.

Before declaring acquisition-ready:

1. Review the draft, pass the repository gate and authorize release through the existing Hostinger deployment path. Inspect build logs and confirm the exact page and both new assets return 200.
2. Confirm existing webhook configuration and destination ownership without exposing secrets. Verify the receiver accepts no-phone/email-only snapshot requests and preserves the qualification fields. It must return explicit {ok:true} only after accepting the record.
3. Submit one clearly labeled internal production test; find its reference in the actual lead sheet/CRM and intended notification inbox. Retry the same reference to confirm deduplication. Do not count this as a customer lead.
4. Verify NEXT_PUBLIC_GTM_ID, consent behavior, event mapping and conversion receipt in the real analytics destination. No ad spend is needed.
5. Confirm fulfillment capacity for the proposed free scope. Conversion uplift remains unproven until qualified traffic and accepted leads are measured.

Rollback after an authorized release: revert the focused landing-page/API/config/test changes through the normal repository gate. Preserve PR #8 dependency remediation. No hosting, DNS, payment or legacy funnel settings require reversal.
