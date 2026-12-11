"use client";

import { useEffect, useRef, useState } from "react";

const STAGES = [
  { k: "Traffic", leak: "Broad targeting buys clicks, not buyers.", fix: "Intent-led Meta and Google structure with clean audience signals.", signal: "Qualified click" },
  { k: "Landing page", leak: "The page breaks the ad's promise.", fix: "Message-matched pages built to load fast and convert on mobile.", signal: "Engaged visit" },
  { k: "Lead", leak: "Forms capture contacts, not intent.", fix: "Short forms with progressive qualification and spam protection.", signal: "Qualified lead" },
  { k: "CRM", leak: "Leads land in inboxes with no context.", fix: "Every lead routed with source, campaign and answers attached.", signal: "Attributed record" },
  { k: "Follow-up", leak: "The first reply arrives too late.", fix: "Instant acknowledgement and structured WhatsApp/email follow-up.", signal: "Conversation" },
  { k: "Sales", leak: "Ad platforms never learn what sold.", fix: "Offline outcomes fed back so campaigns optimise for revenue.", signal: "Revenue signal" },
];

export function FunnelFlow() {
  const [i, setI] = useState(0);
  const [auto, setAuto] = useState(true);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!auto || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let visible = false;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0.3 });
    if (ref.current) io.observe(ref.current);
    const t = window.setInterval(() => visible && setI((x) => (x + 1) % STAGES.length), 2600);
    return () => {
      io.disconnect();
      window.clearInterval(t);
    };
  }, [auto]);

  const s = STAGES[i];
  const pct = (i / (STAGES.length - 1)) * 100;

  return (
    <div ref={ref}>
      <div className="relative">
        <div aria-hidden="true" className="absolute left-0 right-0 top-[22px] hidden h-px bg-tdx-ink/15 md:block" />
        <div aria-hidden="true" className="absolute left-0 top-[22px] hidden h-px bg-tdx-signal-ink transition-[width] duration-700 ease-out md:block" style={{ width: `${pct}%` }} />
        <ol className="relative grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6 md:gap-0">
          {STAGES.map((x, n) => (
            <li key={x.k}>
              <button
                aria-pressed={n === i}
                className="group flex w-full flex-col items-start gap-3 rounded-xl p-2 text-left md:items-center md:text-center"
                onClick={() => {
                  setAuto(false);
                  setI(n);
                }}
                type="button"
              >
                <span className={`stage relative grid h-11 w-11 place-items-center rounded-full border text-[13px] t-mono ${n <= i ? "border-tdx-signal-ink bg-tdx-signal-ink text-white" : "border-tdx-ink/20 bg-tdx-paper text-tdx-stone group-hover:border-tdx-ink/50"}`}>
                  {String(n + 1).padStart(2, "0")}
                  {n === i && <span aria-hidden="true" className="net-pulse absolute inset-0 rounded-full border border-tdx-signal-ink" />}
                </span>
                <span className={`text-[15px] font-semibold tracking-[-0.015em] ${n === i ? "text-tdx-ink" : "text-tdx-stone"}`}>{x.k}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>

      <div aria-live="polite" className="mt-10 grid gap-px overflow-hidden rounded-[24px] border border-tdx-ink/15 bg-tdx-ink/15 md:grid-cols-3" key={s.k}>
        <div className="bg-tdx-paper p-6 md:p-8">
          <p className="t-kicker text-tdx-stone">Where it leaks</p>
          <p className="mt-3 text-[19px] font-medium leading-snug tracking-[-0.02em]">{s.leak}</p>
        </div>
        <div className="bg-tdx-paper p-6 md:p-8">
          <p className="t-kicker text-tdx-signal-ink">What we build</p>
          <p className="mt-3 text-[19px] font-medium leading-snug tracking-[-0.02em]">{s.fix}</p>
        </div>
        <div className="bg-tdx-ink p-6 text-tdx-paper md:p-8">
          <p className="t-kicker text-tdx-mute">Signal passed on</p>
          <p className="mt-3 flex items-center gap-3 text-[19px] font-medium tracking-[-0.02em]">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-tdx-signal" />
            {s.signal}
          </p>
        </div>
      </div>
    </div>
  );
}
