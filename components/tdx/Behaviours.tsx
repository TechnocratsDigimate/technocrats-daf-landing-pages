"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { tdxTrack } from "@/lib/site/analytics";

/** Site-wide progressive enhancement: scroll reveals and CTA click measurement. */
export function Behaviours() {
  const pathname = usePathname();

  // TDX-QA-08: while the (shared, unmodified) consent banner is open, reserve its height at the end of
  // the page and as scroll padding, so no content or form field is permanently hidden behind it.
  useEffect(() => {
    const root = document.documentElement;
    let ro: ResizeObserver | null = null;
    const clear = () => {
      ro?.disconnect();
      ro = null;
      root.classList.remove("tdx-consent-open");
      root.style.removeProperty("--tdx-consent-h");
    };
    const sync = () => {
      const panel = document.querySelector<HTMLElement>('section[aria-labelledby="cookie-consent-title"]');
      if (!panel) return clear();
      const apply = () => {
        const gap = window.innerHeight - panel.getBoundingClientRect().top;
        root.style.setProperty("--tdx-consent-h", `${Math.max(0, Math.ceil(gap)) + 12}px`);
      };
      apply();
      root.classList.add("tdx-consent-open");
      if (!ro && "ResizeObserver" in window) {
        ro = new ResizeObserver(apply);
        ro.observe(panel);
      }
    };
    const onChange = (e: Event) => {
      const visible = (e as CustomEvent<{ visible?: boolean }>).detail?.visible;
      if (visible) window.requestAnimationFrame(sync);
      else clear();
    };
    window.addEventListener("td-consent-visibility-changed", onChange);
    window.addEventListener("resize", sync);
    sync();
    return () => {
      window.removeEventListener("td-consent-visibility-changed", onChange);
      window.removeEventListener("resize", sync);
      clear();
    };
  }, []);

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
    const start = () => {
      const els = Array.from(document.querySelectorAll<HTMLElement>(".tdx [data-reveal]"));
      const cutoff = window.innerHeight;
      // Read geometry together before changing classes so hydration does not force repeated layouts.
      const visible = els.map((el) => el.getBoundingClientRect().top < cutoff);
      els.forEach((el, index) => {
        if (visible[index]) el.classList.add("is-in");
        else io.observe(el);
      });
      root.classList.add("rv-armed");
    };
    let idle = 0;
    let timeout = 0;
    const schedule = () => {
      if (typeof window.requestIdleCallback === "function") idle = window.requestIdleCallback(start, { timeout: 2500 });
      else timeout = window.setTimeout(start, 1200);
    };
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });
    return () => {
      window.removeEventListener("load", schedule);
      if (idle) window.cancelIdleCallback(idle);
      window.clearTimeout(timeout);
      root.classList.remove("rv-armed");
      io.disconnect();
    };
  }, [pathname]);

  // Keep the page marker in sync on client-side navigation to and from legacy pages.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("tdx-site");
    return () => root.classList.remove("tdx-site", "tdx-live", "rv-armed");
  }, []);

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
