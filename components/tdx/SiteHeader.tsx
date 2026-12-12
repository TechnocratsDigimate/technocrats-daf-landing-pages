"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BOOK_HREF, NAV } from "@/lib/site/nav";

/** Official Technocrats Digimate logo: rendered from the unaltered public/assets/brand/wide-logo.svg
 *  (scripts/tdx-art/build-logo.mjs), because the SVG itself is 74 KB of embedded rasters. */
export function Wordmark({ label = "" }: { label?: string }) {
  return (
    <span className="flex items-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        alt={label}
        className="h-[22px] w-auto sm:h-[26px]"
        decoding="async"
        height={28}
        src="/assets/tdx/brand/td-logo-wide-28.webp"
        srcSet="/assets/tdx/brand/td-logo-wide-28.webp 1x, /assets/tdx/brand/td-logo-wide-56.webp 2x, /assets/tdx/brand/td-logo-wide-84.webp 3x"
        width={243}
      />
    </span>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState<string | null>(null);
  const [mobile, setMobile] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const mobileToggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const [prevPath, setPrevPath] = useState(pathname);
  if (pathname !== prevPath) {
    setPrevPath(pathname);
    setOpen(null);
    setMobile(false);
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (mobileToggle.current?.getAttribute("aria-expanded") === "true") mobileToggle.current.focus();
        const expanded = navRef.current?.querySelector<HTMLButtonElement>('button[aria-expanded="true"]');
        if (expanded && navRef.current?.contains(document.activeElement)) expanded.focus();
        setOpen(null);
        setMobile(false);
      }
    }
    function onDoc(e: MouseEvent) {
      if (navRef.current && !navRef.current.contains(e.target as Node)) setOpen(null);
    }
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDoc);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDoc);
    };
  }, []);

  useEffect(() => {
    if (!mobile) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobile]);

  const isActive = (href?: string) => !!href && (pathname === href || pathname.startsWith(`${href}/`));

  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${scrolled || open || mobile ? "border-b border-white/[0.07] bg-tdx-ink/[0.86] backdrop-blur-xl" : "bg-transparent"}`}>
      <div className="mx-auto flex h-[68px] max-w-[1440px] items-center justify-between gap-6 px-5 md:px-8 xl:px-12">
        <Link aria-label="Technocrats Digimate home" className="shrink-0 py-2" href="/">
          <Wordmark />
        </Link>

        <nav aria-label="Primary" className="hidden lg:block" ref={navRef}>
          <ul className="flex items-center gap-1">
            {NAV.map((group) => (
              <li className="relative" key={group.label}>
                {group.columns ? (
                  <>
                    <button
                      aria-controls={`menu-${group.label}`}
                      aria-expanded={open === group.label}
                      className={`flex h-10 items-center gap-1.5 rounded-full px-3.5 text-[14px] transition-colors ${open === group.label ? "bg-white/[0.08] text-white" : "text-tdx-mist/80 hover:text-white"}`}
                      onClick={() => setOpen(open === group.label ? null : group.label)}
                      onMouseEnter={() => setOpen(group.label)}
                      type="button"
                    >
                      {group.label}
                      <svg aria-hidden="true" className={`h-3 w-3 transition-transform duration-300 ${open === group.label ? "rotate-180" : ""}`} viewBox="0 0 12 12"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
                    </button>
                    {open === group.label && (
                      <div
                        className="absolute left-1/2 top-[calc(100%+12px)] w-max -translate-x-1/2 rounded-2xl border border-white/[0.08] bg-tdx-night p-2 shadow-[0_40px_120px_-20px_rgba(0,0,0,0.7)]"
                        id={`menu-${group.label}`}
                        onMouseLeave={() => setOpen(null)}
                      >
                        <div className="flex gap-2">
                          {group.columns.map((col) => (
                            <div className="w-[280px] rounded-xl p-3" key={col.title}>
                              <p className="t-kicker px-3 pb-2 pt-1 text-tdx-mute">{col.title}</p>
                              <ul>
                                {col.links.map((l) => (
                                  <li key={l.href}>
                                    <Link className="group block rounded-lg px-3 py-2.5 transition-colors hover:bg-white/[0.05]" href={l.href}>
                                      <span className="flex items-center gap-2 text-[14.5px] font-medium text-white">
                                        {l.label}
                                        {l.status && <span className="t-kicker rounded-full border border-tdx-ice/40 px-1.5 py-0.5 !text-[9px] text-tdx-ice">{l.status}</span>}
                                      </span>
                                      {l.note && <span className="mt-0.5 block text-[13px] text-tdx-mute">{l.note}</span>}
                                    </Link>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <Link
                    aria-current={isActive(group.href) ? "page" : undefined}
                    className={`flex h-10 items-center rounded-full px-3.5 text-[14px] transition-colors ${isActive(group.href) ? "text-white" : "text-tdx-mist/80 hover:text-white"}`}
                    href={group.href!}
                    onMouseEnter={() => setOpen(null)}
                  >
                    {group.label}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <Link className="btn btn-signal !hidden !min-h-10 !px-4 !text-[14px] sm:!inline-flex" data-cta-id="header-book-call" href={BOOK_HREF}>
            Book a strategy call
          </Link>
          <button
            aria-controls="mobile-nav"
            aria-expanded={mobile}
            aria-label={mobile ? "Close menu" : "Open menu"}
            className="grid h-11 w-11 place-items-center rounded-full border border-white/15 lg:hidden"
            onClick={() => setMobile((m) => !m)}
            ref={mobileToggle}
            type="button"
          >
            <span aria-hidden="true" className="relative block h-3 w-5">
              <span className={`absolute left-0 h-[1.5px] w-5 bg-white transition-transform duration-300 ${mobile ? "top-[5px] rotate-45" : "top-0"}`} />
              <span className={`absolute left-0 h-[1.5px] w-5 bg-white transition-transform duration-300 ${mobile ? "top-[5px] -rotate-45" : "top-[10px]"}`} />
            </span>
          </button>
        </div>
      </div>

      {mobile && (
        <nav aria-label="Mobile" className="h-[calc(100dvh-68px)] overflow-y-auto border-t border-white/[0.07] bg-tdx-ink px-5 pb-10 lg:hidden" id="mobile-nav">
          <ul className="divide-y divide-white/[0.07]">
            {NAV.map((group) => (
              <li key={group.label}>
                {group.columns ? (
                  <details className="group">
                    <summary className="flex min-h-[60px] cursor-pointer list-none items-center justify-between text-[22px] font-medium tracking-[-0.03em]">
                      {group.label}
                      <span aria-hidden="true" className="text-tdx-mute transition-transform group-open:rotate-45">+</span>
                    </summary>
                    <div className="pb-4">
                      {group.columns.map((col) => (
                        <div className="mb-3" key={col.title}>
                          <p className="t-kicker py-2 text-tdx-mute">{col.title}</p>
                          {col.links.map((l) => (
                            <Link className="flex min-h-11 items-center gap-2 text-[16px] text-tdx-mist" href={l.href} key={l.href}>
                              {l.label}
                              {l.status && <span className="t-kicker !text-[9px] text-tdx-ice">{l.status}</span>}
                            </Link>
                          ))}
                        </div>
                      ))}
                    </div>
                  </details>
                ) : (
                  <Link className="flex min-h-[60px] items-center text-[22px] font-medium tracking-[-0.03em]" href={group.href!}>
                    {group.label}
                  </Link>
                )}
              </li>
            ))}
          </ul>
          <Link className="btn btn-signal mt-8 w-full" data-cta-id="mobile-book-call" href={BOOK_HREF}>
            Book a strategy call <span className="arr" aria-hidden="true">→</span>
          </Link>
        </nav>
      )}
    </header>
  );
}
