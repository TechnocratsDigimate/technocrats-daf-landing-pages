"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { tdxTrack } from "@/lib/site/analytics";

/** Site-wide progressive enhancement: scroll reveals and CTA click measurement. */
export function Behaviours() {
  const pathname = usePathname();

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !("IntersectionObserver" in window)) return;
    const root = document.documentElement;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    const els = Array.from(document.querySelectorAll<HTMLElement>(".tdx [data-reveal]"));
    const vh = window.innerHeight;
    for (const el of els) {
      // Never hide what is already on screen: avoids a flash and protects LCP.
      if (el.getBoundingClientRect().top < vh * 0.92) el.classList.add("is-in");
      else io.observe(el);
    }
    root.classList.add("rv-armed");
    return () => io.disconnect();
  }, [pathname]);

  // Decorative loops (marquee, orbits, flows) start only after load + idle; first paint stays static.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.documentElement;
    const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const go = () => root.classList.add("tdx-live");
    const kick = () => (ric ? ric(go, { timeout: 2500 }) : window.setTimeout(go, 1200));
    if (document.readyState === "complete") kick();
    else window.addEventListener("load", kick, { once: true });
    return () => window.removeEventListener("load", kick);
  }, []);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      const el = (event.target as HTMLElement | null)?.closest<HTMLElement>("[data-cta-id]");
      if (!el) return;
      tdxTrack("tdx_cta_click", { cta_id: el.dataset.ctaId, cta_text: (el.textContent || "").trim().slice(0, 60) });
    }
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return null;
}
