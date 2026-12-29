import { CARD_FORM, CARD_SOURCE, cardLead, cardLimited } from "@/lib/site/visiting-card";
import { validAgencyWebsite } from "@/lib/site/agency-website";
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { emailEnabled, whatsappEnabled, sendCalculatorLink } from "@/lib/site/calculator-followup";
import { submitAiVisibilityLead } from "@/lib/ai-visibility-lead";
import { validateEmail, validatePhone, validateStepOne } from "@/lib/site/enquiry";
import { type LedgerResult, deliverOnce } from "@/lib/site/lead-ledger";
import { type Destinations, destinations, diagnosticHost, resolveDeployment } from "@/lib/site/deploy-env";
import {
  META_GRAPH_VERSION, type NewJob, OutboxUnavailable, confirmIntegrations, drainOutbox, outboxHealth, outboxStatus, stageIntegrations, withoutAttributionFields
} from "@/lib/site/lead-outbox";
import { QA_KEY_COOKIE, QA_KEY_HEADER, qaClassFor } from "@/lib/site/qa-class";
import { hubspotAttributionFields, hubspotContext, readAttribution, utmFromAttribution } from "@/lib/site/attribution";
import { capiLeadBody } from "@/lib/site/capi";
import { agencyBrief, agencyForm, agencyVisitor } from "@/lib/site/agency-crm";
import { toE164 } from "@/lib/site/phone";
import { WAITLIST_FORM, waitlistRequest } from "@/lib/site/workshop-waitlist";
import { receiverBody } from "@/lib/site/receiver-auth";
import { installReceiverDelivery } from "@/lib/site/receiver-delivery";

// Receiver jobs (the purchase log) left pending by a restart are drained by this route's GET as well.
installReceiverDelivery();

// ─── GET: health / method-check ───────────────────────────────────────────────
// Browsers and uptime monitors hit this URL via GET.
// Return 405 so Hostinger's reverse proxy gets a valid HTTP response (not 503).
// It also drives outbox recovery: an hourly GET (hPanel cron) resumes pending provider deliveries.
export async function GET(request: NextRequest) {
  // Diagnostics only: environment, the Host header as received, outbox health. No destinations or secrets.
  const resolved = resolveDeployment(request.headers);
  if (!resolved.ok) {
    return NextResponse.json({ ok: false, deployEnv: null, refused: resolved.reason, host: diagnosticHost(request.headers) }, { status: 503 });
  }
  const health = outboxHealth(resolved.env);
  const st = outboxStatus(resolved.env);
  if (health.ok) void drainOutbox(resolved.env);
  return NextResponse.json(
    {
      ok: false,
      message: "Use POST to submit leads.",
      deployEnv: resolved.env,
      host: diagnosticHost(request.headers),
      outbox: health.ok ? "ok" : `unavailable:${health.code}`,
      needsReconciliation: st.dead + st.unconfirmed.length + st.unexpanded + st.corrupt > 0,
      stagingCollisions: destinations(resolved.env).collisions,
    },
    { status: 405 }
  );
}

type LeadRequest = {
  niche?: string;
  page?: string;
  pagePath?: string;
  formType?: string;
  consentStatus?: string;
  answers?: Record<string, string | string[]>;
  utm?: Record<string, string>;
  eventId?: string;
};

function isValidLeadRequest(body: LeadRequest) {
  return Boolean(body.niche && body.page && body.answers && typeof body.answers === "object");
}

function normalizeFunnelType(niche?: string) {
  const normalized = (niche || "").toLowerCase();

  if (normalized.includes("study")) {
    return "study_abroad";
  }

  if (normalized.includes("real")) {
    return "real_estate";
  }

  return "growth";
}

function flattenAnswer(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value.join(", ");
  return value || "";
}

function buildLeadPayload(body: LeadRequest, dest: Destinations) {
  const answers = body.answers || {};
  const utm = body.utm || {};
  // Only the enquiry form asks for a country; every other form takes Indian numbers.
  const country = /^tdx_(business|agency|ai|strategic)_enquiry$/.test(body.formType || "") ? flattenAnswer(answers.location) : "India";

  return {
    submittedAt: new Date().toISOString(),
    funnelType: normalizeFunnelType(body.niche),
    name: flattenAnswer(answers.name),
    phone: toE164(flattenAnswer(answers.whatsapp), country),
    email: flattenAnswer(answers.email),
    businessName: flattenAnswer(answers.businessName),
    city: flattenAnswer(answers.location),
    businessType: flattenAnswer(answers.businessType),
    niche: body.niche || "",
    category: flattenAnswer(answers.propertyType || answers.services || answers.countries) || body.niche || "",
    adPlatform: flattenAnswer(answers.helpNeeded || answers.leadSource),
    monthlyBudget: flattenAnswer(answers.monthlyBudget),
    mainProblem: flattenAnswer(answers.biggestProblem),
    leadSource: flattenAnswer(answers.leadSource),
    propertyTypes: flattenAnswer(answers.propertyType || answers.services),
    leadSources: flattenAnswer(answers.leadSource),
    biggestProblems: flattenAnswer(answers.biggestProblem),
    currentBottlenecks: flattenAnswer(answers.helpNeeded),
    answers,
    allQuestionnaireAnswers: answers,
    utm: {
      ...utm,
      source: utm.utm_source || "",
      medium: utm.utm_medium || "",
      campaign: utm.utm_campaign || "",
      content: utm.utm_content || "",
      term: utm.utm_term || ""
    },
    utmSource: utm.utm_source || "",
    utmMedium: utm.utm_medium || "",
    utmCampaign: utm.utm_campaign || "",
    utmContent: utm.utm_content || "",
    utmTerm: utm.utm_term || "",
    utm_source: utm.utm_source || "",
    utm_medium: utm.utm_medium || "",
    utm_campaign: utm.utm_campaign || "",
    utm_content: utm.utm_content || "",
    utm_term: utm.utm_term || "",
    formType: body.formType || "",
    pagePath: body.pagePath || `/${body.page}`,
    consentStatus: body.consentStatus || "contact_consent_accepted",
    consent: body.consentStatus || "contact_consent_accepted",
    page: body.page || "",
    notificationEmail: dest.notificationEmail || null,
    leadGoogleSheetUrl: dest.sheetUrl || null
  };
}

export async function POST(request: NextRequest) {
  let body: LeadRequest;

  try {
    body = (await request.json()) as LeadRequest;
  } catch (parseError) {
    console.error("[/api/leads] Failed to parse request JSON.", parseError);
    return NextResponse.json({ ok: false, message: "Invalid request payload." }, { status: 400 });
  }

  // Destinations for this deployment: production keeps its existing ones; any other host (PR preview,
  // staging) reaches only *_STAGING destinations and never falls back to production.
  // Fail closed: a conflicting or spoofed deployment signal reaches no destination at all.
  const resolved = resolveDeployment(request.headers);
  if (!resolved.ok) {
    console.error("[/api/leads] deployment could not be resolved safely; request refused.", {
      reason: resolved.reason,
      host: diagnosticHost(request.headers),
    });
    return NextResponse.json(
      { ok: false, message: "We could not take your request right now. Please contact us on WhatsApp." },
      { status: 503 }
    );
  }
  const dest = destinations(resolved.env);
  // First/last touch from the consented first-party cookie; form senders do not need to know about it.
  const card = body?.formType === CARD_FORM;
  if (card) {
    if (cardLimited(request.headers)) {
      return NextResponse.json({ ok: false, message: "Please wait a minute before trying again." }, { status: 429 });
    }
    const clean = cardLead(body.answers);
    if (!clean || request.headers.get("sec-fetch-site") === "cross-site" ||
        !request.headers.get("content-type")?.startsWith("application/json")) {
      return NextResponse.json({ ok: false, message: "Check your name, international mobile number, email and consent." }, { status: 400 });
    }
    body = clean;
  } else if (body?.niche === CARD_SOURCE) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const attribution = card ? { status: "no_consent" as const } : readAttribution(request.cookies);
  const lastTouchUtm = utmFromAttribution(attribution);

  // Calculator access is a resource request, separate from a sales enquiry.
  // Rebuild from an allowlist so campaign figures and unsolicited contact fields never reach the CRM.
  const access = body?.formType === "tdx_calculator_access";
  const reminder = body?.formType === "tdx_calculator_reminder";
  const whatsapp = body?.formType === "tdx_calculator_whatsapp";
  const calculator = access || reminder || whatsapp;
  if (calculator) {
    const rawEmail = body.answers?.email;
    const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
    const phone = body.answers?.whatsapp;
    const validContact = whatsapp
      ? typeof phone === "string" && /^\+[1-9]\d{7,14}$/.test(phone) && body.consentStatus === "one_whatsapp_requested"
      : email.length <= 254 && !validateEmail(email) && /^[a-z0-9_][a-z0-9._%+'-]*@[a-z0-9.-]+$/.test(email)
        && (!reminder || body.consentStatus === "one_hour_reminder_requested");
    if (!validContact || typeof body.eventId !== "string" || !/^tdx-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.eventId)) {
      return NextResponse.json({ ok: false, message: "Invalid calculator request." }, { status: 400 });
    }
    if ((reminder && !emailEnabled()) || (whatsapp && !whatsappEnabled())) {
      return NextResponse.json({ ok: false, message: "This option is unavailable." }, { status: 503 });
    }
    const utm: Record<string, string> = {};
    if (request.cookies.get("td_tracking_consent")?.value === "accepted") {
      for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_content"]) {
        const value = body.utm?.[key];
        if (typeof value === "string" && /^[a-z0-9][a-z0-9 ._+%:-]{0,99}$/i.test(value)) utm[key] = value;
      }
    }
    body = {
      eventId: body.eventId, formType: body.formType,
      consentStatus: whatsapp ? "one_whatsapp_requested" : reminder ? "one_hour_reminder_requested" : "calculator_access_only",
      niche: "Qualified Inquiry Calculator", page: "qualified-inquiry-calculator", utm,
      answers: {
        ...(whatsapp ? { whatsapp: String(phone) } : { email }),
        leadSource: "Qualified Inquiry Calculator", marketingConsent: "not_given",
        requestedAt: new Date().toISOString(),
        fulfillment: whatsapp ? "whatsapp_link" : reminder ? "remind_in_one_hour" :
          emailEnabled() && body.answers?.fulfillment === "email_receipt" ? "email_receipt" : "access_only",
      },
    };
  }

  // Workshop waitlist: no payment is taken; only validated, allowlisted answers continue.
  if (body?.formType === WAITLIST_FORM) {
    const waitlist = waitlistRequest(body);
    if (!waitlist.body) return NextResponse.json({ ok: false, message: waitlist.error }, { status: 400 });
    body = waitlist.body;
  }

  // Isolated snapshot flow: validated contact consent and acknowledged routing.
  // Existing funnels continue through their unchanged handler below.
  if (body?.niche === "ai_visibility" || body?.formType === "ai_visibility_snapshot" ||
      body?.page === "ai-visibility-pilot") {
    return submitAiVisibilityLead(body, request, {
      webhookUrl: dest.webhookUrl,
      signBody: (p: Record<string, unknown>) => receiverBody(p, { env: dest.env, secret: dest.receiverSecret }),
      notificationEmail: dest.notificationEmail,
      sheetUrl: dest.sheetUrl,
      attribution: JSON.stringify(attribution),
      lastTouchUtm
    });
  }

  if (!body || !isValidLeadRequest(body)) {
    console.error("[/api/leads] Invalid lead payload — missing required fields.", {
      hasNiche: Boolean(body?.niche),
      hasPage: Boolean(body?.page),
      hasAnswers: Boolean(body?.answers),
    });
    return NextResponse.json({ ok: false, message: "Missing required lead fields." }, { status: 400 });
  }

  const isTdxEnquiry = /^tdx_(business|agency|ai|strategic)_enquiry$/.test(body.formType || "");
  const usAgency = typeof body.pagePath === "string" && /^\/us-agencies\/(white-label|growth-audit|case-study)$/.test(body.pagePath);
  if (usAgency && (body.formType !== "tdx_agency_enquiry" || body.niche !== "TDX Agency Partner" ||
      (body.pagePath === "/us-agencies/growth-audit" && !validAgencyWebsite(body.answers?.businessName)) ||
      body.answers?.offer !== body.pagePath?.split("/")[2] || body.answers?.marketingConsent !== "not_given" ||
      !["role", "need", "context", "timeline"].every(key => {
        const field = body.answers?.[key];
        return typeof field === "string" && field.trim().length > 0 && field.length <= 100;
      }))) {
    return NextResponse.json({ ok: false, message: "Please complete your agency brief." }, { status: 400 });
  }
  const leadEventId = typeof body.eventId === "string" && /^tdx-[A-Za-z0-9-]{8,64}$/.test(body.eventId) ? body.eventId : "";
  const analyticsConsent = request.cookies.get("td_tracking_consent")?.value === "accepted" && !card;
  if (isTdxEnquiry) {
    const fields = body.answers || {};
    const getText = (key: string) => typeof fields[key] === "string" ? fields[key] : "";
    const country = getText("location");
    const errors = validateStepOne({
      name: getText("name"),
      email: getText("email"),
      company: getText("businessName"),
      service: getText("businessType"),
      country,
      consent: body.consentStatus === "contact_consent_accepted",
    });
    if (Object.keys(errors).length || validatePhone(getText("whatsapp"), country)) {
      return NextResponse.json({ ok: false, message: "Check your contact details and consent, then try again." }, { status: 400 });
    }
  }
  // QA classification is decided here on the server, independent of consent (see lib/site/qa-class.ts).
  const qaClass = qaClassFor(dest.env, request.headers.get(QA_KEY_HEADER) ?? request.cookies.get(QA_KEY_COOKIE)?.value);
  const attributed = { ...body, utm: lastTouchUtm ?? ((isTdxEnquiry || body.formType === WAITLIST_FORM) && !analyticsConsent ? undefined : body.utm) };
  const leadPayload = buildLeadPayload(attributed, dest);
  // Use the existing business notification template only after card validation.
  if (card) leadPayload.formType = "tdx_business_enquiry";
  // The receiver stores answers as JSON (column N), so both touches are kept without a sheet or script change.
  leadPayload.answers = { ...leadPayload.answers, attribution: JSON.stringify(attribution) };
  const payload = qaClass ? { ...leadPayload, qaClass } : leadPayload;

  // QA isolation: LEADS_QA_ISOLATION=true (never set in production) skips HubSpot and
  // Meta CAPI so test submissions reach only the configured (mock) webhook. A verified production QA
  // submission is isolated the same way: it never reaches production HubSpot or Meta.
  const qaIsolated = process.env.LEADS_QA_ISOLATION === "true" || qaClass === "verified";
  if (usAgency) {
    payload.answers.requestedAt = new Date().toISOString();
    payload.answers.fulfillment = qaIsolated || dest.env !== "production" ? "isolated" : "agency_receipt";
  }
  if (calculator && (qaIsolated || dest.env !== "production")) payload.answers.fulfillment = "isolated";

  function integrationJobs(): NewJob[] {
    if (qaIsolated) return [];
    const jobs: NewJob[] = [];
    // HubSpot Forms API: destination from the deployment's environment (see lib/site/deploy-env.ts).
    if (dest.hubspot && !reminder && !whatsapp) {
      const nameParts = (payload.name || "").trim().split(/\s+/);
      const hsFields: { name: string; value: string }[] = [
        { name: "firstname", value: nameParts[0] || "" },
        { name: "lastname", value: nameParts.slice(1).join(" ") || "" },
        { name: "phone", value: payload.phone || "" },
      ];
      if (payload.email) hsFields.push({ name: "email", value: payload.email });
      if (payload.city) hsFields.push({ name: "city", value: payload.city });
      // An email-only request must not clear existing CRM names or phone numbers.
      // The US agency forms collect a country and no phone. Preserve existing CRM contact details.
      const fields = calculator ? hsFields.filter(field => field.name === "email")
        : usAgency ? hsFields.filter(field => field.value && field.name !== "city" && field.name !== "phone")
        : hsFields;
      const agency = usAgency && dest.env === "production" && dest.hubspot.portalId === agencyForm.portalId;
      const context = hubspotContext(payload.pagePath, attribution);
      if (agency) {
        fields.push({ name: "message", value: agencyBrief(payload.answers, eventKey.replace(/^tdx-/, "")) });
        Object.assign(context, { pageName: "US agency / " + payload.answers.offer },
          agencyVisitor(request.headers, request.cookies.get("hubspotutk")?.value, analyticsConsent));
      }
      jobs.push({ provider: "hubspot", env: dest.env, target: { ...(agency ? agencyForm : dest.hubspot) },
        body: { fields: [...fields, ...hubspotAttributionFields(attribution)], context } });
    }
    // Meta Conversions API: every funnel needs optional-tracking consent and the id its browser Pixel used.
    // Forms that share no id (the two protected funnels) stay Pixel-only, so no lead is counted twice.
    const capiBody = !card && dest.capi && (!calculator || access) ? capiLeadBody({
      consent: analyticsConsent, eventId: leadEventId, email: payload.email, phone: payload.phone,
      pagePath: payload.pagePath, niche: payload.niche, funnelType: payload.funnelType,
      userAgent: request.headers.get("user-agent"),
      fbp: request.cookies.get("_fbp")?.value, fbc: request.cookies.get("_fbc")?.value,
    }) : null;
    if (dest.capi && capiBody) {
      jobs.push({
        provider: "capi",
        env: dest.env,
        target: { pixelId: dest.capi.pixelId, ...(dest.capi.testEventCode ? { testEventCode: dest.capi.testEventCode } : {}) },
        body: capiBody,
      });
    }
    return jobs;
  }

  // Direct, unretried send: only the fallback when the outbox directory cannot be written, and only after the
  // receiver acknowledged the stored lead.
  function sendDirect(jobs: NewJob[]) {
    for (const job of jobs) {
      const url = job.provider === "hubspot"
        ? `https://api.hsforms.com/submissions/v3/integration/submit/${job.target.portalId}/${job.target.formGuid}`
        : `https://graph.facebook.com/${META_GRAPH_VERSION}/${job.target.pixelId}/events?access_token=${dest.capi?.token ?? ""}`;
      const body = job.provider === "capi" && job.target.testEventCode ? { ...job.body, test_event_code: job.target.testEventCode }
        : job.provider === "hubspot" ? withoutAttributionFields(job.body) : job.body;
      fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store" })
        .catch((err) => console.error(`[/api/leads] ${job.provider} delivery failed.`, err));
    }
  }

  // Every funnel: provider jobs are staged durably BEFORE the receiver is called and released only after the
  // receiver acknowledged the stored lead (HubSpot and Meta never receive a lead the CRM did not store).
  // Forms that send an eventId (shared with the browser Pixel) are keyed by it; the others get a
  // server key per submission. The outcome is written into the stored row (integrationStatus), so a
  // degraded outbox is never silent:
  //   "queued[:email|:phone]"       jobs staged; confirmed and sent after the receiver acknowledges
  //   "none"                        no provider applies (no consent for CAPI, QA isolation, ...)
  //   "outbox_unavailable:<code>"   storage failed: one direct, unretried attempt is made after the
  //                                 acknowledgement; the row is the reconciliation record (verify in
  //                                 HubSpot / Meta before re-sending)
  const eventKey = leadEventId || `lead-${randomUUID()}`;
  const jobs = integrationJobs();
  // HubSpot matches leads by email only. Without one, the receiver decides (under its lock, from the lead sheet)
  // whether this person, same number and same name, already has a contact. ":email" and ":phone" tell it which.
  const crmMatch = jobs.some((j) => j.provider === "hubspot") ? (payload.email ? ":email" : payload.phone ? ":phone" : "") : "";
  let integrationStatus = jobs.length ? `queued${crmMatch}` : "none";
  if (jobs.length) {
    try {
      const staged = stageIntegrations(dest.env, eventKey, jobs);
      if (staged === "refused") throw new OutboxUnavailable("REFUSED");
    } catch (err) {
      const code = err instanceof OutboxUnavailable ? err.code : "EIO";
      integrationStatus = `outbox_unavailable:${code}${crmMatch}`;
      console.error("[/api/leads] RECONCILE: outbox unavailable; provider delivery recorded in the lead row.", { eventId: eventKey, code });
    }
  }

  function dispatchIntegrations(duplicate: boolean, linked: boolean) {
    if (!jobs.length) return;
    if (!integrationStatus.startsWith("queued")) {
      // Degraded: only the request that created the row attempts delivery, so retries add nothing.
      if (!duplicate) sendDirect(linked ? jobs.filter((j) => j.provider !== "hubspot") : jobs);
      return;
    }
    try {
      if (confirmIntegrations(dest.env, eventKey, linked ? ["hubspot"] : [])) void drainOutbox(dest.env);
    } catch (err) {
      // The staged jobs stay in held/; operators see them as "unconfirmed" and confirm once the row is verified.
      console.error("[/api/leads] RECONCILE: staged lead could not be confirmed.", { eventId: eventKey, error: (err as Error).message });
    }
  }

  // The key is forwarded as the receiver's requestId, so the receiver de-duplicates durably (Request ID
  // column), and delivery goes through the idempotency ledger.
  const requestId = eventKey.replace(/^tdx-/, "");
  const webhookPayload = { ...payload, requestId, integrationStatus };
  const result = (b: Record<string, unknown>, init?: { status: number }): LedgerResult => ({ status: init?.status ?? 200, body: b });

  async function deliver(): Promise<LedgerResult> {
    if (!dest.webhookUrl) {
      console.error(
        dest.env === "production"
          ? "[/api/leads] LEAD_WEBHOOK_URL is not set. Add it to your environment variables (Hostinger → Node.js → Environment Variables)."
          : "[/api/leads] Staging deployment: LEAD_WEBHOOK_URL_STAGING is not set, so no lead is stored (production is never used from staging)."
      );
      return result(
        { ok: false, error: "LEAD_WEBHOOK_URL missing", message: "Lead webhook is not configured. Contact the site admin." },
        { status: 500 }
      );
    }

    try {
      // 10-second timeout — prevents the serverless function from hanging
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10_000);

      let webhookResponse: Response;
      try {
        webhookResponse = await fetch(dest.webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: receiverBody(webhookPayload, { env: dest.env, secret: dest.receiverSecret }),
          cache: "no-store",
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeoutId);
      }

      if (!webhookResponse.ok) {
        const webhookError = await webhookResponse.text().catch(() => "");
        console.error("[/api/leads] Webhook rejected the submission.", {
          status: webhookResponse.status,
          statusText: webhookResponse.statusText,
          response: webhookError,
          niche: body.niche,
          page: body.page,
        });
        return result(
          { ok: false, message: `Lead webhook returned ${webhookResponse.status}. Please try again or contact us on WhatsApp.` },
          { status: 502 }
        );
      }

      const acknowledgement = await webhookResponse.json().catch(() => null) as {
        ok?: boolean;
        success?: boolean;
        duplicate?: boolean;
        crm?: string;
      } | null;
      const duplicate = acknowledgement?.duplicate === true;
      // An explicit refusal (for example an unauthenticated or unconfigured receiver) is never reported to the
      // visitor as success, for any funnel: the lead was not stored, so they must be able to retry.
      if (acknowledgement?.ok === false || acknowledgement?.success === false) {
        console.error("[/api/leads] Receiver refused the submission.", { niche: body.niche, page: body.page });
        return result(
          { ok: false, message: "We could not confirm your request. Please try again or contact us on WhatsApp." },
          { status: 502 }
        );
      }
      // Persistence must be confirmed explicitly before any provider is released.
      if (acknowledgement?.ok !== true && acknowledgement?.success !== true) {
        return result(
          { ok: false, message: "We could not confirm your request. Please try again or contact us on WhatsApp." },
          { status: 502 }
        );
      }
      // The durable claim decides: a receiver "duplicate" whose integrations were never enqueued
      // (acknowledgement lost on the first attempt) is enqueued once; later retries enqueue nothing.
      // "linked": a phone-only lead whose HubSpot contact exists; a second submission would create another one.
      dispatchIntegrations(duplicate, crmMatch === ":phone" && acknowledgement?.crm === "linked");

      if (whatsapp && !duplicate && !qaIsolated && dest.env === "production") {
        const accepted = await sendCalculatorLink(payload.phone);
        if (!accepted) console.warn("[calculator] WhatsApp acceptance unconfirmed", { requestId });
        return result({ ok: true, accepted });
      }

      return result({ ok: true, duplicate, ...(calculator && qaIsolated ? { isolated: true } : {}) });
    } catch (error) {
      const isTimeout = error instanceof Error && error.name === "AbortError";
      if (isTimeout) {
        console.error("[/api/leads] Webhook timed out after 10s.", { niche: body.niche, page: body.page });
        return result(
          { ok: false, message: "The server took too long to respond. Please try again." },
          { status: 504 }
        );
      }
      console.error("[/api/leads] Unexpected error reaching webhook.", error);
      return result(
        { ok: false, message: "Could not reach the lead server. Please try again or contact us on WhatsApp." },
        { status: 502 }
      );
    }
  }

  const delivered = await deliverOnce(eventKey, deliver);
  return NextResponse.json(delivered.body, { status: delivered.status });
}
