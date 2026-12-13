# Booking embed consent fix

The shared audit confirmation page previously mounted its booking iframe even when optional tracking was rejected. The booking provider could then load analytics scripts independently of the site's consent controls.

The iframe now exists only after hydration, accepted tracking consent and a server determination that the request is not isolated QA. The page reuses `resolveDeployment` and `qaClassFor`; staging, ambiguous deployment headers, verified operator QA and `LEADS_QA_ISOLATION=true` suppress embedding. Only a boolean reaches the client, never a QA credential or hash. No lead authentication or consent semantics change.

Denied/unknown consent and QA sessions retain an explicit **Choose an appointment time** link. It opens the configured provider in a new tab with `noopener noreferrer`, explains the external privacy boundary, and makes no automatic provider request. Existing booking and WhatsApp destinations are preserved. Booking-click tracking is suppressed for isolated QA. Consent withdrawal removes the iframe; consent, storage, focus and pageshow events refresh the decision.

## Focused verification, 13 December 2026

`node --test scripts/tests/booking-consent.test.mjs` passed five focused tests covering the consent/QA matrix, safe server render, consent withdrawal/listener cleanup, server authentication and fail-closed deployment handling. Changed-file lint and TypeScript checking passed. Required CI runs these tests using the existing `quality` job.

Real Chrome exercised the actual `ThankYouActions` and tracking modules in a local React fixture. The booking provider was a separate local HTTP origin; its server recorded only method, path and timestamp, never headers/cookies. This is real browser/network verification with a **simulated booking provider**, not a new real appointment or a live provider delivery test.

| Browser state | Iframes | Booking HTTP requests | Result |
| --- | --- | --- | --- |
| Rejected consent, normal session | 0 | 0 | PASS |
| Accepted consent, normal session | 1 | 1 | Calendar loaded; time selection worked |
| Consent withdrawn | 0 | 0 new | PASS |
| Accepted consent, isolated QA | 0 | 0 | PASS |
| Rejected consent, explicit external-link click | 0 | 1 after click | Separate booking page opened; time selection worked |

Browser observations were recorded at 17:14:58–17:15:46 IST. The existing live provider URL is unchanged. Production vendor analytics were not contacted for this test; no customer data, lead submissions, real bookings or outreach were generated. Local evidence is preserved outside the PR at `artifacts/booking-consent-fix/browser-network-evidence.json` in the original workspace.

## Release boundary

This fix is separate from Auto Blog PR #26 and does not change its branch or scheduling controls. No deployment is authorized by these checks. After founder-approved deployment, verify the shared confirmation page under denied consent and authenticated QA using a bounded network capture, without repeating completed lead submissions. Production accepted-consent provider behavior can then be checked under an approved safe provider configuration; the code-level booking route and browser interaction are verified here using the local provider.

No new dependency, model, paid API or application was added. Additional expenditure: INR 0. TDX MEDIA is excluded.
