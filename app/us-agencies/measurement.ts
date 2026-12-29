import { hasTrackingConsent } from "@/lib/tracking";
import { tdxTrackLead, type TdxEvent } from "@/lib/site/analytics";
import type { Offer } from "./offers";

type Tags = Window & { dataLayer?: unknown[]; fbq?: (...args: unknown[]) => void };

function production() {
  return document.documentElement.dataset.trackingMode === "production" && hasTrackingConsent();
}

// GTM v7 already maps lead_submitted to GA4 generate_lead. Do not send it a second time.
// Push the extra steps as Google tag commands without form contents or identifiers.
export function agencyStep(name: TdxEvent, offer: Offer, action: string) {
  if (!production()) return;
  const tags = window as Tags;
  function command(...args: unknown[]) {
    void args;
    tags.dataLayer?.push(arguments);
  }
  command("event", name, { send_to: "G-BJE9N4D6Q2", form_name: "agency_" + offer, action });
  if (name === "tdx_booking_click") tags.fbq?.("trackCustom", "AgencyBookingClick", { offer });
}

export function agencyLead(eventId: string, offer: Offer) {
  const tags = window as Tags;
  const pixelHandled = tags.fbq && process.env.NEXT_PUBLIC_META_PIXEL_ID;
  if (!tdxTrackLead(eventId) || pixelHandled || !production()) return;
  // The site also supports a GTM-loaded Pixel without a build-time pixel variable.
  // Wait briefly for its queue, then rely on server delivery if it is unavailable.
  function send(tries: number) {
    if (!production()) return;
    if (tags.fbq) tags.fbq("track", "Lead", { content_name: offer }, { eventID: eventId });
    else if (tries > 0) window.setTimeout(() => send(tries - 1), 250);
  }
  send(20);
}
