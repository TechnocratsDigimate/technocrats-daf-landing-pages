// receiver-v4: receiver-v3 plus durable request de-duplication, TDX 2.0 enquiry notifications and a
// notification outbox with reconciliation.
// PREPARED, NOT DEPLOYED TO PRODUCTION.
// Target selection is explicit and fails closed (see receiverConfig_ / targetSheet_):
//   RECEIVER_ENV must be "production" or "staging"; anything else refuses every request.
//   production writes only to tab "Sheet1"; staging writes only to tab "QA_TEST" (fixed below, not configurable).
//   TARGET_SPREADSHEET_ID selects the spreadsheet for a standalone script; a bound script may omit it.
//   The tab must exist and its row 1 must carry the v4 headers in AG–AJ, or the request is refused.
// Staging: a separate standalone Apps Script project writing to QA_TEST of the CRM spreadsheet (README
// "Version 4 staging in the CRM"). Production: a new version of the existing deployment (URL must not change).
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
// is marked "dead xN" for manual follow-up. A notified request id is recorded right after the send and before
// the status cell is updated, so a retry does not send again; the one exception is an execution killed between
// the send and that record, which gives exactly one extra operator email (README "Duplicate-notification window").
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

// ── Request authentication (HMAC-SHA256) ──
// Apps Script cannot read request headers, so the website puts the proof in the body (lib/site/receiver-auth.ts):
//   { ...legacy copy of the payload, tdxAuth: { v: 1, ts, nonce, payload: "<exact JSON string>", sig } }
//   sig = hex HMAC-SHA256(RECEIVER_HMAC_SECRET, "tdx-receiver-v1\n" + RECEIVER_ENV + "\n" + ts + "\n" + nonce + "\n" + payload)
// Only the signed payload string is processed; the top-level copy exists for receivers older than v4.
// RECEIVER_ENV is part of the signed message and each environment has its own secret, so a staging signature
// is never valid in production (and the reverse).
// Script properties (owner-set; never logged, never returned):
//   RECEIVER_HMAC_SECRET  = at least 32 characters (generate with: openssl rand -hex 32). Required.
//   RECEIVER_AUTH_MODE    = unset or "enforce": every request must be signed. There is no unauthenticated
//                           mode; any other value refuses every request.
// Refusals answer {success:false, error:"unauthorized"} without saying which check failed; the reason code
// (missing, malformed, expired, bad_signature, bad_payload, replay) is logged without request content.
// Replay protection is durable: a signed request with a request id is stored at most once (AG); one without
// a request id stores "n:<nonce>" in AG, so the same signed request can never add a second row, even if the
// nonce cache was evicted.
const AUTH_WINDOW_SECONDS = 300;          // accepted clock difference, either direction
const AUTH_NONCE_TTL_SECONDS = 900;       // nonces are remembered for longer than the window
const AUTH_MODES = Object.freeze({ enforce: true });

// Owner-set script properties (Project Settings > Script properties), never taken from a request:
//   RECEIVER_ENV          = exactly "production" or "staging" (required; no default). Staging prefixes subjects with [STAGING].
//   NOTIFY_TO             = operator inbox. Required in staging; production falls back to the default below.
//   TARGET_SPREADSHEET_ID = spreadsheet to write to (required for a standalone script; optional when bound).
const ENV_TABS = Object.freeze({ production: "Sheet1", staging: "QA_TEST" });
const DEFAULT_NOTIFY_TO = "gautam.punj@technocratsdigimate.com";
const REQUIRED_HEADERS = [
  [REQUEST_ID_COLUMN, /^request id/i], [NOTIFY_STATUS_COLUMN, /^notification status/i],
  [FORM_TYPE_COLUMN, /^form type/i], [INTEGRATION_STATUS_COLUMN, /^integration status/i]
];
function configError_(message) {
  const e = new Error(message);
  e.receiverConfig = true;
  return e;
}
// Validated configuration. Throws (fails closed) when anything is missing or ambiguous.
function receiverConfig_() {
  const props = PropertiesService.getScriptProperties();
  const env = String(props.getProperty("RECEIVER_ENV") || "");   // exact value only: no trimming or case folding
  if (!Object.prototype.hasOwnProperty.call(ENV_TABS, env)) throw configError_("RECEIVER_ENV must be exactly production or staging");
  const notifyTo = String(props.getProperty("NOTIFY_TO") || "").trim();
  if (env === "staging" && !notifyTo) throw configError_("NOTIFY_TO is required in staging");
  return {
    env: env,
    tab: ENV_TABS[env],
    spreadsheetId: String(props.getProperty("TARGET_SPREADSHEET_ID") || "").trim(),
    notifyTo: notifyTo || DEFAULT_NOTIFY_TO
  };
}
// Authentication settings, checked only for incoming requests (the reconciler does not need them).
function authConfig_() {
  const props = PropertiesService.getScriptProperties();
  const rawMode = props.getProperty("RECEIVER_AUTH_MODE");
  const mode = rawMode === null || rawMode === undefined || rawMode === "" ? "enforce" : String(rawMode);
  if (!Object.prototype.hasOwnProperty.call(AUTH_MODES, mode)) throw configError_("RECEIVER_AUTH_MODE must be enforce or unset");
  const secret = String(props.getProperty("RECEIVER_HMAC_SECRET") || "");
  if (secret.trim().length < 32 || secret.length > 512) throw configError_("RECEIVER_HMAC_SECRET is missing or shorter than 32 characters");
  return { mode: mode, secret: secret.trim() };
}
function hex_(bytes) {
  return bytes.map(b => ((b + 256) % 256).toString(16).padStart(2, "0")).join("");
}
function sameHex_(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
// Returns {ok:true, body, nonce} with the payload to process, or {ok:false, reason}. Pure: no state is written.
function authenticate_(outer, auth, env, nowMs) {
  const proof = outer && Object.prototype.hasOwnProperty.call(outer, "tdxAuth") ? outer.tdxAuth : undefined;
  if (proof === undefined) return { ok: false, reason: "missing" };
  if (!proof || typeof proof !== "object" || proof.v !== 1 || typeof proof.payload !== "string" ||
      !/^\d{9,11}$/.test(String(proof.ts)) || !/^[A-Za-z0-9-]{16,64}$/.test(String(proof.nonce || "")) ||
      !/^[0-9a-f]{64}$/.test(String(proof.sig || ""))) return { ok: false, reason: "malformed" };
  const ts = Number(proof.ts);
  if (Math.abs(nowMs / 1000 - ts) > AUTH_WINDOW_SECONDS) return { ok: false, reason: "expired" };
  const message = "tdx-receiver-v1\n" + env + "\n" + ts + "\n" + proof.nonce + "\n" + proof.payload;
  const expected = hex_(Utilities.computeHmacSha256Signature(message, auth.secret, Utilities.Charset.UTF_8));
  if (!sameHex_(expected, proof.sig)) return { ok: false, reason: "bad_signature" };
  let body;
  try { body = JSON.parse(proof.payload); } catch (e) { return { ok: false, reason: "bad_payload" }; }
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false, reason: "bad_payload" };
  return { ok: true, body: body, nonce: String(proof.nonce), signed: true };
}
function refuse_(reason) {
  console.warn("Receiver refused an unauthenticated request: " + reason);
  return ContentService.createTextOutput(JSON.stringify({ success: false, error: "unauthorized" }))
    .setMimeType(ContentService.MimeType.JSON);
}

// The one tab this deployment may write to, after checking that it exists and carries the v4 headers.
function targetSheet_() {
  const cfg = receiverConfig_();
  let ss = null;
  try { ss = cfg.spreadsheetId ? SpreadsheetApp.openById(cfg.spreadsheetId) : SpreadsheetApp.getActiveSpreadsheet(); }
  catch (e) { throw configError_("spreadsheet cannot be opened"); }
  if (!ss) throw configError_("no spreadsheet: set TARGET_SPREADSHEET_ID for a standalone script");
  const sheet = ss.getSheetByName(cfg.tab);
  if (!sheet) throw configError_("tab " + cfg.tab + " does not exist");
  if (sheet.getName && sheet.getName() !== cfg.tab) throw configError_("tab name mismatch");
  let header;
  try { header = sheet.getRange(1, 1, 1, INTEGRATION_STATUS_COLUMN).getValues()[0]; }
  catch (e) { throw configError_("tab " + cfg.tab + " has fewer than " + INTEGRATION_STATUS_COLUMN + " columns"); }
  for (const [col, re] of REQUIRED_HEADERS) {
    if (!re.test(String(header[col - 1] || "").trim())) throw configError_("tab " + cfg.tab + " header " + col + " is not the v4 header");
  }
  return sheet;
}
function receiverEnv_() {
  return receiverConfig_().env;
}
function notifyTo_() {
  return receiverConfig_().notifyTo;
}
// Run from the editor after setting the script properties: reports what this deployment would write to.
function checkReceiverConfig() {
  try {
    const cfg = receiverConfig_();
    const sheet = targetSheet_();
    const auth = authConfig_();
    const report = { ok: true, env: cfg.env, tab: cfg.tab, standalone: !!cfg.spreadsheetId, rows: sheet.getLastRow() - 1,
      authMode: auth.mode, signingSecretSet: true,
      notifyTo: cfg.notifyTo.replace(/^(.).*(@.*)$/, "$1***$2") };
    console.log("Receiver configuration OK: " + JSON.stringify(report));
    return report;
  } catch (e) {
    console.error("Receiver configuration REFUSED: " + e.message);
    return { ok: false, reason: e.message };
  }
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

// QA classification never comes from UTM parameters or the email address: anyone can set those, and a
// genuine enquiry must never be suppressed by them. Every staging request is QA. In production a lead is QA
// only when the website's server marked it after verifying the operator's QA key (qaClass "verified"), and only
// in a signed request (unsigned requests are refused before this point).
// A stored row keeps the classification in the intake column (Y) for later notification retries.
function isQaLead_(body) {
  return receiverEnv_() === "staging" || String((body || {}).qaClass || "") === "verified";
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
    let sheet;
    try { sheet = targetSheet_(); } catch (configFailure) {
      console.error("Receiver refused the request (fail-closed): " + configFailure.message);
      return ContentService.createTextOutput(JSON.stringify({ success: false, error: "receiver_not_configured" }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    let auth;
    try { auth = authConfig_(); } catch (configFailure) {
      console.error("Receiver refused the request (fail-closed): " + configFailure.message);
      return ContentService.createTextOutput(JSON.stringify({ success: false, error: "receiver_not_configured" }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    let outer;
    try { outer = e && e.postData && e.postData.contents ? JSON.parse(e.postData.contents) : {}; }
    catch (parseError) { return refuse_("malformed"); }
    if (!outer || typeof outer !== "object" || Array.isArray(outer)) return refuse_("malformed");
    const verdict = authenticate_(outer, auth, receiverEnv_(), Date.now());
    if (!verdict.ok) return refuse_(verdict.reason);
    const body = verdict.body;
    if (body.funnelType === "scale_pdf_v1" && verdict.signed) return processScale_(body);
    const answers = body.answers || {};
    const utm = body.utm || {};
    const now = new Date();
    const isSnapshot = body.funnelType === "ai_visibility" && answers.enquiryType === "free_snapshot";
    let intake = "", due = "";
    // Serialise capacity check + append so two requests cannot both take the last slot.
    locked = lock.tryLock(10000);
    if (!locked) throw new Error("Receiver busy");
    // Replay guard, under the lock so two copies of one request cannot both pass. A legitimate retry is
    // re-signed with a new nonce and is then de-duplicated by its request id below.
    if (verdict.nonce) {
      const cache = CacheService.getScriptCache();
      if (cache.get("nonce:" + verdict.nonce)) { lock.releaseLock(); locked = false; return refuse_("replay"); }
      cache.put("nonce:" + verdict.nonce, "1", AUTH_NONCE_TTL_SECONDS);
    }
    const requestId = validRequestId_(body.requestId) ? String(body.requestId) : "";
    if (requestId && requestAlreadyStored_(sheet, requestId)) {
      lock.releaseLock(); locked = false;
      return ContentService.createTextOutput(JSON.stringify({ success: true, duplicate: true, message: "Lead already stored" }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    // Durable replay key for a signed request without a request id ("n:" cannot collide with a request id).
    const replayKey = requestId ? "" : "n:" + verdict.nonce;
    if (replayKey && requestAlreadyStored_(sheet, replayKey)) { lock.releaseLock(); locked = false; return refuse_("replay"); }
    const qa = isQaLead_(body);
    if (!isSnapshot && qa) intake = "qa";
    if (isSnapshot) {
      if (qa) intake = "qa";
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
      requestId || replayKey,                       // AG Request ID (v4), or the durable replay key
      "pending",                                    // AH Notification status (v4)
      String(body.formType || ""),                  // AI Form type (v4)
      String(body.integrationStatus || "").replace(/[^A-Za-z0-9_:-]/g, "").slice(0, 60) // AJ Integration status (v4)
    ];
    sheet.appendRow(row);
    const rowIndex = sheet.getLastRow();           // read under the lock: this request's row
    CacheService.getScriptCache().put("rid:" + (requestId || replayKey), "1", REQUEST_ID_CACHE_SECONDS);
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
  const qa = isQaLead_(body) || body.intakeStatus_ === "qa";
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
  let sheet;
  try { sheet = targetSheet_(); } catch (configFailure) {
    console.error("Notification reconciliation refused (fail-closed): " + configFailure.message);
    return { checked: 0, sent: 0, failed: 0, dead: 0, refused: configFailure.message };
  }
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
// In the existing receiver project. Dispatch only after successful v4 authentication.
function scaleReply_(state,id) {
  return ContentService.createTextOutput(JSON.stringify({scale:state,id:id||''})).setMimeType(ContentService.MimeType.JSON);
}
function scaleTab_(){
  if(receiverEnv_()!=='production')throw Error('Isolation');
  const tab=targetSheet_().getParent().getSheetByName('SCALE Leads');
  const headers=["Request ID","Received UTC","Email","Business","Priority","Score /100","Strategy","Acquisition","Automation","Leverage","Expansion","Consent","Send","PDF status","Updated UTC","Source"];
  if(!tab||tab.getRange(1,1,1,16).getValues()[0].join('|')!==headers.join('|'))throw Error('Check SCALE headers');
  return tab;
}
function doGet(e){
  try{
    if(e.parameter.scale==='ready'){authConfig_();scaleTab_();return scaleReply_('scale_pdf_v1');}
  }catch(ignore){}
  return scaleReply_('unavailable');
}
function processScale_(p){
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(8000))return scaleReply_('limited');
  try{
    const tab=scaleTab_();
    if(p.permission!=='one_pdf_only'||!/^scale-[a-f0-9]{64}$/.test(p.requestId)||!/^[a-z0-9][a-z0-9._%+-]*@[a-z0-9.-]+\.[a-z]+$/.test(p.email)||!/^JVBERi0/.test(p.pdf)||p.pdf.length>65000||!Array.isArray(p.scores)||p.scores.length!==5)return scaleReply_('invalid');
    const rows=tab.getLastRow()-1;
    const data=rows?tab.getRange(2,1,rows,14).getValues():[];
    const today=new Date().toISOString().slice(0,10);
    let count=0;
    for(let j=data.length-1;j>=0;j--){
      const r=data[j];
      if(r[0]===p.requestId)return scaleReply_(r[13]==='SENT'?'sent':'review',p.requestId);
      if(r[1]&&new Date(r[1]).toISOString().slice(0,10)===today){
        count++;
        if(String(r[2]).toLowerCase()===p.email)return scaleReply_('limited');
      }
    }
    if(count>=50)return scaleReply_('limited');
    const row=rows+2;
    const company=String(p.business||'').replace(/[\r\n\t]/g,' ').trim().slice(0,70);
    const clean=/^[=+@-]/.test(company)?"'"+company:company;
    const stamp=new Date().toISOString();
    tab.getRange(row,1,1,16).setValues([[p.requestId,stamp,p.email,clean,p.goal,p.total].concat(p.scores,['One PDF only v1','NO','PENDING',stamp,'/scale'])]);
    SpreadsheetApp.flush();
    const status=s=>{tab.getRange(row,14,1,2).setValues([[s,new Date().toISOString()]]);SpreadsheetApp.flush();};
    if(MailApp.getRemainingDailyQuota()<2){status('QUOTA HOLD');return scaleReply_('limited');}
    try{
      const attachment=Utilities.newBlob(Utilities.base64Decode(p.pdf),'application/pdf','TDX_SCALE_Growth_Report.pdf');
      MailApp.sendEmail({to:p.email,subject:'Your TDX SCALE growth report',name:'Technocrats Digimate',body:'Your TDX SCALE score is '+p.total+'/100. Your personalised action plan is attached.\n\nReview it with Gautam Punj at https://calendly.com/punj-sunny/new-meeting\n\nYou requested this one-time report. You have not been subscribed to marketing.',attachments:[attachment]});
    }catch(ignore){status('CHECK DELIVERY');return scaleReply_('review');}
    status('SENT');
    return scaleReply_('sent',p.requestId);
  }catch(ignore){return scaleReply_('review');}
  finally{lock.releaseLock();}
}
