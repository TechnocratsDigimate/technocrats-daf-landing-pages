import { hasTrackingConsent } from "@/lib/tracking";
import { tdxTrackLead, type TdxEvent } from "@/lib/site/analytics";
import type { Offer } from "./offers";
import { agencyMatch } from "@/lib/site/agency-match";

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

export function agencyLead(eventId: string, offer: Offer, email: string, name: string) {
  const tags = window as Tags;
  if (!tdxTrackLead(eventId, "handledByCaller") || !production()) return;
  const pixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID || "357870675925394";
  // GTM loads the base Pixel. Enrich its empty matching fields after acceptance.
  // Keep the hashes out of the data layer, custom event properties and storage.
  void agencyMatch(email, name).then((match) => {
    function send(tries: number) {
      if (!production()) return;
      if (!tags.fbq) {
        if (tries > 0) window.setTimeout(() => send(tries - 1), 250);
        return;
      }
      if (match) {
        try { tags.fbq("init", pixelId, match); } catch { /* Tracking can still work without matching. */ }
      }
      tags.fbq("trackSingle", pixelId, "Lead", { content_name: offer }, { eventID: eventId });
    }
    send(20);
  }).catch(() => { /* Never interrupt a confirmed lead if a tag is blocked. */ });
}
