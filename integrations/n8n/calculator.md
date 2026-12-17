# Qualified Inquiry Calculator delivery

The calculator accepts one access request per form attempt. It reuses the same request ID on retries. Only access goes to HubSpot. Reminder and WhatsApp requests remain separate in the existing Google Sheet. Keep the marketing consent field at `not_given`.

## Email

Use one private n8n workflow. Connect a one-minute schedule and a manual trigger to the Google Sheets read node. Filter Page Path to `/qualified-inquiry-calculator`. Connect a Code node in all-items mode using [calculator-email.js.txt](calculator-email.js.txt), then the approved sender's mail node. Map to, subject and plain-text message from the code output. Never put credentials in the site repository.

The workflow skips manual runs, isolated tests, older records without a server timestamp, and records over 24 hours old. It selects one eligible request per run. A later access request with the same normalized email cancels a pending reminder. Static workflow data suppresses repeat messages of the same kind per address for 24 hours. Monitor failures and backlog. Overlapping runs or failure after provider acceptance can cause duplicate sends. Do not run multiple copies. Limit execution history retention as the read node handles contact details.

Publish only with the approved sender. Set CALCULATOR_EMAIL_ENABLED=true at build and runtime and redeploy after activation. Keep disabled during setup. Verify a confirmation and reminder cancellation with an authorized test address.

## WhatsApp

The close button shows a visitor-initiated chat link until Wati is configured. Set WATI_API_ENDPOINT to the tenant base URL on wati.io including the numeric tenant path, WATI_API_TOKEN to the server-only token, and WATI_CALCULATOR_TEMPLATE to an approved static template name. Include the actual calculator URL in the template without placeholders. Rebuild with these variables and keep them available at runtime. Verify with a consenting number.

The server requires explicit consent and an international number. It sends only after the receiver confirms a new row. Wati acceptance does not establish delivery. Check delivery in the provider dashboard. Review any unconfirmed requests before manually retrying. The additional daily phone limit is process-local.

## Conversion measurement

The standalone route uses the domain's GA4 stream and Meta pixel after consent. GA4 creates calculator_access from generate_lead only when form_name equals qualified_inquiry_calculator. The linked Ads account imports that key event as a secondary Signup conversion. Avoid adding a second Google Ads tag. Meta Lead uses the same ID for browser and server events if the existing server integration is configured. Booking clicks do not certify appointments.

After a build, run `node --test scripts/tests/qualified-inquiry.test.mjs scripts/tests/calculator-email.test.mjs scripts/tests/calculator-tracking.test.mjs`. These tests use a loopback receiver and simulated provider interfaces. Verify provider reports separately.
