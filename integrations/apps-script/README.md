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

## Version 3 (prepared, not deployed): snapshot intake, capacity and fulfilment

`receiver-v3.gs` is a full replacement Code.gs built from the deployed Version 2 source. It keeps columns A–U and the `success:true` acknowledgement exactly as they are, leaves V–X (existing CRM columns) empty, and appends eight columns:

| Col | Header | Written by receiver |
|---|---|---|
| Y | Intake status | `accepted`, `waitlist` or `qa` (snapshot leads only) |
| Z | Delivery due | accepted snapshots: 3 business days after receipt (UTC date) |
| AA | Main service | from the form |
| AB | Target market | from the form |
| AC | Marketing consent | `marketing_email_opt_in_v1` or `not_given` (separate from A–U consent) |
| AD | Fulfilment status | `new` (accepted) / `waitlist` / `qa`; the operator updates it: `scoped`, `delivered`, `declined` |
| AE | Delivered on | operator |
| AF | $99 audit order | operator: order reference if the lead buys the paid audit |

Capacity: at most **10 accepted snapshots per UTC week (Monday start)**. Further snapshot requests are still stored, marked `waitlist`, notified to the operator with a WAITLIST subject, and the page tells the visitor they are on the waitlist. Rows with `utm_source` `qa` or `tdx_qa` are marked `qa` and never consume capacity. The capacity check and append run under the script lock.

Deploy (founder, in the Apps Script editor of the bound script):
1. In Sheet1, type the eight headers above into Y1–AF1. Do not move or rename A–X.
2. Copy the current editor Code.gs and CRM.gs somewhere safe (see "Preserve unpublished work").
3. Paste `receiver-v3.gs` into Code.gs, then **Deploy → Manage deployments → edit the existing deployment → New version**. Do not create a new deployment: the receiver URL must not change.
4. Submit one QA request from the pilot page with `?utm_source=qa` and accepted tracking; confirm a row with Y=`qa` and the notification email; delete the QA row.
5. Restore the original editor draft as before.

Until Version 3 is deployed, the page and API work unchanged: Version 2 ignores the new fields except inside the A–U answers JSON (column N), and never returns `waitlist`.

## Version 4 (prepared, not deployed): durable request de-duplication and TDX enquiry alerts

`receiver-v4.gs` is Version 3 plus:

- **Column AG "Request ID".** The website sends a `requestId` with every TDX 2.0 enquiry (the same id across
  client retries). Under the script lock the receiver checks the script cache, then the last 5,000 rows of AG;
  a known id is acknowledged as `{success:true, duplicate:true}` with no new row and no second notification.
  Requests without an id (existing funnels) behave exactly as Version 3.
- **TDX enquiry notifications** for `tdx_business|agency|ai|strategic_enquiry` with contact consent, to the same
  fixed inbox, sharing the 50/day cap. QA submissions are subject-prefixed `[QA]`, marked DO NOT CONTACT and
  stored with Y (intake) = `qa`. The enquirer is never emailed.
- **QA classification (v4).** Never from UTM parameters, the email address or marketing consent: anyone can set those,
  and a genuine enquiry must never be suppressed by them. Every request to a `RECEIVER_ENV=staging` receiver is QA.
  In production a request is QA only when the website's server sends `qaClass: "verified"`, which it does only after
  verifying the operator's QA key (`lib/site/qa-class.ts`, `TDX_QA_KEY_SHA256`). This also replaces the Version 3
  rule above for snapshots: in v4 a production snapshot with `utm_source=qa` is a normal request and uses capacity.
  The website then sends nothing to HubSpot or Meta for that request.

Deploy (founder): add the header `Request ID` in AG1 (plus the Version 3 headers Y1–AF1 if V3 was never deployed),
then follow the Version 3 steps 2–5 with `receiver-v4.gs`. The QA step should submit one `/contact` enquiry as a
verified production QA request (the operator QA key, see the release checklist; decline optional cookies), confirm one
row with AG filled and Y = `qa` and one `[QA]` email, resubmit the same request (browser back,
send again) and confirm no second row, then delete the QA row.

Until Version 4 is deployed the website still de-duplicates retries within the running server process
(`lib/site/lead-ledger.ts`), but a retry after a server restart could store a second row.

### Version 4 notification outbox (added before release closure)

Every new row is written with **AH "Notification status" = `pending`** and **AI "Form type"**. After the row is
stored the operator email is attempted and AH becomes `sent`, `not_applicable`, `quota_limited`, `busy` or
`failed xN`. A notification problem never fails the request: the lead stays stored and acknowledged.

`reconcileNotifications()` retries rows whose AH is `pending` (older than 2 minutes), `busy`, `quota_limited` or
`failed xN`. After 5 failures AH becomes `dead x5`: follow those rows up by hand (filter column AH). Run
`installNotificationReconciler` once from the editor to create the 15-minute trigger.

**Duplicate-notification window (residual, accepted).** The email is sent first and its request id is recorded in
the notified-id property (last 1,000, across days) afterwards. If that record fails but the execution survives,
`recordAfterSend_` still marks AH `sent` and no retry sends again (test: "an email sent but not recorded … never resent").
If the execution is killed between `MailApp.sendEmail` and the record (Apps Script timeout or platform
termination), AH stays `pending`, the id is not recorded and the next reconciler run sends **exactly one more
email** for that lead (test: "residual window — execution killed between send and any record"). Gmail cannot send and record atomically, so this window
cannot be closed; operators may occasionally receive two alerts for one enquiry. A lead is never lost or sent to a
prospect by this path: notifications go only to the operator inbox.

**AJ "Integration status"** (Version 4) is what the website reports for its HubSpot/Meta delivery: `queued`
(stored in the website outbox), `none` (no TDX integrations for that form) or `outbox_unavailable:<code>` (the
website could not persist the provider jobs, for example `EROFS`, `EACCES` or `ENOSPC`). Rows with
`outbox_unavailable:*` received one unretried delivery attempt only: check HubSpot and Meta Events Manager for
the request id and re-enter anything missing (see PRODUCTION-CONTROLS, "Outbox recovery").

### Version 4 target selection (explicit, fail-closed)

Script properties (Project Settings → Script properties; never taken from a request):

| Property | Rule |
| --- | --- |
| `RECEIVER_ENV` | **Required.** Exactly `production` or `staging`. Missing or any other value (`Staging`, `prod`, a trailing space) refuses every request with `{"success":false,"error":"receiver_not_configured"}`: no row, no email. The reconciler refuses too. There is no default |
| Tab | Fixed in code, not configurable: `production` → `Sheet1`, `staging` → `QA_TEST`. A missing tab refuses; there is no fallback to another tab |
| `TARGET_SPREADSHEET_ID` | The spreadsheet to open by id. Required for a standalone script project; optional for a script bound to the sheet. A wrong id refuses |
| `NOTIFY_TO` | Operator inbox. **Required in staging** (staging never falls back to the production inbox). In staging every subject is prefixed `[STAGING]` |

Before any write the receiver checks that the target tab is at least 36 columns wide and that AG1–AJ1 read
"Request ID…", "Notification status", "Form type" and "Integration status". A tab without those headers (for
example a Version 2/3 `Sheet1` with 32 columns) refuses, so Version 4 cannot run against a sheet that was not
prepared for it. Run `checkReceiverConfig` from the editor to see the resolved environment, tab, row count and
masked recipient, or the refusal reason.

**Staging inside the live CRM:** use a separate **standalone** Apps Script project (script.google.com → New
project) with `RECEIVER_ENV=staging`, `NOTIFY_TO` and `TARGET_SPREADSHEET_ID` set to the CRM. It writes only the
`QA_TEST` tab. Never put staging properties or a staging deployment in the CRM's bound project: its Script
Properties are shared by all its deployments and its triggers run the editor's latest code.

Headers to add before deploying Version 4: `Request ID` (AG1), `Notification status` (AH1), `Form type` (AI1),
`Integration status` (AJ1), plus the Version 3 headers Y1–AF1 if Version 3 was never deployed.

Website side: production is decided by the request's Host header alone (technocratsdigimate.com or
www.technocratsdigimate.com). Every other host posts only to `LEAD_WEBHOOK_URL_STAGING` and never uses the
production receiver; `TDX_DEPLOY_ENV`, when set, must agree with the host or the request is refused. See
`lib/site/deploy-env.ts`.

### Version 4 request authentication (HMAC-SHA256)

Every website request to receiver v4 is signed with a per-environment key. Apps Script web apps cannot read
request headers, so the proof is in the JSON body (`lib/site/receiver-auth.ts`):

```
{ ...payload (legacy copy, ignored by v4), "tdxAuth": { "v": 1, "ts": <unix s>, "nonce": "<uuid>",
  "payload": "<exact JSON string>", "sig": hex HMAC-SHA256(key, "tdx-receiver-v1\n" + env + "\n" + ts + "\n" + nonce + "\n" + payload) } }
```

The receiver checks, before it opens the lock or writes anything:
1. **Authenticity.** `sig` matches, using the receiver's own key and its own `RECEIVER_ENV`. A staging signature is never valid in production.
2. **Integrity.** Only the signed `payload` string is processed; changing any byte fails the signature.
3. **Freshness.** `ts` is within ±300 s.
4. **Replay.** The `nonce` was not seen before; nonces are kept 15 minutes. This check runs under the script lock.
5. **Durable replay protection.** A signed request with a request id is stored at most once (AG). One without a request id stores `n:<nonce>` in AG, and the same signed request is refused (`replay`) even if the nonce cache was evicted.

A legitimate retry is re-signed with a new `ts` and `nonce`, and is then de-duplicated by its request id (AG) as before. The website now sends a request id for every funnel and for the course purchase log (`purchase-<payment id>`).
Any failure answers `{success:false, error:"unauthorized"}`. The reason code is logged without request content:
`missing`, `malformed`, `expired`, `bad_signature`, `bad_payload` or `replay`.

| Where | Name | Value |
|---|---|---|
| Staging Apps Script → Script properties | `RECEIVER_HMAC_SECRET` | staging key (≥32 chars; `openssl rand -hex 32`) |
| Staging Apps Script → Script properties | `RECEIVER_AUTH_MODE` | unset or `enforce` |
| Hostinger (website) | `LEAD_WEBHOOK_SECRET_STAGING` | the same staging key |
| Production ingress (standalone project) → Script properties | `RECEIVER_HMAC_SECRET` | a **different** production key |
| Production ingress → Script properties | `RECEIVER_ENV`, `TARGET_SPREADSHEET_ID` | `production`, the CRM spreadsheet id |
| Production ingress → Script properties | `RECEIVER_AUTH_MODE` | unset or `enforce` |
| Hostinger (website) | `LEAD_WEBHOOK_SECRET` | the same production key |

`RECEIVER_AUTH_MODE` values:
- `enforce` (the default when unset): only signed requests are accepted. There is no unauthenticated mode.
- Any other value (including the former `compat`), or a missing or short key, refuses every request (`receiver_not_configured`).

Production runs this receiver as a **separate standalone ingress** writing to the existing CRM `Sheet1`. The CRM-bound project and its Version 2 deployment are not modified; see the private `PRODUCTION-AUTH-CLOSURE.md` for the cutover and the legacy deployment's disposition.

The website signs only when its key is set (32–512 characters). A staging key equal to the production key is refused.
Keys never go in the repository, browser code, logs or chat. `checkReceiverConfig()` reports `authMode` and
`signingSecretSet: true`, never the key. Tests: `scripts/tests/lead-notifications.test.mjs` ("auth: …") and
`scripts/test-tdx-site.mjs` ("receiver body …", "signing secrets are per environment").

### Phone-only leads (receiver Version 4 deployment, 23 December 2026)

HubSpot matches form submissions by email only. For a lead without an email the website tags `integrationStatus` with
`:phone`, and the receiver, under its lock, looks in Sheet1 for a lead already sent to HubSpot with the same full number
**and** the same name. If found, the row is stored as `linked:phone`, the reply carries `crm: "linked"`, and the website
does not create a second HubSpot contact. The same number with another name, or without a name, is never matched.
Leads with an email are unchanged (`queued:email`). Rows from before this release are not used for matching.

Limits: a repeat enquiry by a linked person is in the sheet only. If someone first leaves only a phone number and later an
email, HubSpot holds two contacts; merge them there. Rollback: deploy the previous Apps Script version; the website
then treats every phone-only lead as new.
