// receiver-v4: receiver-v3 plus durable request de-duplication and TDX 2.0 enquiry notifications.
// PREPARED, NOT DEPLOYED. Deploy as a new version of the existing deployment (URL must not change).
// AG (column 33) "Request ID" stores the website's requestId. A request whose id is already stored
// is acknowledged as {success:true, duplicate:true} without a second row or a second notification.
// Columns A–U keep the v2 21-column contract. V–X are existing CRM columns and are left blank here.
// New columns (add these headers to Sheet1 row 1 before deploying):
//   Y Intake status | Z Delivery due | AA Main service | AB Target market | AC Marketing consent
//   AD Fulfilment status | AE Delivered on | AF $99 audit order | AG Request ID (v4)
const SHEET_NAME = "Sheet1";
const SNAPSHOT_WEEKLY_CAPACITY = 10;     // accepted free snapshots per ISO week (Monday 00:00 UTC)
const SNAPSHOT_DELIVERY_BUSINESS_DAYS = 3;
const INTAKE_COLUMN = 25;                // Y
const REQUEST_ID_COLUMN = 33;            // AG
const REQUEST_ID_SCAN_ROWS = 5000;       // recent rows checked when the cache misses
const REQUEST_ID_CACHE_SECONDS = 21600;  // CacheService maximum (6 h)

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
      requestId                                     // AG Request ID (v4)
    ];
    sheet.appendRow(row);
    if (requestId) CacheService.getScriptCache().put("rid:" + requestId, "1", REQUEST_ID_CACHE_SECONDS);
    lock.releaseLock(); locked = false;
    body.intakeStatus_ = intake; body.deliveryDue_ = due;
    try { console.log("TDX notification status: " + notifyAiVisibilityLead_(body)); }
    catch (notificationError) { console.error("TDX notification failed after lead storage."); }
    try { console.log("TDX enquiry notification status: " + notifyTdxEnquiry_(body)); }
    catch (notificationError) { console.error("TDX notification failed after lead storage."); }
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
  if (!lock.tryLock(1000)) return 'busy';
  try {
    const properties = PropertiesService.getScriptProperties();
    const today = new Date().toISOString().slice(0, 10);
    const previous = JSON.parse(properties.getProperty('TDX_AI_NOTIFICATION_STATE') || '{}');
    const state = previous.day === today ? previous : {day: today, sent: []};
    if (state.sent.includes(body.requestId)) return 'duplicate';
    // Bound the fixed-inbox notification volume and preserve free account quota.
    if (state.sent.length >= 50 || MailApp.getRemainingDailyQuota() < 1) return 'quota_limited';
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
      to: 'gautam.punj@technocratsdigimate.com',
      subject: kind === 'free_snapshot'
        ? (body.intakeStatus_ === 'waitlist' ? 'TDX AI Visibility — Snapshot WAITLIST' : 'TDX AI Visibility — Snapshot request')
        : 'TDX AI Visibility — Strategy call request',
      body: lines.join('\n'),
      name: 'TDX Lead Notifications'
    });
    state.sent.push(body.requestId);
    properties.setProperty('TDX_AI_NOTIFICATION_STATE', JSON.stringify(state));
    return 'sent';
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
  if (!lock.tryLock(1000)) return "busy";
  try {
    const properties = PropertiesService.getScriptProperties();
    const today = new Date().toISOString().slice(0, 10);
    const previous = JSON.parse(properties.getProperty("TDX_ENQUIRY_NOTIFICATION_STATE") || "{}");
    const state = previous.day === today ? previous : { day: today, sent: [] };
    if (state.sent.includes(body.requestId)) return "duplicate";
    if (state.sent.length >= 50 || MailApp.getRemainingDailyQuota() < 1) return "quota_limited";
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
      to: "gautam.punj@technocratsdigimate.com",
      subject: (qa ? "[QA] " : "") + "TDX enquiry: " + TDX_JOURNEY_LABELS[m[1]],
      body: lines.join("\n"),
      name: "TDX Lead Notifications"
    });
    state.sent.push(body.requestId);
    properties.setProperty("TDX_ENQUIRY_NOTIFICATION_STATE", JSON.stringify(state));
    return "sent";
  } catch (error) {
    console.error("TDX enquiry notification failed; inspect receiver execution. Reference: " + body.requestId);
    return "failed";
  } finally {
    lock.releaseLock();
  }
}
