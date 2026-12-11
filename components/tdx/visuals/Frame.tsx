import type { ReactNode } from "react";

// Shared editorial frame for service illustrations: 600x600 panel, faint grid, mono caption.
// Server component; decorative only. Motion uses existing tdx.css classes (dash-flow, net-pulse),
// which are disabled under prefers-reduced-motion.
export const LINE = "#1F3142";
export const MIST = "#D1D9E3";
export const MUTE = "#94A1B2";
export const INK = "#040E18";
export const NIGHT = "#081521";
export const DEEP = "#0E1E2E";

export function Frame({ id, label, tag, accent, children }: { id: string; label: string; tag?: string; accent: string; children: ReactNode }) {
  return (
    <div aria-hidden="true" className="relative aspect-square w-full">
      <svg className="absolute inset-0 h-full w-full" fill="none" viewBox="0 0 600 600" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern height="40" id={`${id}-grid`} patternUnits="userSpaceOnUse" width="40">
            <path d="M40 0H0V40" stroke={MIST} strokeOpacity="0.05" />
          </pattern>
          <radialGradient cx="70%" cy="20%" id={`${id}-glow`} r="70%">
            <stop offset="0" stopColor={accent} stopOpacity="0.16" />
            <stop offset="1" stopColor={accent} stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect fill={NIGHT} height="598" rx="31" stroke={LINE} width="598" x="1" y="1" />
        <rect fill={`url(#${id}-grid)`} height="596" rx="30" width="596" x="2" y="2" />
        <rect fill={`url(#${id}-glow)`} height="596" rx="30" width="596" x="2" y="2" />
        <circle cx="40" cy="40" fill={accent} r="4" />
        <text className="t-mono" fill={MIST} fontSize="12" letterSpacing="1.8" x="54" y="44">
          {label.toUpperCase()}
        </text>
        {tag && (
          <g>
            <rect height="24" rx="12" stroke={accent} strokeOpacity="0.5" width={tag.length * 8.6 + 24} x={560 - (tag.length * 8.6 + 24)} y="28" />
            <text className="t-mono" fill={accent} fontSize="11" letterSpacing="1.4" textAnchor="middle" x={560 - (tag.length * 8.6 + 24) / 2} y="44">
              {tag.toUpperCase()}
            </text>
          </g>
        )}
        {children}
      </svg>
    </div>
  );
}
