"use client";

import { getStoredUtmParameters, hasTrackingConsent } from "@/lib/tracking";

/**
 * TDX 2.0 measurement. Consent-gated exactly like lib/tracking.ts (nothing is pushed before the
 * visitor accepts analytics). Events go to window.dataLayer only; GTM decides destinations.
 * Event catalogue: docs/tdx-2/ANALYTICS.md.
 */
export type TdxEvent =
  | "tdx_cta_click"
  | "tdx_enquiry_start"
  | "tdx_enquiry_step"
  | "tdx_enquiry_submit"
  | "tdx_enquiry_error"
  | "tdx_calculator_use"
  | "tdx_calculator_currency"
  | "tdx_calculator_complete"
  | "tdx_finder_complete"
  | "tdx_demo_run"
  | "tdx_booking_click";

type Props = Record<string, string | number | boolean | undefined>;

export function tdxTrack(event: TdxEvent, props: Props = {}) {
  if (typeof window === "undefined" || !hasTrackingConsent()) return false;
  const w = window as Window & { dataLayer?: Record<string, unknown>[] };
  w.dataLayer = w.dataLayer || [];
  w.dataLayer.push({ event, page_path: window.location.pathname, ...props });
  return true;
}

type TrackedWindow = Window & {
  dataLayer?: Record<string, unknown>[];
  fbq?: (...args: unknown[]) => void;
};

/**
 * Consented TDX enquiry conversion. Mirrors lib/tracking.ts trackLeadSubmitted("growth") (same
 * `lead_submitted` dataLayer event, payload and Pixel calls) and adds `event_id`/`eventID`, the id the
 * server also sends to Meta CAPI, so the browser and server Lead events deduplicate to one conversion.
 */
export function tdxTrackLead(eventId: string, pixel: "default" | "handledByCaller" = "default") {
  if (typeof window === "undefined" || !hasTrackingConsent()) return false;
  const w = window as TrackedWindow;
  const payload: Record<string, string> = {};
  const raw: Record<string, string | undefined> = {
    ...getStoredUtmParameters(),
    pagePath: window.location.pathname,
    timestamp: new Date().toISOString(),
    funnelType: "growth",
    event_id: eventId,
  };
  for (const [k, v] of Object.entries(raw)) if (v !== undefined && v !== "") payload[k] = v;
  w.dataLayer = w.dataLayer || [];
  w.dataLayer.push({ event: "lead_submitted", ...payload });
  if (pixel === "default" && w.fbq && process.env.NEXT_PUBLIC_META_PIXEL_ID) {
    w.fbq("trackCustom", "LeadSubmitted", payload);
    w.fbq("track", "Lead", { value: 0, currency: "INR" }, { eventID: eventId });
  }
  return true;
}
