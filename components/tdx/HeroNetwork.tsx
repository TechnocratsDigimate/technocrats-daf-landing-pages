"use client";

import { useEffect, useRef, useState } from "react";

// Original "growth engine" visual: six capabilities feed signal into a revenue core.
// Pure SVG + SMIL (no library). Paused off-screen and static for reduced motion.
const C = 300; // centre of the 600x600 viewBox
const NODES = [
  { id: "ads", label: "Ads", a: -90, r: 228, tone: "#FF413D" },
  { id: "content", label: "Content", a: -30, r: 228, tone: "#E9C79B" },
  { id: "agents", label: "AI agents", a: 30, r: 228, tone: "#9CC3FF" },
  { id: "crm", label: "CRM", a: 90, r: 228, tone: "#9CC3FF" },
  { id: "analytics", label: "Analytics", a: 150, r: 228, tone: "#D1D9E3" },
  { id: "acq", label: "Acquisition", a: 210, r: 228, tone: "#FF413D" },
];
const pos = (a: number, r: number) => [C + r * Math.cos((a * Math.PI) / 180), C + r * Math.sin((a * Math.PI) / 180)] as const;

export function HeroNetwork() {
  const svgRef = useRef<SVGSVGElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  // Particles mount only once the page is idle, so first paint is a static frame (protects LCP and TBT).
  const [live, setLive] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const start = () => setLive(true);
    const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    let id = 0;
    const kick = () => (ric ? (id = ric(start, { timeout: 2500 })) : (id = window.setTimeout(start, 1200)));
    if (document.readyState === "complete") kick();
    else window.addEventListener("load", kick, { once: true });
    return () => {
      window.removeEventListener("load", kick);
      window.clearTimeout(id);
    };
  }, []);

  useEffect(() => {
    const svg = svgRef.current;
    const wrap = wrapRef.current;
    if (!svg || !wrap) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      svg.pauseAnimations();
      return;
    }
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? svg.unpauseAnimations() : svg.pauseAnimations()));
    io.observe(svg);

    // Cursor depth: layers drift by different amounts. Fine pointers only.
    let raf = 0;
    const fine = window.matchMedia("(pointer: fine)").matches;
    const onMove = (ev: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = wrap.getBoundingClientRect();
        const x = (ev.clientX - (r.left + r.width / 2)) / r.width;
        const y = (ev.clientY - (r.top + r.height / 2)) / r.height;
        wrap.style.setProperty("--px", x.toFixed(3));
        wrap.style.setProperty("--py", y.toFixed(3));
      });
    };
    if (fine) window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  const layer = (depth: number) => ({ transform: `translate3d(calc(var(--px,0) * ${depth}px), calc(var(--py,0) * ${depth}px), 0)`, transition: "transform 600ms cubic-bezier(.16,1,.3,1)" });

  return (
    <div aria-hidden="true" className="relative aspect-square w-full" ref={wrapRef}>
      <svg className="absolute inset-0 h-full w-full overflow-visible" ref={svgRef} viewBox="0 0 600 600">
        <defs>
          <radialGradient id="core-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FF413D" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#FF413D" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="spoke" x1="0" x2="1">
            <stop offset="0" stopColor="#D1D9E3" stopOpacity="0.05" />
            <stop offset="1" stopColor="#D1D9E3" stopOpacity="0.35" />
          </linearGradient>
        </defs>

        {/* Orbit rings (slow rotation, decorative ticks) */}
        <g style={layer(-10)}>
          <g className="net-orbit">
            <circle cx={C} cy={C} fill="none" r="276" stroke="#232E3C" strokeDasharray="1 7" />
          </g>
          <circle cx={C} cy={C} fill="none" r="228" stroke="#232E3C" />
          <g className="net-orbit rev">
            <circle cx={C} cy={C} fill="none" r="150" stroke="#232E3C" strokeDasharray="40 14 4 14" />
          </g>
          <circle cx={C} cy={C} fill="none" r="84" stroke="#2c3949" />
        </g>

        {/* Spokes, cross-links and travelling signal */}
        <g style={layer(6)}>
          {NODES.map((n, i) => {
            const [x, y] = pos(n.a, n.r);
            const next = NODES[(i + 1) % NODES.length];
            const [nx, ny] = pos(next.a, next.r);
            const path = `M${x.toFixed(1)},${y.toFixed(1)} L${C},${C}`;
            return (
              <g key={n.id}>
                <path d={`M${x.toFixed(1)},${y.toFixed(1)} Q${C},${C} ${nx.toFixed(1)},${ny.toFixed(1)}`} fill="none" stroke="#1E2835" />
                <line stroke="url(#spoke)" x1={x} x2={C} y1={y} y2={C} />
                {live && [0, 1].map((k) => (
                  <circle fill={n.tone} key={k} r={k ? 2 : 3}>
                    <animateMotion begin={`${(i * 0.45 + k * 1.3).toFixed(2)}s`} dur={`${(2.4 + (i % 3) * 0.35).toFixed(2)}s`} keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines="0.5 0 0.2 1" path={path} repeatCount="indefinite" />
                    <animate attributeName="opacity" begin={`${(i * 0.45 + k * 1.3).toFixed(2)}s`} dur={`${(2.4 + (i % 3) * 0.35).toFixed(2)}s`} repeatCount="indefinite" values="0;1;1;0" keyTimes="0;0.15;0.85;1" />
                  </circle>
                ))}
              </g>
            );
          })}
        </g>

        {/* Core */}
        <g style={layer(14)}>
          <circle cx={C} cy={C} fill="url(#core-glow)" r="130" />
          <circle className="net-pulse" cx={C} cy={C} fill="none" r="58" stroke="#FF413D" strokeWidth="1.2" />
          <circle cx={C} cy={C} fill="#FF413D" r="58" />
          <text className="t-mono" fill="#05080D" fontSize="12.5" fontWeight="600" letterSpacing="2" textAnchor="middle" x={C} y={C - 2}>REVENUE</text>
          <text className="t-mono" fill="#05080D" fillOpacity="0.7" fontSize="9.5" letterSpacing="1.5" textAnchor="middle" x={C} y={C + 15}>OUTCOME</text>
        </g>

        {/* Nodes */}
        <g style={layer(22)}>
          {NODES.map((n) => {
            const [x, y] = pos(n.a, n.r);
            const right = x > C + 10;
            const left = x < C - 10;
            const anchor = right ? "start" : left ? "end" : "middle";
            const lx = right ? x + 18 : left ? x - 18 : x;
            const ly = y < C - 10 ? y - 18 : y > C + 10 ? y + 28 : y + 4;
            return (
              <g key={n.id}>
                <circle cx={x} cy={y} fill="#05080D" r="11" stroke={n.tone} strokeWidth="1.5" />
                <circle cx={x} cy={y} fill={n.tone} r="4" />
                <text className="t-mono" fill="#F3F1EC" fontSize="13" letterSpacing="1.6" textAnchor={anchor} x={lx} y={ly}>
                  {n.label.toUpperCase()}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
