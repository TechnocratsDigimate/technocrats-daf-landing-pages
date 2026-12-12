import { DEEP, Frame, INK, LINE, MIST, MUTE } from "./Frame";

// Social media: a weekly calendar strip above a content grid where every post has a job.
const A = "#F02D2B";
const DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
const PLAN = ["reel", "", "carousel", "post", "reel", "", "post"];
// Pillars: e = educate, t = trust, c = campaign
const GRID: { f: "reel" | "carousel" | "post"; p: "e" | "t" | "c" }[] = [
  { f: "reel", p: "e" }, { f: "carousel", p: "t" }, { f: "post", p: "c" },
  { f: "post", p: "t" }, { f: "reel", p: "c" }, { f: "carousel", p: "e" },
  { f: "carousel", p: "c" }, { f: "post", p: "e" }, { f: "reel", p: "t" },
];
const TONE = { e: MIST, t: "#E9C79B", c: A };

function Format({ f, x, y }: { f: string; x: number; y: number }) {
  if (f === "reel") return <path d={`M${x - 7} ${y - 9}L${x + 9} ${y}L${x - 7} ${y + 9}Z`} fill={MIST} fillOpacity="0.85" />;
  if (f === "carousel")
    return (
      <g>
        {[0, 1, 2].map((k) => (
          <circle cx={x - 10 + k * 10} cy={y} fill={MIST} fillOpacity={k === 0 ? 0.9 : 0.35} key={k} r="3" />
        ))}
      </g>
    );
  return <rect height="16" rx="3" stroke={MIST} strokeOpacity="0.7" width="16" x={x - 8} y={y - 8} />;
}

export function SocialVisual() {
  return (
    <Frame accent={A} id="sm" label="Content calendar" tag="Illustrative">
      {/* Week strip */}
      {DAYS.map((d, i) => (
        <g key={d}>
          <rect fill={DEEP} height="70" rx="10" stroke={LINE} width="62" x={60 + i * 69} y="80" />
          <text className="t-mono" fill={MUTE} fontSize="10" letterSpacing="1.2" textAnchor="middle" x={91 + i * 69} y="100">{d}</text>
          {PLAN[i] ? <Format f={PLAN[i]} x={91 + i * 69} y={126} /> : <path d={`M${84 + i * 69} 126h14`} stroke={LINE} />}
        </g>
      ))}
      <path className="dash-flow" d="M91 162V190" stroke={A} />
      <path className="dash-flow" d="M229 162V190" stroke={A} />
      <path className="dash-flow" d="M367 162V190" stroke={A} />

      {/* Content grid */}
      {GRID.map((g, i) => {
        const x = 60 + (i % 3) * 164;
        const y = 196 + Math.floor(i / 3) * 112;
        return (
          <g key={i}>
            <rect fill={i === 4 ? INK : DEEP} height="100" rx="12" stroke={i === 4 ? A : LINE} width="152" x={x} y={y} />
            <rect fill={TONE[g.p]} fillOpacity="0.9" height="4" rx="2" width="30" x={x + 14} y={y + 14} />
            <Format f={g.f} x={x + 130} y={y + 20} />
            <rect fill={MIST} fillOpacity="0.75" height="7" rx="3" width="100" x={x + 14} y={y + 52} />
            <rect fill={MIST} fillOpacity="0.28" height="6" rx="3" width="74" x={x + 14} y={y + 66} />
            <rect fill={MIST} fillOpacity="0.18" height="6" rx="3" width="88" x={x + 14} y={y + 79} />
          </g>
        );
      })}
      <circle className="net-pulse" cx="370" cy="324" r="8" stroke={A} />

      {/* Legend */}
      {[
        ["EDUCATE", MIST],
        ["BUILD TRUST", "#E9C79B"],
        ["CAMPAIGN", A],
      ].map(([t, c], i) => (
        <g key={t}>
          <rect fill={c} height="4" rx="2" width="18" x={60 + i * 150} y="548" />
          <text className="t-mono" fill={MUTE} fontSize="10.5" letterSpacing="1.3" x={86 + i * 150} y="553">{t}</text>
        </g>
      ))}
    </Frame>
  );
}
