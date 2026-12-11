import { NextRequest, NextResponse } from "next/server";
import { createHash } from "crypto";
import { submitAiVisibilityLead } from "@/lib/ai-visibility-lead";
import { validatePhone, validateStepOne } from "@/lib/site/enquiry";
import { type LedgerResult, deliverOnce } from "@/lib/site/lead-ledger";
import { type Destinations, destinations, requestHost, resolveDeployEnv } from "@/lib/site/deploy-env";
import { type NewJob, drainOutbox, enqueueIntegrations } from "@/lib/site/lead-outbox";

function sha256(value: string): string {
  return createHash("sha256").update(value.trim().toLowerCase()).digest("hex");
}

// ─── GET: health / method-check ───────────────────────────────────────────────
// Browsers and uptime monitors hit this URL via GET.
// Return 405 so Hostinger's reverse proxy gets a valid HTTP response (not 503).
export async function GET(request: NextRequest) {
  // deployEnv shows which destination set this deployment resolves to (no destination ids or secrets).
  return NextResponse.json(
    { ok: false, message: "Use POST to submit leads.", deployEnv: resolveDeployEnv(requestHost(request.headers)) },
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

  return {
    submittedAt: new Date().toISOString(),
    funnelType: normalizeFunnelType(body.niche),
    name: flattenAnswer(answers.name),
    phone: flattenAnswer(answers.whatsapp),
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
  const dest = destinations(resolveDeployEnv(requestHost(request.headers)));

  // Isolated snapshot flow: validated contact consent and acknowledged routing.
  // Existing funnels continue through their unchanged handler below.
  if (body?.niche === "ai_visibility" || body?.formType === "ai_visibility_snapshot" ||
      body?.page === "ai-visibility-pilot") {
    return submitAiVisibilityLead(body, request, {
      webhookUrl: dest.webhookUrl,
      notificationEmail: dest.notificationEmail,
      sheetUrl: dest.sheetUrl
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
  const leadEventId = typeof body.eventId === "string" && /^tdx-[A-Za-z0-9-]{8,64}$/.test(body.eventId) ? body.eventId : "";
  const analyticsConsent = isTdxEnquiry && request.cookies.get("td_tracking_consent")?.value === "accepted";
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
  const payload = buildLeadPayload(isTdxEnquiry && !analyticsConsent ? { ...body, utm: undefined } : body, dest);

  // QA isolation: LEADS_QA_ISOLATION=true (never set in production) skips HubSpot and
  // Meta CAPI so test submissions reach only the configured (mock) webhook.
  const qaIsolated = process.env.LEADS_QA_ISOLATION === "true";

  function integrationJobs(): NewJob[] {
    if (qaIsolated) return [];
    const jobs: NewJob[] = [];
    // HubSpot Forms API: destination from the deployment's environment (see lib/site/deploy-env.ts).
    if (dest.hubspot) {
      const nameParts = (payload.name || "").trim().split(/\s+/);
      const hsFields: { name: string; value: string }[] = [
        { name: "firstname", value: nameParts[0] || "" },
        { name: "lastname", value: nameParts.slice(1).join(" ") || "" },
        { name: "phone", value: payload.phone || "" },
      ];
      if (payload.email) hsFields.push({ name: "email", value: payload.email });
      if (payload.city) hsFields.push({ name: "city", value: payload.city });
      jobs.push({ provider: "hubspot", env: dest.env, target: { ...dest.hubspot }, body: { fields: hsFields } });
    }
    // Meta Conversions API: server-side Lead event, only with analytics consent for TDX enquiries.
    if (dest.capi && (!isTdxEnquiry || analyticsConsent)) {
      const userData: Record<string, string> = {};
      if (payload.email) userData.em = sha256(payload.email);
      if (payload.phone) userData.ph = sha256(payload.phone.replace(/\D/g, ""));
      jobs.push({
        provider: "capi",
        env: dest.env,
        target: { pixelId: dest.capi.pixelId, ...(dest.capi.testEventCode ? { testEventCode: dest.capi.testEventCode } : {}) },
        body: {
          data: [
            {
              event_name: "Lead",
              // Same id as the browser Pixel Lead event, so Meta counts one conversion, not two.
              ...(leadEventId ? { event_id: leadEventId } : {}),
              event_time: Math.floor(Date.now() / 1000),
              action_source: "website",
              event_source_url: `https://technocratsdigimate.com${payload.pagePath || "/"}`,
              user_data: userData,
              custom_data: { niche: payload.niche, funnel_type: payload.funnelType },
            },
          ],
        },
      });
    }
    return jobs;
  }

  // Direct, unretried send: the existing behaviour for the legacy audit funnels (no event id), and the
  // fallback if the outbox directory cannot be written.
  function sendDirect(jobs: NewJob[]) {
    for (const job of jobs) {
      const url = job.provider === "hubspot"
        ? `https://api.hsforms.com/submissions/v3/integration/submit/${job.target.portalId}/${job.target.formGuid}`
        : `https://graph.facebook.com/v19.0/${job.target.pixelId}/events?access_token=${dest.capi?.token ?? ""}`;
      const body = job.provider === "capi" && job.target.testEventCode ? { ...job.body, test_event_code: job.target.testEventCode } : job.body;
      fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store" })
        .catch((err) => console.error(`[/api/leads] ${job.provider} delivery failed.`, err));
    }
  }

  // TDX enquiries: claim the event id once (durable, cross-restart) and hand delivery to the outbox, which
  // retries failed provider requests and keeps undeliverable ones for reconciliation.
  function dispatchIntegrations(): boolean {
    const jobs = integrationJobs();
    if (!leadEventId) { sendDirect(jobs); return true; }
    try {
      if (!enqueueIntegrations(leadEventId, jobs)) return false;
      void drainOutbox();
      return true;
    } catch (err) {
      console.error("[/api/leads] outbox unavailable; sending without retry.", err);
      sendDirect(jobs);
      return true;
    }
  }

  if (!isTdxEnquiry) sendDirect(integrationJobs());

  // TDX enquiries carry a client eventId: forward it as the receiver's requestId (UUID form), so the
  // receiver can de-duplicate durably, and route delivery through the idempotency ledger.
  const requestId = leadEventId.replace(/^tdx-/, "");
  const webhookPayload = isTdxEnquiry && leadEventId ? { ...payload, requestId } : payload;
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
          body: JSON.stringify(webhookPayload),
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
      } | null;
      const duplicate = acknowledgement?.duplicate === true;
      if (isTdxEnquiry) {
        if (acknowledgement?.ok === false || acknowledgement?.success === false ||
            (acknowledgement?.ok !== true && acknowledgement?.success !== true)) {
          return result(
            { ok: false, message: "We could not confirm your request. Please try again or contact us on WhatsApp." },
            { status: 502 }
          );
        }
        // With an eventId the durable claim decides: a receiver "duplicate" whose integrations were never
        // enqueued (acknowledgement lost on the first attempt) is enqueued once; later retries enqueue nothing.
        if (leadEventId || !duplicate) dispatchIntegrations();
      }

      return result({ ok: true, duplicate });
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

  const delivered = isTdxEnquiry && leadEventId ? await deliverOnce(leadEventId, deliver) : await deliver();
  return NextResponse.json(delivered.body, { status: delivered.status });
}
