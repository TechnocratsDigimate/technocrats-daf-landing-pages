# US agency production funnels

The three paid landing pages use the existing TDX consent banner, lead receiver and HubSpot Forms submission. They are direct links with noindex metadata. No campaign or budget is managed by this release.

| Route | Offer | Transactional subject |
| --- | --- | --- |
| /us-agencies/white-label | One-account pilot | Your white-label pilot request |
| /us-agencies/growth-audit | Acquisition audit | Your agency growth audit request |
| /us-agencies/case-study | Campaign comparison with illustrative data | Your campaign review request |

## Data and follow-up

For the three production routes, use the published TDX | US Agency Qualification form (46db4050-a9b8-409f-acf0-f12032d205df). The multiline Message field preserves the complete brief and Sheet request ID in each submission. The contact property represents the latest message only. Read the timeline to review earlier briefs. The form must keep new contacts for unknown emails on and prefill off, so consenting visitors may send hubspotutk without cookie-based record replacement. A valid public proxy peer is included only with optional tracking. Do not manufacture missing values. The form element opts out of automatic collection. Leave the shared form and unrelated automatic collection enabled.

1. Require explicit reply permission. The brief uses tdx_agency_enquiry. The full brief and request ID go to the production lead sheet. HubSpot receives the matching email, name, page context and supported attribution fields. Keep the normalized email for matching. The form does not replace phone or city. A queued:email sheet entry confirms scheduling only. Check the contact history for provider acceptance.
2. Use the n8n workflow named TDX | US agencies | Partnership, audit and campaign review. Its read node uses Form type (v4) equal to tdx_agency_enquiry. The code in integrations/n8n/us-agency-receipt.js.txt selects only these paths and checks the server-set receipt flag, time, contact permission, email match and request ID. Manual runs and isolated records do not send.
3. The workflow selects at most one eligible message per one-minute run. Deduplication depends on the workflow state and the previous 24 hours of rows. Keep those rows available. Overlapping executions or a crash after SMTP acceptance can produce duplicates. Check the inbox before manual retries. No automated sales chase or marketing subscription is included.
4. Match a confirmed Calendly booking by email and date. Review multiple offers manually. Record actual attendance and qualification separately. An ad click or a booking link click is insufficient.

## Measurement

The agency pages send one standard Pixel Lead after successful acceptance, scoped to the production dataset. The existing GTM base Pixel receives SHA-256 name and email matching fields with optional tracking only. No qualification answers or matching fields are pushed to the Google data layer. The production account uses Conversions API with Meta. Do not add a parallel direct sender to this dataset without reconciling the existing connection. Compare event IDs and source totals separately. Two source receipts do not establish deduplication. A change in event match quality must be checked in Events Manager.

After optional consent, the website uses the existing Google Tag Manager mapping from lead_submitted to generate_lead. GA4 derives us_agency_lead only when the event is generate_lead and the page URL starts with https://technocratsdigimate.com/us-agencies/. The derived event is a secondary Google Ads Contact conversion. Never sum it with generate_lead. The separate tdx_booking_click measures intent. Meta uses Lead with the same event ID as the server job. Do not add LeadSubmitted or automatic button events to the count. Server delivery depends on production credentials.

Preserve supplied campaign tags when the browser delivers them. Browsers can strip tags before navigation. With consent the calendar link carries the offer as utm_content if no creative label arrived. The original ad source remains unknown. Never infer paid attribution from this fallback.

## Recheck

- Run the site production build and node scripts/us-agency-check.cjs for isolated form and API tests. Use Playwright with Chrome on the test machine.
- Run node scripts/us-agency-production.cjs white-label growth-audit case-study for a live navigation check. Set TDX_CHECK_GA=yes only when internal traffic exclusion is active. That mode simulates the lead response and restricts network access to the site and Google measurement. It checks the Google collection response, not paid attribution.
- Compare true live receiver IDs with the matching browser Lead in Meta Test Events. Verify the CRM separately. Use an authorized test mailbox only.
- To pause confirmations, unpublish just the US agency workflow. The calculator uses a separate workflow. Revert the website changes in reverse release order through reviewed pull requests if rollback is necessary.
