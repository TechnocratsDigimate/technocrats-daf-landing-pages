# Existing DAF receiver notifications

`receiver-v2.gs` is the full Code.gs deployed as **Version 2 on 5 December 2026, 21:11 IST** to the existing bound Google Apps Script deployment. The receiver URL and hosting configuration were not changed. The additional helper is separately maintained in `lead-notifications.gs`; do not install both files together because receiver-v2 already includes it.

The previously deployed Version 1 appended 21 columns and returned `success:true`, but did not send email. Version 2 preserves that exact column contract and acknowledgement, adding fixed-destination notifications for consented STEAL-001 snapshot/strategy enquiries. Failed mail does not reject an already stored lead. Notification recipients and subjects cannot be supplied by a request. Only the configured operator inbox receives mail; no customer email or calendar event is created.

The owner explicitly approved the Google send-mail permission. A quota-only authorization check succeeded with 100 recipients available. The helper caps notifications at 50 per UTC day, checks remaining Google quota and suppresses repeat notification IDs on that day. Lock contention, quota exhaustion and delivery failures are logged/statused but are not automatically retried. Leads remain in the sheet. This is not a guaranteed-delivery mail queue or persistent lead deduplication service.

## Preserve unpublished work

The project's current editor draft differed from deployed Version 1: it had a newer, incompatible 30-column Code.gs and a separate CRM.gs. Before release both were copied locally. The production Version 1 source plus notification helper was temporarily saved to Code.gs and versioned/deployed. CRM.gs was not edited or invoked. After deployment, the original Code.gs draft was restored and compared byte-for-byte after normalizing line endings. The active version remains Version 2.

**Do not deploy the current editor draft blindly.** Future receiver releases should start from the recorded deployed source and preserve the live sheet's contract. The original unpublished draft/CRM changes need a separate review before publication. The current code editor is intentionally not the production source.

## Evidence

Both live requests returned HTTP 200 and matched receiver rows and destination Inbox messages:

| Journey | Request reference | Sheet1 row | Inbox UID | Received UTC |
| --- | --- | --- | --- | --- |
| Snapshot | b65656a5-a244-4c97-bd98-4c7db9b1d22c | 23 | 613 | 2026-12-05 15:41:46 |
| Strategy call | 596590cf-fef4-4fff-af62-708cbd569c68 | 24 | 614 | 2026-12-05 15:41:49 |

Both are labelled internal QA / DO NOT CONTACT, use example.com, and preserve `qa / acceptance / steal001_email` attribution. Message bodies were read through the existing mailbox connector to verify the exact request IDs and enquiry types. These were automatically sent by the receiver, not manually sent verification emails.

Run `node --test scripts/tests/lead-notifications.test.mjs` for mocked fixed-recipient, consent, quota, notification deduplication, failure isolation and 21-column compatibility checks. These tests are separate from the real delivery evidence above.

The owner also approved restricting the Prospect Lists parent folder. Its public writer permission was removed through Drive; the lead sheet's permissions were re-read and showed only the owner. Two subsequent live requests reached rows 21–22, followed by the email-enabled requests above.
