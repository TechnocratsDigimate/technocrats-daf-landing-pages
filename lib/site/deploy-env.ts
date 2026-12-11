// Environment-specific lead destinations.
//
// Production keeps its existing destinations: the same HubSpot portal/form and Meta pixel as before,
// read from env when set, otherwise the previous built-in values. Any non-production deployment
// (Hostinger PR preview, staging, local QA) can only reach destinations named by *_STAGING variables.
// A missing staging value disables that destination; it never falls back to production.
//
// Deployment environment, in order:
//   1. TDX_DEPLOY_ENV = "production" | "staging"   (set explicitly on each Hostinger site)
//   2. otherwise the request host: technocratsdigimate.com and www are production, anything else is staging.
// A PR preview that inherits production variables but runs on *.hostingersite.com therefore resolves to staging.

export type DeployEnv = "production" | "staging";

export const PRODUCTION_HOSTS = ["technocratsdigimate.com", "www.technocratsdigimate.com"];

const PROD_HUBSPOT = { portalId: "246581458", formGuid: "92e3fb71-11c2-400b-bef9-0f5b26e4637c" };
const PROD_PIXEL = "357870675925394";
const ID = /^[A-Za-z0-9-]{1,64}$/;

type Env = Record<string, string | undefined>;

export function resolveDeployEnv(host: string | null | undefined, env: Env = process.env): DeployEnv {
  const explicit = (env.TDX_DEPLOY_ENV || "").trim().toLowerCase();
  if (explicit === "production" || explicit === "staging") return explicit;
  const h = String(host || "").split(",")[0].trim().toLowerCase().replace(/:\d+$/, "");
  return PRODUCTION_HOSTS.includes(h) ? "production" : "staging";
}

export type HubSpotTarget = { portalId: string; formGuid: string };
export type CapiTarget = { pixelId: string; token: string; testEventCode?: string };
export type Destinations = {
  env: DeployEnv;
  webhookUrl?: string;
  hubspot: HubSpotTarget | null;
  capi: CapiTarget | null;
  notificationEmail?: string;
  sheetUrl?: string;
};

function clean(v: string | undefined) {
  const s = (v || "").trim();
  return s || undefined;
}

export function destinations(deployEnv: DeployEnv, env: Env = process.env): Destinations {
  if (deployEnv === "production") {
    const portalId = clean(env.HUBSPOT_PORTAL_ID) ?? PROD_HUBSPOT.portalId;
    const formGuid = clean(env.HUBSPOT_FORM_GUID) ?? PROD_HUBSPOT.formGuid;
    const token = clean(env.META_CAPI_ACCESS_TOKEN);
    const testEventCode = clean(env.META_CAPI_TEST_EVENT_CODE);
    return {
      env: deployEnv,
      webhookUrl: clean(env.LEAD_WEBHOOK_URL),
      hubspot: ID.test(portalId) && ID.test(formGuid) ? { portalId, formGuid } : null,
      capi: token ? { pixelId: clean(env.NEXT_PUBLIC_META_PIXEL_ID) ?? PROD_PIXEL, token, ...(testEventCode ? { testEventCode } : {}) } : null,
      notificationEmail: clean(env.NOTIFICATION_EMAIL),
      sheetUrl: clean(env.LEAD_GOOGLE_SHEET_URL),
    };
  }
  const portalId = clean(env.HUBSPOT_STAGING_PORTAL_ID);
  const formGuid = clean(env.HUBSPOT_STAGING_FORM_GUID);
  const token = clean(env.META_CAPI_STAGING_ACCESS_TOKEN);
  const pixelId = clean(env.META_CAPI_STAGING_PIXEL_ID);
  const testEventCode = clean(env.META_CAPI_STAGING_TEST_EVENT_CODE);
  return {
    env: deployEnv,
    webhookUrl: clean(env.LEAD_WEBHOOK_URL_STAGING),
    // Staging HubSpot must be a different portal from production.
    hubspot: portalId && formGuid && ID.test(portalId) && ID.test(formGuid) && portalId !== PROD_HUBSPOT.portalId ? { portalId, formGuid } : null,
    // Staging CAPI is sent only with a Test Events code, so it lands in Events Manager > Test events.
    capi: token && pixelId && testEventCode ? { pixelId, token, testEventCode } : null,
    notificationEmail: undefined,
    sheetUrl: undefined,
  };
}

/** Request host as the app sees it behind Hostinger's proxy. */
export function requestHost(headers: { get(name: string): string | null }): string {
  return headers.get("x-forwarded-host") || headers.get("host") || "";
}
