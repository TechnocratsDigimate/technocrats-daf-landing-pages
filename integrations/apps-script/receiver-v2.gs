const SHEET_NAME = "Sheet1";

function doPost(e) {
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);

    if (!sheet) {
      throw new Error("Sheet not found: " + SHEET_NAME);
    }

    const body = e.postData && e.postData.contents
      ? JSON.parse(e.postData.contents)
      : {};

    const answers = body.answers || {};
    const utm = body.utm || {};

    const row = [
      new Date(),
      body.funnelType || "",
      body.name || "",
      body.phone || "",
      body.email || "",
      body.businessName || "",
      body.city || "",
      body.businessType || "",
      body.niche || body.category || "",
      body.adPlatform || "",
      body.monthlyBudget || "",
      body.mainProblem || "",
      body.leadSource || "",
      JSON.stringify(answers),
      utm.utm_source || "",
      utm.utm_medium || "",
      utm.utm_campaign || "",
      utm.utm_content || "",
      utm.utm_term || "",
      body.pagePath || "",
      body.consent || ""
    ];

    sheet.appendRow(row);

    // Keep the stored-lead acknowledgement independent of notification delivery.
    try { console.log("TDX notification status: " + notifyAiVisibilityLead_(body)); }
    catch (notificationError) { console.error("TDX notification failed after lead storage."); }

    return ContentService
      .createTextOutput(JSON.stringify({
        success: true,
        message: "Lead stored successfully"
      }))
      .setMimeType(ContentService.MimeType.JSON);

  } catch (error) {
    return ContentService
      .createTextOutput(JSON.stringify({
        success: false,
        error: error.toString()
      }))
      .setMimeType(ContentService.MimeType.JSON);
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
      'Campaign: ' + clean((body.utm || {}).utm_campaign),
      'Consent: ' + expectedConsent,
      '',
      'Strategy requests are not confirmed appointments. Arrange Google Meet manually.',
      'Test enquiries marked QA / DO NOT CONTACT must not receive outreach.'
    ];
    MailApp.sendEmail({
      to: 'gautam.punj@technocratsdigimate.com',
      subject: kind === 'free_snapshot' ? 'TDX AI Visibility — Snapshot request' : 'TDX AI Visibility — Strategy call request',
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
