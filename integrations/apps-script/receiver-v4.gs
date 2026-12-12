// receiver-v4: receiver-v3 plus durable request de-duplication, TDX 2.0 enquiry notifications and a
// notification outbox with reconciliation.
// PREPARED, NOT DEPLOYED TO PRODUCTION. Staging: install in a new script bound to the isolated QA staging
// sheet (see README "Version 4 staging"). Production: deploy as a new version of the existing deployment
// (URL must not change).
// AG (column 33) "Request ID" stores the website's requestId. A request whose id is already stored
// is acknowledged as {success:true, duplicate:true} without a second row or a second notification.
// Columns A–U keep the v2 21-column contract. V–X are existing CRM columns and are left blank here.
// New columns (add these headers to Sheet1 row 1 before deploying):
//   Y Intake status | Z Delivery due | AA Main service | AB Target market | AC Marketing consent
//   AD Fulfilment status | AE Delivered on | AF $99 audit order | AG Request ID (v4)
//   AH Notification status (v4) | AI Form type (v4) | AJ Integration status (v4)
// AJ records how the website handled HubSpot / Meta delivery for this lead: "queued" (durable outbox),
// "none" (no provider applies) or "outbox_unavailable:<code>" (storage failed: reconcile, see README).
// Notification outbox: every new row is written with AH "pending". After the row is stored the operator
// notification is attempted and AH becomes "sent", "not_applicable", "quota_limited" or "failed xN".
// reconcileNotifications() (15-minute time trigger, installed by installNotificationReconciler) retries
// rows left "pending", "busy", "quota_limited" or "failed xN"; after MAX_NOTIFY_ATTEMPTS failures the row
// is marked "dead xN" for manual follow-up. A notified request id is recorded before the status cell is
// updated, so a retry never sends a second email for the same request.
const SHEET_NAME = "Sheet1";
const SNAPSHOT_WEEKLY_CAPACITY = 10;     // accepted free snapshots per ISO week (Monday 00:00 UTC)
const SNAPSHOT_DELIVERY_BUSINESS_DAYS = 3;
const INTAKE_COLUMN = 25;                // Y
const REQUEST_ID_COLUMN = 33;            // AG
const REQUEST_ID_SCAN_ROWS = 5000;       // recent rows checked when the cache misses
const REQUEST_ID_CACHE_SECONDS = 21600;  // CacheService maximum (6 h)
const NOTIFY_STATUS_COLUMN = 34;         // AH
const FORM_TYPE_COLUMN = 35;             // AI
const INTEGRATION_STATUS_COLUMN = 36;    // AJ: website provider-delivery status (queued / none / outbox_unavailable:<code>)
const MAX_NOTIFY_ATTEMPTS = 5;
const NOTIFY_DAILY_CAP = 50;
const NOTIFIED_IDS_KEPT = 1000;
const RECONCILE_SCAN_ROWS = 500;
const RECONCILE_MIN_AGE_MS = 2 * 60 * 1000;

// Owner-set script properties (Project Settings > Script properties), never taken from a request:
//   RECEIVER_ENV = "staging" prefixes every notification subject with [STAGING].
//   NOTIFY_TO    = operator inbox (default below).
function receiverEnv_() {
  return String(PropertiesService.getScriptProperties().getProperty("RECEIVER_ENV") || "production").toLowerCase();
}
function notifyTo_() {
  return PropertiesService.getScriptProperties().getProperty("NOTIFY_TO") || "gautam.punj@technocratsdigimate.com";
}
function subjectPrefix_() {
  return receiverEnv_() === "staging" ? "[STAGING] " : "";
}

// Shared notification state: a daily counter and a rolling list of notified request ids (kept across days,
// so a reconciliation retry on a later day cannot send a second email). Call only under the script lock.
function notificationState_() {
  const props = PropertiesService.getScriptProperties();
  const today = new Date().toISOString().slice(0, 10);
  const s = JSON.parse(props.getProperty("TDX_NOTIFICATION_OUTBOX_STATE") || "{}");
  return { day: s.day === today ? s.day : today, count: s.day === today ? (s.count || 0) : 0, ids: Array.isArray(s.ids) ? s.ids : [] };
}
function recordNotified_(state, id) {
  state.count++;
  state.ids.push(id);
  if (state.ids.length > NOTIFIED_IDS_KEPT) state.ids = state.ids.slice(-NOTIFIED_IDS_KEPT);
  PropertiesService.getScriptProperties().setProperty("TDX_NOTIFICATION_OUTBOX_STATE", JSON.stringify(state));
}

// Called only after MailApp.sendEmail returned. The email has gone out, so a failure to record it must not
// turn into "failed" (which the reconciler would retry and so send a second email): it is reported as
// "sent_unrecorded" and the row is marked sent. Residual window: if Apps Script terminates the execution
// between sendEmail returning and this write (hard timeout or quota kill), neither the id nor the row status
// is recorded, the row stays "pending" and the reconciler sends ONE further email. See README.
function recordAfterSend_(state, id) {
  try {
    recordNotified_(state, id);
    return "sent";
  } catch (recordError) {
    console.error("Notification sent but not recorded; row is marked sent to prevent a resend. Reference: " + id);
    return "sent_unrecorded";
  }
}

function validRequestId_(id) {
  return /^[A-Za-z0-9-]{8,64}$/.test(String(id || ""));
}

// Durable check: script cache first, then the Request ID column of recent rows (covers cache eviction).
function requestAlreadyStored_(sheet, requestId) {
  const cache = CacheService.getScriptCache();
  if (cache.get("rid:" + requestId)) return true;
  const last = sheet.getLastRow();
  if (last < 2) return false;
  const n = Math.min(REQUEST_ID_SCAN_ROWS, last - 1);
  const ids = sheet.getRange(last - n + 1, REQUEST_ID_COLUMN, n, 1).getValues();
  for (let i = ids.length - 1; i >= 0; i--) if (String(ids[i][0]) === requestId) return true;
  return false;
}

function isQaLead_(utm) {
  return ["qa", "tdx_qa"].includes(String((utm || {}).utm_source || "").toLowerCase());
}

function weekStartUtc_(now) {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d;
}

function addBusinessDays_(now, days) {
  const d = new Date(now.getTime());
  while (days > 0) { d.setUTCDate(d.getUTCDate() + 1); if (d.getUTCDay() % 6 !== 0) days--; }
  return d.toISOString().slice(0, 10);
}

// Counts accepted, non-QA snapshot rows stored since the start of this week.
function acceptedThisWeek_(sheet, now) {
  const last = sheet.getLastRow();
  if (last < 2) return 0;
  const start = weekStartUtc_(now).getTime();
  return sheet.getRange(2, 1, last - 1, INTAKE_COLUMN).getValues().filter(r =>
    r[INTAKE_COLUMN - 1] === "accepted" && new Date(r[0]).getTime() >= start).length;
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  let locked = false;
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
    if (!sheet) throw new Error("Sheet not found: " + SHEET_NAME);
    const body = e.postData && e.postData.contents ? JSON.parse(e.postData.contents) : {};
    const answers = body.answers || {};
    const utm = body.utm || {};
    const now = new Date();
    const isSnapshot = body.funnelType === "ai_visibility" && answers.enquiryType === "free_snapshot";
    let intake = "", due = "";
    // Serialise capacity check + append so two requests cannot both take the last slot.
    locked = lock.tryLock(10000);
    if (!locked) throw new Error("Receiver busy");
    const requestId = validRequestId_(body.requestId) ? String(body.requestId) : "";
    if (requestId && requestAlreadyStored_(sheet, requestId)) {
      lock.releaseLock(); locked = false;
      return ContentService.createTextOutput(JSON.stringify({ success: true, duplicate: true, message: "Lead already stored" }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    if (isSnapshot) {
      if (isQaLead_(utm)) intake = "qa";
      else if (acceptedThisWeek_(sheet, now) >= SNAPSHOT_WEEKLY_CAPACITY) intake = "waitlist";
      else { intake = "accepted"; due = addBusinessDays_(now, SNAPSHOT_DELIVERY_BUSINESS_DAYS); }
    }
    const row = [
      now, body.funnelType || "", body.name || "", body.phone || "", body.email || "",
      body.businessName || "", body.city || "", body.businessType || "", body.niche || body.category || "",
      body.adPlatform || "", body.monthlyBudget || "", body.mainProblem || "", body.leadSource || "",
      JSON.stringify(answers), utm.utm_source || "", utm.utm_medium || "", utm.utm_campaign || "",
      utm.utm_content || "", utm.utm_term || "", body.pagePath || "", body.consent || "",
      "", "", "",                                   // V–X existing CRM columns, untouched
      intake, due, answers.service || "", answers.location || "",
      answers.marketingConsent || "", isSnapshot ? (intake === "accepted" ? "new" : intake) : "", "", "",
      requestId,                                    // AG Request ID (v4)
      "pending",                                    // AH Notification status (v4)
      String(body.formType || ""),                  // AI Form type (v4)
      String(body.integrationStatus || "").replace(/[^A-Za-z0-9_:-]/g, "").slice(0, 60) // AJ Integration status (v4)
    ];
    sheet.appendRow(row);
    const rowIndex = sheet.getLastRow();           // read under the lock: this request's row
    if (requestId) CacheService.getScriptCache().put("rid:" + requestId, "1", REQUEST_ID_CACHE_SECONDS);
    lock.releaseLock(); locked = false;
    body.intakeStatus_ = intake; body.deliveryDue_ = due;
    // The lead is stored. A notification problem never fails the request; it stays in the outbox (AH).
    let status = "failed";
    try { status = notifyBody_(body); } catch (notificationError) { status = "failed"; }
    try { sheet.getRange(rowIndex, NOTIFY_STATUS_COLUMN).setValue(outboxStatus_(status, 0)); }
    catch (statusError) { console.error("Notification status not recorded; the reconciler will re-check row " + rowIndex); }
    console.log("TDX notification status: " + status);
    const ack = { success: true, message: "Lead stored successfully" };
    if (intake === "waitlist") ack.waitlist = true;
    if (due) ack.deliveryDue = due;
    return ContentService.createTextOutput(JSON.stringify(ack)).setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({ success: false, error: error.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    if (locked) lock.releaseLock();
  }
}

// Fixed destination: request payloads cannot choose recipients or email subjects.
// No lead/customer confirmation email is sent by this helper.
function notifyAiVisibilityLead_(body) {
  const answers = body.answers || {};
  const kind = answers.enquiryType;
  const expectedConsent = kind === 'free_snapshot' ? 'snapshot_request_consent_v1'
    : kind === 'strategy_call' ? 'demo_request_consent_v1' : '';
  if (body.funnelType !== 'ai_visibility' || !expectedConsent ||
      body.consent !== expectedConsent || answers.contactConsent !== expectedConsent ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.requestId || '')) {
    return 'not_applicable';
  }
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return 'busy';
  try {
    const state = notificationState_();
    if (state.ids.includes(body.requestId)) return 'duplicate';
    // Bound the fixed-inbox notification volume and preserve free account quota.
    if (state.count >= NOTIFY_DAILY_CAP || MailApp.getRemainingDailyQuota() < 1) return 'quota_limited';
    const clean = value => String(value || '').replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 300);
    const lines = [
      'A new TDX AI visibility enquiry was stored in the existing lead sheet.',
      'Enquiry: ' + kind,
      'Reference: ' + body.requestId,
      'Name: ' + clean(answers.name),
      'Email: ' + clean(answers.email),
      'Website: ' + clean(answers.website),
      'Business type: ' + clean(answers.businessType),
      'Preferred time: ' + clean(answers.preferredTime),
      'Timezone: ' + clean(answers.timezone),
      'Phone: ' + clean(answers.phone),
      'Main service: ' + clean(answers.service),
      'Target market: ' + clean(answers.location),
      'Marketing email consent: ' + clean(answers.marketingConsent || 'not_given'),
      'Intake: ' + clean(body.intakeStatus_ || 'n/a') + (body.deliveryDue_ ? ' · deliver by ' + body.deliveryDue_ : ''),
      'Campaign: ' + clean((body.utm || {}).utm_campaign),
      'Consent: ' + expectedConsent,
      '',
      'Strategy requests are not confirmed appointments. Arrange Google Meet manually.',
      'Test enquiries marked QA / DO NOT CONTACT must not receive outreach.'
    ];
    MailApp.sendEmail({
      to: notifyTo_(),
      subject: subjectPrefix_() + (kind === 'free_snapshot'
        ? (body.intakeStatus_ === 'waitlist' ? 'TDX AI Visibility — Snapshot WAITLIST' : 'TDX AI Visibility — Snapshot request')
        : 'TDX AI Visibility — Strategy call request'),
      body: lines.join('\n'),
      name: 'TDX Lead Notifications'
    });
    return recordAfterSend_(state, body.requestId);
  } catch (error) {
    // A notification failure must not turn a stored lead into a false failure/retry.
    console.error('TDX notification failed; inspect receiver execution. Reference: ' + body.requestId);
    return 'failed';
  } finally {
    lock.releaseLock();
  }
}

// Requests the existing project's send-mail authorization without sending email.
function authorizeLeadNotifications() {
  console.log('Available notification quota: ' + MailApp.getRemainingDailyQuota());
}

// TDX 2.0 website enquiries (formType tdx_<journey>_enquiry). Fixed destination, consent-checked,
// shares the daily cap with the AI visibility helper, and never emails the enquirer.
const TDX_JOURNEY_LABELS = { business: "Business growth", agency: "Agency / white-label", ai: "AI & automation", strategic: "Strategic partnership" };
function notifyTdxEnquiry_(body) {
  const m = /^tdx_(business|agency|ai|strategic)_enquiry$/.exec(body.formType || "");
  if (!m || body.consent !== "contact_consent_accepted" || !validRequestId_(body.requestId)) return "not_applicable";
  const answers = body.answers || {};
  const qa = isQaLead_(body.utm) || /@example\.(com|org|net)$/i.test(String(answers.email || ""));
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return "busy";
  try {
    const state = notificationState_();
    if (state.ids.includes(body.requestId)) return "duplicate";
    if (state.count >= NOTIFY_DAILY_CAP || MailApp.getRemainingDailyQuota() < 1) return "quota_limited";
    const clean = value => String(value || "").replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, 600);
    const lines = [
      "A new TDX website enquiry was stored in the existing lead sheet.",
      "Journey: " + TDX_JOURNEY_LABELS[m[1]],
      "Reference: " + body.requestId,
      "Name: " + clean(answers.name),
      "Email: " + clean(answers.email),
      "WhatsApp: " + clean(answers.whatsapp),
      "Company / website: " + clean(answers.businessName),
      "Country: " + clean(answers.location),
      "Service: " + clean(answers.businessType),
      "Budget: " + clean(answers.monthlyBudget),
      "Timeline: " + clean(answers.timeline),
      "Message: " + clean(answers.biggestProblem),
      "Page: " + clean(body.pagePath),
      "Campaign: " + clean((body.utm || {}).utm_campaign),
      "",
      qa ? "QA SUBMISSION: DO NOT CONTACT." : "Reply personally; no automated message has been sent to the enquirer."
    ];
    MailApp.sendEmail({
      to: notifyTo_(),
      subject: subjectPrefix_() + (qa ? "[QA] " : "") + "TDX enquiry: " + TDX_JOURNEY_LABELS[m[1]],
      body: lines.join("\n"),
      name: "TDX Lead Notifications"
    });
    return recordAfterSend_(state, body.requestId);
  } catch (error) {
    console.error("TDX enquiry notification failed; inspect receiver execution. Reference: " + body.requestId);
    return "failed";
  } finally {
    lock.releaseLock();
  }
}

// ─── Notification outbox ────────────────────────────────────────────────────────────────
// One status for a stored row: whichever notification applies to it.
function notifyBody_(body) {
  const a = notifyAiVisibilityLead_(body);
  if (a !== "not_applicable") return a;
  return notifyTdxEnquiry_(body);
}

// AH value after an attempt. "duplicate" means this request id was already notified: treat as sent.
function outboxStatus_(status, previousFailures) {
  if (status === "sent" || status === "duplicate" || status === "sent_unrecorded") return "sent";
  if (status === "not_applicable") return "not_applicable";
  if (status === "quota_limited" || status === "busy") return status; // not counted as a failure
  const n = previousFailures + 1;
  return (n >= MAX_NOTIFY_ATTEMPTS ? "dead x" : "failed x") + n;
}

function failuresOf_(value) {
  const m = /^failed x(\d+)$/.exec(String(value || ""));
  return m ? Number(m[1]) : 0;
}

function retryable_(value) {
  const v = String(value || "");
  return v === "pending" || v === "busy" || v === "quota_limited" || /^failed x\d+$/.test(v);
}

// Rebuilds the notification input from a stored row (A–AI).
function bodyFromRow_(r) {
  let answers = {};
  try { answers = JSON.parse(r[13] || "{}"); } catch (e) { answers = {}; }
  return {
    funnelType: r[1], name: r[2], phone: r[3], email: r[4], answers: answers,
    utm: { utm_source: r[14], utm_medium: r[15], utm_campaign: r[16], utm_content: r[17], utm_term: r[18] },
    pagePath: r[19], consent: r[20], intakeStatus_: r[24], deliveryDue_: r[25] instanceof Date ? r[25].toISOString().slice(0, 10) : r[25],
    requestId: String(r[32] || ""), formType: String(r[34] || "")
  };
}

// Time-driven: retries notifications for stored rows whose notification did not succeed.
function reconcileNotifications() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
  const last = sheet.getLastRow();
  if (last < 2) return { checked: 0, sent: 0, failed: 0, dead: 0 };
  const n = Math.min(RECONCILE_SCAN_ROWS, last - 1);
  const first = last - n + 1;
  const rows = sheet.getRange(first, 1, n, FORM_TYPE_COLUMN).getValues();
  const now = Date.now();
  const report = { checked: 0, sent: 0, failed: 0, dead: 0 };
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const current = r[NOTIFY_STATUS_COLUMN - 1];
    if (!retryable_(current)) continue;
    const at = r[0] instanceof Date ? r[0].getTime() : new Date(r[0]).getTime();
    if (current === "pending" && now - at < RECONCILE_MIN_AGE_MS) continue; // doPost may still be finishing
    report.checked++;
    let status = "failed";
    try { status = notifyBody_(bodyFromRow_(r)); } catch (e) { status = "failed"; }
    const next = outboxStatus_(status, failuresOf_(current));
    sheet.getRange(first + i, NOTIFY_STATUS_COLUMN).setValue(next);
    if (next === "sent") report.sent++;
    else if (next.indexOf("dead") === 0) { report.dead++; console.error("Notification needs manual follow-up: row " + (first + i) + " reference " + r[32]); }
    else if (next.indexOf("failed") === 0) report.failed++;
  }
  console.log("Notification reconciliation: " + JSON.stringify(report));
  return report;
}

// Run once from the editor (Run > installNotificationReconciler): creates the 15-minute trigger.
function installNotificationReconciler() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === "reconcileNotifications")
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("reconcileNotifications").timeBased().everyMinutes(15).create();
  console.log("reconcileNotifications trigger installed (every 15 minutes).");
}
