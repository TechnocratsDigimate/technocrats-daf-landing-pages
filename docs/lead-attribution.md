# Lead attribution

`public/assets/td-attribution.js` records how a visitor arrived, only after optional tracking is accepted.
`/api/leads` reads the `td_attribution` cookie itself, so every form is covered, including the protected pages.

- **First touch** is written once per browser (90 days). **Last touch** is the latest identifiable source; a direct visit never replaces it.
- **Traffic types:** organic, paid, referral, direct, unknown. AI assistants are `referral / ai_referral`. Email and messaging are `organic` (unpaid).
- **unknown** means the source was not recorded (for example consent was given after the landing page). It is never reported as direct.
- **Lead sheet:** columns O–S hold the last touch; `(direct)` / `(none)` marks a recorded direct visit. Both touches are JSON in column N under `attribution`, with `no_consent` when tracking was not accepted.
- **HubSpot:** the submission carries the page address with last-touch UTMs and eight contact properties, `td_first_touch_*` and `td_last_touch_*`. HubSpot refuses fields that are not on the form, so the outbox sends the lead again without them (nothing is stored on a refusal). Add the eight fields to the form as hidden fields to start receiving them.
- The shared HubSpot form omits `hutk` to avoid overwriting a contact on a shared device. The dedicated US agency form accepts a consented visitor cookie with email-based contact separation enabled. See us-agency-release.md. System-managed source properties are never written.
- A returning contact who submits from another browser replaces their `td_first_touch_*` values; the lead sheet keeps every submission.
- Names are no longer put in thank-you page addresses, which analytics tools record.

Rollback: revert the pull request. No stored lead, sheet column or existing HubSpot property is changed.

## Internal devices in GA4

Open `https://technocratsdigimate.com/?tdx_device=internal` once in each browser the team uses; `?tdx_device=visitor` undoes it.
The `td_internal` cookie labels that browser's GA4 hits with `traffic_type=internal`, which the GA4 data filter
"Internal Traffic" matches. No IP rule is used: home and mobile addresses change and are shared with real visitors.
Safari may forget the marker after seven days without a visit. While the filter is in Testing, nothing is excluded.
