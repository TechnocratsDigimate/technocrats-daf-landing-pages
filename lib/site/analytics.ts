"use client";

import { hasTrackingConsent } from "@/lib/tracking";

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
