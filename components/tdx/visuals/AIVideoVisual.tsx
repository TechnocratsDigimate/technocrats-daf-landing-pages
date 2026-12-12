import { DEEP, Frame, INK, LINE, MIST, MUTE } from "./Frame";

// AI video production: preview monitor plus an edit timeline where AI-assisted clips,
// footage, voice and captions sit together under a human playhead.
const A = "#E9C79B";
const CLIPS = [
  { x: 130, w: 70, ai: false },
  { x: 204, w: 96, ai: true },
  { x: 304, w: 58, ai: false },
  { x: 366, w: 110, ai: true },
  { x: 480, w: 54, ai: false },
];
// Deterministic waveform heights (no randomness, so server and client render identically).
const WAVE = Array.from({ length: 51 }, (_, i) => 4 + Math.abs(Math.sin(i * 0.7) * 14 + Math.sin(i * 1.9) * 6));

export function AIVideoVisual() {
  return (
    <Frame accent={A} id="av" label="Edit timeline" tag="Illustrative">
      {/* Preview monitor */}
      <rect fill={INK} height="198" rx="14" stroke={LINE} width="352" x="60" y="80" />
      <rect fill={A} fillOpacity="0.08" height="170" rx="8" width="324" x="74" y="94" />
      <path d="M74 230L180 150L260 210L310 180L398 240V256a8 8 0 0 1-8 8H82a8 8 0 0 1-8-8Z" fill={A} fillOpacity="0.16" />
      <circle cx="236" cy="168" fill={INK} r="26" stroke={A} strokeOpacity="0.8" />
      <path d="M229 156L249 168L229 180Z" fill={A} />
      <rect fill={INK} fillOpacity="0.8" height="20" rx="4" width="170" x="151" y="234" />
      <rect fill={MIST} fillOpacity="0.8" height="6" rx="3" width="140" x="166" y="241" />

      {/* Versions */}
      <text className="t-mono" fill={MUTE} fontSize="10" letterSpacing="1.4" x="432" y="96">VERSIONS</text>
      {["16:9", "9:16", "1:1", "EN", "HI", "ES"].map((v, i) => (
        <g key={v}>
          <rect fill={i === 1 || i === 4 ? INK : DEEP} height="26" rx="13" stroke={i === 1 || i === 4 ? A : LINE} width="50" x={432 + (i % 2) * 56} y={108 + Math.floor(i / 2) * 36} />
          <text className="t-mono" fill={i === 1 || i === 4 ? A : MIST} fontSize="10.5" letterSpacing="1" textAnchor="middle" x={457 + (i % 2) * 56} y={125 + Math.floor(i / 2) * 36}>{v}</text>
        </g>
      ))}
      <text className="t-mono" fill={MUTE} fontSize="9.5" letterSpacing="1.2" x="432" y="236">HUMAN REVIEW</text>
      <text className="t-mono" fill={A} fontSize="9.5" letterSpacing="1.2" x="432" y="252">EACH CUT</text>

      {/* Timeline */}
      <rect fill={DEEP} height="236" rx="14" stroke={LINE} width="480" x="60" y="300" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => (
        <g key={k}>
          <path d={`M${130 + k * 52} 316v6`} stroke={MUTE} strokeOpacity="0.5" />
          <text className="t-mono" fill={MUTE} fillOpacity="0.7" fontSize="8.5" x={126 + k * 52} y="314">{`0:${String(k * 4).padStart(2, "0")}`}</text>
        </g>
      ))}
      {["VIDEO", "VOICE", "CAPTION"].map((t, i) => (
        <text className="t-mono" fill={MUTE} fontSize="9.5" letterSpacing="1.2" key={t} x="74" y={366 + i * 60}>{t}</text>
      ))}
      {/* Video clips */}
      {CLIPS.map((c, i) => (
        <g key={i}>
          <rect fill={c.ai ? A : MIST} fillOpacity={c.ai ? 0.35 : 0.16} height="40" rx="6" stroke={c.ai ? A : MIST} strokeOpacity={c.ai ? 0.8 : 0.3} width={c.w} x={c.x} y="342" />
          {c.w >= 66 && (
            <text className="t-mono" fill={c.ai ? A : MIST} fontSize="8.5" letterSpacing="1" x={c.x + 8} y="358">{c.ai ? "AI" : "FOOTAGE"}</text>
          )}
        </g>
      ))}
      {/* Voice waveform */}
      {WAVE.map((h, i) => (
        <rect fill={MIST} fillOpacity="0.55" height={h} key={i} rx="1" width="4" x={130 + i * 8} y={420 - h / 2} />
      ))}
      {/* Captions */}
      {[130, 220, 300, 400, 470].map((x, i) => (
        <rect fill={MIST} fillOpacity="0.22" height="14" key={x} rx="3" width={[80, 70, 90, 60, 66][i]} x={x} y="473" />
      ))}
      {/* Playhead */}
      <path d="M318 326V500" stroke={A} strokeWidth="1.5" />
      <path d="M311 322h14l-7 9Z" fill={A} />
      <circle className="net-pulse" cx="318" cy="500" r="5" stroke={A} />

      {/* Legend */}
      <rect fill={A} fillOpacity="0.35" height="10" rx="2" stroke={A} width="16" x="74" y="512" />
      <text className="t-mono" fill={MUTE} fontSize="9.5" letterSpacing="1.2" x="98" y="521">AI-ASSISTED</text>
      <rect fill={MIST} fillOpacity="0.16" height="10" rx="2" stroke={MIST} strokeOpacity="0.3" width="16" x="210" y="512" />
      <text className="t-mono" fill={MUTE} fontSize="9.5" letterSpacing="1.2" x="234" y="521">YOUR FOOTAGE</text>
    </Frame>
  );
}
