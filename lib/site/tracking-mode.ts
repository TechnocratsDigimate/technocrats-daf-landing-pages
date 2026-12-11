// Which tracking a host may load after consent.
// Only the production hosts load the live GTM container and HubSpot tracking. Any other host
// (Hostinger PR preview, staging, localhost) loads nothing, unless a GTM environment
// (GTM → Admin → Environments) is configured through NEXT_PUBLIC_GTM_STAGING_AUTH and
// NEXT_PUBLIC_GTM_STAGING_PREVIEW: then the container version published to that environment loads
// instead of the live one, and HubSpot tracking stays off. Production behaviour is unchanged.
export type TrackingMode = "production" | "staging" | "off";

const PRODUCTION_HOSTS = new Set(["technocratsdigimate.com", "www.technocratsdigimate.com"]);

export function trackingModeFor(hostname: string, gtmAuth: string, gtmPreview: string): TrackingMode {
  if (PRODUCTION_HOSTS.has(hostname.toLowerCase())) return "production";
  return /^[A-Za-z0-9_-]{6,64}$/.test(gtmAuth) && /^env-\d{1,4}$/.test(gtmPreview) ? "staging" : "off";
}
