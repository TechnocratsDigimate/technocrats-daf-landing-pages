# Meta Lead verification — 5 December 2026

Verified in the authenticated Meta Events Manager UI for Technocrats Pixel **357870675925394**, using Website Test Events session TEST34715 and the live AI visibility landing page. No pixel configuration, campaign, budget, billing or advertising setting was changed. Additional spend: INR 0.

## Snapshot journey

The hero website step did not produce a Lead. After optional tracking consent, the snapshot form was completed with a labelled internal QA contact and its submit button double-clicked. The success panel returned reference `372c3666-10ac-43bd-8e87-11c258ed9504`.

Meta showed exactly one **Lead / Processed / Browser / Manual setup**, received **21:17:39 IST**, with `content_name: AI visibility snapshot` and `content_category: ai_visibility`.

Event ID: `ob3_plugin-set_fb7043f2fb9c8d897a0f48558e61f06f8973291d7a9abbd20e09b53b5aec29b4`.

## Strategy-call journey

The strategy form was completed with a separate labelled QA contact, marketing-agency business type, America/New_York timezone and DO NOT BOOK preference. Its submit button was also double-clicked. The success reference was `47497848-6434-4adc-aa3d-b654bfbb53db`.

Meta showed exactly one **Lead / Processed / Browser / Manual setup**, received **21:18:06 IST**, with `content_name: AI visibility strategy call` and `content_category: ai_visibility`.

Event ID: `ob3_plugin-set_0fd3ec18a181f3ae08b5386b41f2e6d8737b0f0283313d27e37b127ca849166e`.

## Duplicate, refresh and delivery checks

- Initial Test Events baseline: no Lead rows. Final check at **21:19:56 IST**: exactly two Lead rows, with the same distinct event IDs above. No extra Lead appeared after either double-click.
- Reloading the landing page and repeating only the hero website step did not add a Lead. Meta received a new PageView at **21:19:45 IST**, confirming subsequent activity was still being received.
- Exact same-ID retries to the public lead API returned HTTP 200 with `duplicate:true` for both requests at 21:19:15–16 IST. These were API retry checks, separate from the browser double-click tests.
- Google Sheet search after retries found exactly two matching QA records: Sheet1 rows **25 and 26**, with distinct enquiry types and `qa / meta_test / steal001_meta_verification` attribution.
- Destination Inbox search found exactly two matching automatic notifications, UIDs **615 and 616**. No customer email or appointment was created.
- Diagnostics displayed **“No errors at this time.”** This describes the observed UI status, not a guarantee against future diagnostic findings.

## Existing configuration observations

Meta separately logged PageView and automatic SubscribedButtonClick events. They are not extra Lead conversions. Automatic website matching was already **On**, and expanded Lead details listed email/name/IP/user-agent matching categories. The page's manual Lead call passes only the content name/category; the existing pixel configuration can add matching information. No matching values were exposed in the inspection and this setting was not changed.

Conversions API with Meta was already Active. The two inspected Lead rows were labelled **Browser**. The test does not establish the correctness of every historical or other-source CAPI event.

## Limits and evidence

This confirms one Lead per accepted form in this controlled session. The application’s lead duplicate cache is process-local; fresh request IDs, restarts, multiple instances and uncertain upstream delivery remain outside the guarantee. No advertising attribution or paid campaign performance was tested.

User-facing evidence files are saved in the task outputs: `STEAL-001-meta-evidence.json`, `STEAL-001-meta-retry-checks.json`, `STEAL-001-meta-final-events.jpg`, separate expanded-event screenshots and the diagnostics screenshot. Account UI screenshots are not published in this repository. No application code changed during this verification.
