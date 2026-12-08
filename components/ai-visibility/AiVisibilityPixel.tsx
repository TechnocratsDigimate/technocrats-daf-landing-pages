"use client";

import Script from "next/script";
import { useEffect } from "react";

type AivQueue = { push: (meta: { id: string; name: string }) => void };

/**
 * Consent-gated Meta Pixel for AI visibility education pages. The loader script sends nothing
 * to Meta until td_tracking_consent is "accepted" and never repeats a view for the same page.
 * contentId is prefixed "tdx-aiv-edu-" by the loader, keeping these visitors separate from
 * the $99 audit and workshop audiences.
 */
export function AiVisibilityPixel({ contentId, name }: { contentId: string; name: string }) {
  useEffect(() => {
    const w = window as unknown as { tdxAivQ?: AivQueue | Array<{ id: string; name: string }> };
    const queue = (w.tdxAivQ = w.tdxAivQ || []);
    queue.push({ id: contentId, name });
  }, [contentId, name]);
  return <Script id="tdx-aiv-pixel" src="/assets/ai-visibility/aiv-pixel.js?v=20261208-1" strategy="afterInteractive" />;
}
