# Analytics: TDX 2.0 event catalogue

## How it works
- `lib/site/analytics.ts` → `tdxTrack(event, props)` pushes `{ event, ...props }` to `window.dataLayer` **only if** the visitor has accepted optional tracking (`hasTrackingConsent()` from the existing `lib/tracking.ts`, which is not modified).
- No new third-party script or paid tool was added. GTM (`GTM-T55Z3JH6`) decides where events go.
- The existing lead conversion is unchanged. A successful enquiry also calls the existing `trackLeadSubmitted("growth")`, so current GA4/Pixel `Lead` reporting keeps working.
- Server-side, `/api/leads` sends to HubSpot Forms, Meta CAPI (when `META_CAPI_ACCESS_TOKEN` is set) and the Apps Script webhook, exactly as before. The new journeys are distinguished by `niche`.

## Events

| Event | Fires when | Key properties |
|---|---|---|
| `tdx_cta_click` | Any element with `data-cta-id` is clicked (header, hero, footer, section CTAs) | `cta_id`, `cta_text` |
| `tdx_enquiry_start` | First interaction with any enquiry form field | `journey`, `source` |
| `tdx_enquiry_step` | Step 1 validated (moves to optional step 2) | `journey`, `step`, `service`, `country` |
| `tdx_enquiry_submit` | `/api/leads` returned ok | `journey`, `service`, `country`, `budget` |
| `tdx_enquiry_error` | Submit failed (network or server) | `journey` |
| `tdx_calculator_use` | First slider change on the growth calculator | `currency` |
| `tdx_finder_complete` | Service finder shows a recommendation | `goal`, plus `stage` for the leads goal |
| `tdx_demo_run` | Simulated automation demo started | `demo` (scenario key) |
| `tdx_booking_click` | "Pick a call time" clicked after a successful enquiry | `journey` |

`journey` is one of `business`, `agency`, `ai` or `strategic`.

## GTM setup the owner needs to do (not done from here, since there is no GTM access)
1. Data Layer Variables: `cta_id`, `journey`, `service`, `country`, `budget`, `source`, `goal`, `stage`, `demo`, `currency`.
2. Custom Event trigger `tdx_enquiry_submit` → GA4 event `generate_lead` with those parameters. Mark it as a key event.
3. Custom Event triggers for the remaining `tdx_*` events → GA4 events with the same names (engagement reporting).
4. Optional: map `tdx_enquiry_submit` where `journey = agency` to a separate Meta custom conversion ("Agency partner lead").
5. Test in GTM Preview with consent accepted, then publish.

## UTM handling
UTMs are captured by the existing `getStoredUtmParameters()` and sent with each lead in `utm`. Outbound links to the $99 audit on tdxlive carry `utm_source=technocratsdigimate&utm_medium=referral&utm_campaign=tdx2_home`.

## Validation done
In the isolated QA run (`qa/QA-REPORT.md`):
- payloads carried UTMs
- no third-party request was made without consent

Not validated: GTM Preview and GA4 DebugView, because there is no account access here.
