import { createHash } from "node:crypto";

type Options = {
  webhookUrl?: string;
  /** Builds the signed receiver body (lib/site/receiver-auth.ts); defaults to the unsigned legacy body. */
  signBody?: (payload: Record<string, unknown>) => string;
  notificationEmail?: string;
  sheetUrl?: string;
  fetcher?: typeof fetch;
  timeoutMs?: number;
  /** Consented first/last touch as JSON, stored with the answers, and its last touch as UTM values. */
  attribution?: string;
  lastTouchUtm?: Record<string, string>;
};
const roles = new Set([
  "Agency owner / founder", "Agency team / client lead",
  "Independent consultant", "In-house marketer / other", "Marketing / SEO agency",
  "Local / service business", "Ecommerce brand", "B2B / SaaS company",
  "Other business", "Business owner", "Marketing agency"
]);
const attempts = new Map<string, { count: number; expires: number }>();
const receipts = new Map<string, { fingerprint: string; accepted: boolean; expires: number }>();
const ttl = 10 * 60 * 1000;

function text(value: unknown, max: number) {
  return typeof value === "string" && value.trim().length <= max ? value.trim() : "";
}
function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
function json(body: object, status: number) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}
function websiteOrigin(value: unknown) {
  try {
    const url = new URL(text(value, 253));
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password ||
        !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/i.test(url.hostname) ||
        /\.(local|localhost|internal)$/i.test(url.hostname)) return "";
    return url.origin;
  } catch { return ""; }
}
export async function submitAiVisibilityLead(bodyValue: unknown, request: Request, options: Options) {
  const body = record(bodyValue);
  const origin = request.headers.get("origin");
  // Hosting may expose an internal URL to Next.js behind its HTTPS proxy.
  // Trust only the named production origins, the request URL, or loopback Host
  // during local verification; do not trust arbitrary forwarded-host headers.
  const requestUrl = new URL(request.url);
  const localHost = request.headers.get("host") || requestUrl.host;
  const localOrigin = /^127\.0\.0\.1:\d+$|^localhost:\d+$/.test(localHost) ? "http://" + localHost : "";
  const allowedOrigins = new Set([
    "https://technocratsdigimate.com", "https://www.technocratsdigimate.com",
    requestUrl.origin, localOrigin
  ]);
  if (!origin || !allowedOrigins.has(origin)) {
    return json({ ok: false, message: "Use the form on this website." }, 403);
  }
  const answers = record(body.answers);
  const name = text(answers.name, 100);
  const email = text(answers.email, 254);
  const website = websiteOrigin(answers.website);
  const market = text(answers.market, 160);
  const service = text(answers.service, 120);
  // Optional, separate from the required service-communication consent above.
  const marketingConsent = body.marketingConsent === true ? "marketing_email_opt_in_v1" : "not_given";
  const role = text(answers.businessType || answers.role, 60);
  const phone = text(answers.phone, 32);
  const preferredTime = text(answers.preferredTime, 160);
  const timezone = text(answers.timezone, 80);
  const isDemo = body.formType === "ai_visibility_demo";
  const enquiryType = isDemo ? "strategy_call" : "free_snapshot";
  const consentStatus = isDemo ? "demo_request_consent_v1" : "snapshot_request_consent_v1";
  let validTimezone = false;
  try { if (timezone) { new Intl.DateTimeFormat("en", { timeZone: timezone }); validTimezone = true; } } catch { /* Invalid timezone. */ }
  const requestId = text(body.requestId, 36);
  if (body.contactConsent !== true || body.consentStatus !== consentStatus ||
      body.niche !== "ai_visibility" || !["ai_visibility_snapshot", "ai_visibility_demo"].includes(String(body.formType)) ||
      !name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !website ||
      (isDemo && (preferredTime.length < 3 || !validTimezone)) ||
      (!isDemo && ((timezone !== "" && !validTimezone) || (preferredTime !== "" && preferredTime.length < 3))) ||
      (answers.phone !== undefined && answers.phone !== "" && (!phone || !/^[+()\d .-]{7,32}$/.test(phone))) ||
      ((isDemo || answers.businessType !== undefined || answers.role !== undefined) && !roles.has(role)) ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId) ||
      (answers.service !== undefined && answers.service !== "" && service.length < 2) ||
      (body.marketingConsent !== undefined && typeof body.marketingConsent !== "boolean") ||
      (answers.companyFax !== undefined && answers.companyFax !== "")) {
    return json({ ok: false, message: "Check the required details and consent." }, 400);
  }
  // Best-effort process-local abuse protection; not a distributed rate limiter.
  const now = Date.now();
  for (const [key, value] of attempts) if (value.expires <= now) attempts.delete(key);
  for (const [key, value] of receipts) if (value.expires <= now) receipts.delete(key);
  const fingerprint = createHash("sha256").update(JSON.stringify({
    name, email: email.toLowerCase(), website, role, phone, preferredTime, timezone, enquiryType, service, market
  })).digest("hex");
  const receipt = receipts.get(requestId);
  if (receipt) {
    if (receipt.fingerprint !== fingerprint) return json({ ok: false, message: "Request details changed. Please refresh and retry." }, 409);
    if (receipt.accepted) return json({ ok: true, duplicate: true, requestId }, 200);
    return json({ ok: false, message: "This request is still being confirmed. Please wait before retrying." }, 409);
  }
  const ip = (request.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
  const key = createHash("sha256").update(ip + "|" + email.toLowerCase()).digest("hex");
  const previous = attempts.get(key);
  if (previous && previous.count >= 5) return json({ ok: false, message: "Please wait before trying again." }, 429);
  if (attempts.size >= 5000 && !previous) return json({ ok: false, message: "Please try again later." }, 429);
  attempts.set(key, { count: (previous?.count || 0) + 1, expires: previous?.expires || now + ttl });
  if (!options.webhookUrl) return json({ ok: false, message: "Requests are temporarily unavailable. Please email us." }, 503);
  if (receipts.size >= 5000) return json({ ok: false, message: "Please try again later." }, 429);
  receipts.set(requestId, { fingerprint, accepted: false, expires: now + ttl });

  const utm: Record<string, string> = {};
  const suppliedUtm = record(body.utm);
  for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]) {
    const value = text(suppliedUtm[key], 100);
    if (/^[a-zA-Z0-9 _.-]{1,100}$/.test(value)) utm[key] = value;
  }
  // The consented last touch replaces what the page collected, so every form reports the same source.
  if (options.lastTouchUtm) {
    for (const key of Object.keys(utm)) delete utm[key];
    Object.assign(utm, options.lastTouchUtm);
  }
  // Preserve the existing webhook's niche/page/answers and flattened column contract.
  const cleanAnswers = {
    name, email, website, market, role, businessName: new URL(website).hostname,
    phone, preferredTime, timezone, enquiryType,
    businessType: role, location: market, service, marketingConsent,
    helpNeeded: isDemo ? "Free AI visibility strategy call — manual Google Meet confirmation" : "Free AI visibility snapshot",
    leadSource: "STEAL-001 " + enquiryType, requestId,
    contactConsent: consentStatus,
    ...(options.attribution ? { attribution: options.attribution } : {})
  };
  const payload = {
    submittedAt: new Date(now).toISOString(), requestId,
    funnelType: "ai_visibility", niche: "ai_visibility", page: "ai-visibility-pilot",
    pagePath: "/ai-visibility-pilot.html", formType: body.formType, enquiryType,
    preferredTime, timezone,
    name, email, phone, businessName: cleanAnswers.businessName,
    city: market, businessType: role, category: "AI visibility",
    leadSource: cleanAnswers.leadSource, mainProblem: cleanAnswers.helpNeeded,
    answers: cleanAnswers, allQuestionnaireAnswers: cleanAnswers,
    utm: { ...utm, source: utm.utm_source || "", medium: utm.utm_medium || "",
      campaign: utm.utm_campaign || "", content: utm.utm_content || "", term: utm.utm_term || "" },
    utmSource: utm.utm_source || "", utmMedium: utm.utm_medium || "", utmCampaign: utm.utm_campaign || "",
    utmContent: utm.utm_content || "", utmTerm: utm.utm_term || "", ...utm,
    consentStatus, consent: consentStatus,
    notificationEmail: options.notificationEmail || null, leadGoogleSheetUrl: options.sheetUrl || null
  };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 10000);
  try {
    const response = await (options.fetcher || fetch)(options.webhookUrl, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: options.signBody ? options.signBody(payload) : JSON.stringify(payload), cache: "no-store", signal: controller.signal
    });
    // HTTP 200 alone is not evidence of successful handling (e.g. login/error HTML).
    const acknowledgement = record(await response.json().catch(() => null));
    // Existing DAF receiver returns {success:true}; newer receivers use {ok:true}.
    // Both require explicit positive acknowledgement; any explicit rejection wins.
    const accepted = acknowledgement.ok !== false && acknowledgement.success !== false &&
      (acknowledgement.ok === true || acknowledgement.success === true);
    if (!response.ok || !accepted) {
      return json({ ok: false, message: "Could not confirm receipt. Please retry or email us." }, 502);
    }
    receipts.set(requestId, { fingerprint, accepted: true, expires: Date.now() + ttl });
    // receiver-v3 stores over-capacity snapshot requests and flags them as waitlisted.
    return json({ ok: true, duplicate: acknowledgement.duplicate === true, requestId,
      ...(acknowledgement.waitlist === true ? { waitlist: true } : {}) }, 200);
  } catch {
    return json({ ok: false, message: "Could not confirm receipt. Please retry or email us." }, controller.signal.aborted ? 504 : 502);
  } finally {
    clearTimeout(timeout);
    if (!receipts.get(requestId)?.accepted) receipts.delete(requestId);
  }
}
