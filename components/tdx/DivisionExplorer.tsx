"use client";

import Link from "next/link";
import { useState } from "react";

const DIVISIONS = [
  {
    id: "growth",
    name: "Growth",
    color: "#F02D2B",
    problem: "Ad spend rises. Qualified conversations don't.",
    outcome: "Campaigns, pages and follow-up working as one system.",
    caps: ["Meta & Google Ads", "B2B and B2C lead generation", "Landing pages & CRO", "Tracking & attribution", "CRM and lead nurturing"],
    href: "/services/performance-marketing-lead-generation",
    cta: "Explore TDX Growth",
  },
  {
    id: "intelligence",
    name: "Intelligence",
    color: "#9CC3FF",
    problem: "Buyers ask AI. Teams repeat manual work.",
    outcome: "Visible in AI answers. Hours returned to the team.",
    caps: ["AI search visibility (AEO / GEO)", "AI agents — pilot", "Marketing & sales automation — pilot", "Custom AI workflows — pilot", "TDX Automation Factory — in development"],
    href: "/ai-visibility",
    cta: "Explore TDX Intelligence",
  },
  {
    id: "creative",
    name: "Creative",
    color: "#E9C79B",
    problem: "Good offers lose to forgettable creative.",
    outcome: "Scroll-stopping ads produced at campaign speed.",
    caps: ["Ad creatives & social content", "AI-assisted video production", "Brand storytelling", "Product demonstrations", "Creative repurposing"],
    href: "/services/creative-studio",
    cta: "Explore TDX Creative",
  },
] as const;

function Glyph({ id, color }: { id: string; color: string }) {
  if (id === "growth")
    return (
      <svg aria-hidden="true" className="h-full w-full" viewBox="0 0 320 220">
        {[38, 62, 54, 88, 76, 120, 108, 150, 172].map((h, i) => (
          <rect fill={i === 8 ? color : "#1F3142"} height={h} key={i} rx="3" width="22" x={14 + i * 34} y={200 - h} />
        ))}
        <path className="dash-flow" d="M25 150 C 90 140, 140 120, 200 80 S 290 30, 305 22" fill="none" stroke={color} strokeWidth="2" />
        <circle className="net-pulse" cx="305" cy="22" fill={color} r="5" />
      </svg>
    );
  if (id === "intelligence")
    return (
      <svg aria-hidden="true" className="h-full w-full" viewBox="0 0 320 220">
        {[[40, 40], [40, 110], [40, 180], [160, 75], [160, 145], [280, 110]].map(([x, y], i, a) => (
          <g key={i}>
            {i < 3 && [3, 4].map((t) => <line key={t} stroke="#2C3949" x1={x} x2={a[t][0]} y1={y} y2={a[t][1]} />)}
            {(i === 3 || i === 4) && <line className="dash-flow" stroke={color} x1={x} x2={280} y1={y} y2={110} />}
            <circle cx={x} cy={y} fill="#040E18" r={i === 5 ? 18 : 11} stroke={color} strokeWidth="1.5" />
            {i === 5 && <circle className="net-pulse" cx={x} cy={y} fill="none" r="18" stroke={color} />}
          </g>
        ))}
      </svg>
    );
  return (
    <svg aria-hidden="true" className="h-full w-full" viewBox="0 0 320 220">
      {[0, 1, 2].map((i) => (
        <rect fill={i === 2 ? "#0C1B2A" : "#081521"} height="150" key={i} rx="12" stroke={i === 2 ? color : "#1F3142"} width="120" x={40 + i * 50} y={50 - i * 16} />
      ))}
      <rect fill={color} height="8" rx="4" width="64" x="156" y="160" />
      <rect fill="#2C3949" height="6" rx="3" width="90" x="156" y="176" />
      <path d="M196 70 l26 15 -26 15z" fill={color} />
    </svg>
  );
}

export function DivisionExplorer() {
  const [active, setActive] = useState(0);
  const d = DIVISIONS[active];
  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_1fr] lg:gap-16">
      <div aria-label="TDX divisions" className="flex flex-col" role="tablist">
        {DIVISIONS.map((x, i) => (
          <button
            aria-controls="division-panel"
            aria-selected={active === i}
            className="group flex items-baseline gap-5 border-b border-white/10 py-5 text-left transition-colors md:py-7"
            id={`division-tab-${x.id}`}
            key={x.id}
            onClick={() => setActive(i)}
            onFocus={() => setActive(i)}
            onMouseEnter={() => setActive(i)}
            role="tab"
            type="button"
          >
            <span className="t-mono w-8 text-[13px] text-tdx-mute">0{i + 1}</span>
            <span className="t-display transition-colors duration-500" style={{ color: active === i ? x.color : "rgba(245,245,245,.46)" }}>
              <span className="text-[0.5em] font-medium tracking-[-0.03em] text-tdx-mute">TDX </span>
              {x.name}
            </span>
          </button>
        ))}
      </div>

      <div aria-labelledby={`division-tab-${d.id}`} className="relative overflow-hidden rounded-[28px] border border-white/10 bg-tdx-night p-7 md:p-10" id="division-panel" key={d.id} role="tabpanel">
        <div aria-hidden="true" className="pointer-events-none absolute -right-40 -top-40 h-[26rem] w-[26rem] opacity-25" style={{ background: `radial-gradient(circle, ${d.color} 0%, transparent 62%)` }} />
        <div className="relative h-[150px] md:h-[190px]">
          <Glyph color={d.color} id={d.id} />
        </div>
        <dl className="relative mt-8 grid gap-6 sm:grid-cols-2">
          <div>
            <dt className="t-kicker text-tdx-mute">Problem</dt>
            <dd className="mt-2 text-[19px] font-medium leading-snug tracking-[-0.02em]">{d.problem}</dd>
          </div>
          <div>
            <dt className="t-kicker" style={{ color: d.color === "#F02D2B" ? "#FF5C57" : d.color }}>Outcome</dt>
            <dd className="mt-2 text-[19px] font-medium leading-snug tracking-[-0.02em]">{d.outcome}</dd>
          </div>
        </dl>
        <ul className="relative mt-7 flex flex-wrap gap-2">
          {d.caps.map((c) => (
            <li className="rounded-full border border-white/12 px-3 py-1.5 text-[13px] text-tdx-mist" key={c}>{c}</li>
          ))}
        </ul>
        <Link className="btn btn-ghost relative mt-8" data-cta-id={`division-${d.id}`} href={d.href}>
          {d.cta} <span aria-hidden="true" className="arr">→</span>
        </Link>
      </div>
    </div>
  );
}
