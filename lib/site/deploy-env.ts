// Environment-specific lead destinations.
//
// Production keeps its existing destinations: the same HubSpot portal/form and Meta pixel as before,
// read from env when set, otherwise the previous built-in values. Any non-production deployment
// (Hostinger PR preview, staging, local QA) can only reach destinations named by *_STAGING variables.
// A missing staging value disables that destination; it never falls back to production.
//
// Deployment environment (fail closed):
//   - Production requires a production Host header (technocratsdigimate.com or www). No environment
//     variable can make another host production: a PR preview inherits the production variables.
//   - X-Forwarded-Host and Forwarded host= are client-controllable on Hostinger (verified on the preview:
//     a client-sent X-Forwarded-Host reached the app unchanged), so they never select an environment. If
//     present, every value must be in the same class (production / non-production) as Host; a mismatch is
//     refused.
//   - TDX_DEPLOY_ENV, if set, must be "production" or "staging" and must agree with the host. Any conflict
//     or unknown value is refused.
// A refused request is answered 503 and reaches no destination.

export type DeployEnv = "production" | "staging";

export const PRODUCTION_HOSTS = ["technocratsdigimate.com", "www.technocratsdigimate.com"];

const PROD_HUBSPOT = { portalId: "246581458", formGuid: "92e3fb71-11c2-400b-bef9-0f5b26e4637c" };
const PROD_PIXEL = "357870675925394";
const ID = /^[A-Za-z0-9-]{1,64}$/;

type Env = Record<string, string | undefined>;
type HeaderGetter = { get(name: string): string | null };

export type RefusalReason = "explicit_env_invalid" | "explicit_env_conflict" | "forwarded_host_mismatch" | "missing_host";
export type Resolution = { ok: true; env: DeployEnv } | { ok: false; reason: RefusalReason };

function hostName(value: string) {
  return value.trim().toLowerCase().replace(/:\d+$/, "");
}
const isProductionHost = (h: string) => PRODUCTION_HOSTS.includes(hostName(h));

function forwardedHosts(headers: HeaderGetter): string[] {
  const out: string[] = [];
  const xfh = headers.get("x-forwarded-host");
  if (xfh) out.push(...xfh.split(",").map((s) => s.trim()).filter(Boolean));
  const fwd = headers.get("forwarded");
  if (fwd) for (const m of fwd.matchAll(/host="?([^;,"\s]+)"?/gi)) out.push(m[1]);
  return out;
}

/** Resolves the deployment for one request. Fails closed on any ambiguity. */
export function resolveDeployment(headers: HeaderGetter, env: Env = process.env): Resolution {
  const host = headers.get("host") || "";
  if (!host.trim()) return { ok: false, reason: "missing_host" };
  const hostEnv: DeployEnv = isProductionHost(host) ? "production" : "staging";
  for (const f of forwardedHosts(headers)) {
    if ((isProductionHost(f) ? "production" : "staging") !== hostEnv) return { ok: false, reason: "forwarded_host_mismatch" };
  }
  const explicit = (env.TDX_DEPLOY_ENV || "").trim().toLowerCase();
  if (explicit) {
    if (explicit !== "production" && explicit !== "staging") return { ok: false, reason: "explicit_env_invalid" };
    if (explicit !== hostEnv) return { ok: false, reason: "explicit_env_conflict" };
  }
  return { ok: true, env: hostEnv };
}

/** Convenience for tests and diagnostics: a bare Host with no forwarding headers. Null when refused. */
export function resolveDeployEnv(host: string | null | undefined, env: Env = process.env): DeployEnv | null {
  const r = resolveDeployment({ get: (n) => (n === "host" ? host || null : null) }, env);
  return r.ok ? r.env : null;
}

export type HubSpotTarget = { portalId: string; formGuid: string };
export type CapiTarget = { pixelId: string; token: string; testEventCode?: string };
export type Destinations = {
  env: DeployEnv;
  webhookUrl?: string;
  /** Server-only HMAC key for signing receiver requests (lib/site/receiver-auth.ts). Never sent to the browser. */
  receiverSecret?: string;
  hubspot: HubSpotTarget | null;
  capi: CapiTarget | null;
  notificationEmail?: string;
  sheetUrl?: string;
  /** Staging destinations disabled because they equal a production destination (variable names only). */
  collisions: string[];
};

// A receiver signing key (lib/site/receiver-auth.ts): 32–512 characters, else treated as not configured.
// Same rule as usableSecret() there; kept local because lib/site modules share only types at runtime.
function signingSecret(v: string | undefined) {
  const s = (v || "").trim();
  return s.length >= 32 && s.length <= 512 ? s : undefined;
}

function clean(v: string | undefined) {
  const s = (v || "").trim();
  return s || undefined;
}

function normUrl(u: string | undefined) {
  if (!u) return undefined;
  try {
    const x = new URL(u);
    return `${x.protocol}//${x.host.toLowerCase()}${x.pathname.replace(/\/+$/, "")}${x.search}`;
  } catch {
    return u.trim();
  }
}

function production(env: Env): Destinations {
  const portalId = clean(env.HUBSPOT_PORTAL_ID) ?? PROD_HUBSPOT.portalId;
  const formGuid = clean(env.HUBSPOT_FORM_GUID) ?? PROD_HUBSPOT.formGuid;
  const token = clean(env.META_CAPI_ACCESS_TOKEN);
  const testEventCode = clean(env.META_CAPI_TEST_EVENT_CODE);
  return {
    env: "production",
    webhookUrl: clean(env.LEAD_WEBHOOK_URL),
    receiverSecret: signingSecret(env.LEAD_WEBHOOK_SECRET),
    hubspot: ID.test(portalId) && ID.test(formGuid) ? { portalId, formGuid } : null,
    capi: token ? { pixelId: clean(env.NEXT_PUBLIC_META_PIXEL_ID) ?? PROD_PIXEL, token, ...(testEventCode ? { testEventCode } : {}) } : null,
    notificationEmail: clean(env.NOTIFICATION_EMAIL),
    sheetUrl: clean(env.LEAD_GOOGLE_SHEET_URL),
    collisions: [],
  };
}

export function destinations(deployEnv: DeployEnv, env: Env = process.env): Destinations {
  const prod = production(env);
  if (deployEnv === "production") return prod;

  const collisions: string[] = [];
  // Effective production equivalents: env values when set, plus the built-in production ids.
  const prodPortals = new Set([PROD_HUBSPOT.portalId, prod.hubspot?.portalId].filter(Boolean));
  const prodForms = new Set([PROD_HUBSPOT.formGuid, prod.hubspot?.formGuid].filter(Boolean));
  const prodPixels = new Set([PROD_PIXEL, clean(env.NEXT_PUBLIC_META_PIXEL_ID)].filter(Boolean));
  const prodWebhooks = new Set([normUrl(prod.webhookUrl), normUrl(prod.sheetUrl)].filter(Boolean));

  let webhookUrl = clean(env.LEAD_WEBHOOK_URL_STAGING);
  if (webhookUrl && prodWebhooks.has(normUrl(webhookUrl))) { collisions.push("LEAD_WEBHOOK_URL_STAGING"); webhookUrl = undefined; }

  // Staging signs with its own key. A key equal to the production key is refused, so a staging signature can
  // never be valid for the production receiver.
  let receiverSecret = signingSecret(env.LEAD_WEBHOOK_SECRET_STAGING);
  if (receiverSecret && prod.receiverSecret && receiverSecret === prod.receiverSecret) { collisions.push("LEAD_WEBHOOK_SECRET_STAGING"); receiverSecret = undefined; }

  const portalId = clean(env.HUBSPOT_STAGING_PORTAL_ID);
  const formGuid = clean(env.HUBSPOT_STAGING_FORM_GUID);
  let hubspot: HubSpotTarget | null = portalId && formGuid && ID.test(portalId) && ID.test(formGuid) ? { portalId, formGuid } : null;
  if (hubspot && (prodPortals.has(hubspot.portalId) || prodForms.has(hubspot.formGuid))) { collisions.push("HUBSPOT_STAGING_PORTAL_ID/FORM_GUID"); hubspot = null; }

  const token = clean(env.META_CAPI_STAGING_ACCESS_TOKEN);
  const pixelId = clean(env.META_CAPI_STAGING_PIXEL_ID);
  const testEventCode = clean(env.META_CAPI_STAGING_TEST_EVENT_CODE);
  // Staging CAPI needs its own dataset, its own token and a Test Events code.
  let capi: CapiTarget | null = token && pixelId && testEventCode && ID.test(pixelId) ? { pixelId, token, testEventCode } : null;
  if (capi && (prodPixels.has(capi.pixelId) || (prod.capi !== null && prod.capi.token === capi.token))) { collisions.push("META_CAPI_STAGING_PIXEL_ID/ACCESS_TOKEN"); capi = null; }

  if (collisions.length) console.error("[deploy-env] staging destination equals a production destination; disabled", { collisions });
  return { env: "staging", webhookUrl, receiverSecret, hubspot, capi, notificationEmail: undefined, sheetUrl: undefined, collisions };
}

/** Sanitised Host header for diagnostics. */
export function diagnosticHost(headers: HeaderGetter): string {
  return (headers.get("host") || "").toLowerCase().replace(/[^a-z0-9.:-]/g, "").slice(0, 100);
}
