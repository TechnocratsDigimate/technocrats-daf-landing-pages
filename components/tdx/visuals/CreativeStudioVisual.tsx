import { DEEP, Frame, INK, LINE, MIST, MUTE } from "./Frame";

// Creative studio: one message, layered into placement ratios, and a storyboard strip.
const A = "#E9C79B";
const RATIOS = [
  { r: "1:1", w: 150, h: 150, x: 70, y: 150 },
  { r: "4:5", w: 140, h: 175, x: 236, y: 125 },
  { r: "9:16", w: 112, h: 200, x: 392, y: 100 },
];
const BOARD = ["Hook", "Problem", "Product", "Call to action"];

export function CreativeStudioVisual() {
  return (
    <Frame accent={A} id="cs" label="Creative set" tag="Illustrative">
      <text className="t-mono" fill={MUTE} fontSize="10" letterSpacing="1.4" x="60" y="92">ANGLE A · THREE PLACEMENTS</text>

      {/* Layered placement frames */}
      {RATIOS.map((f, i) => (
        <g key={f.r}>
          <rect fill={INK} height={f.h} rx="12" stroke={LINE} transform={`translate(8 8)`} width={f.w} x={f.x} y={f.y} />
          <rect fill={DEEP} height={f.h} rx="12" stroke={i === 2 ? A : LINE} width={f.w} x={f.x} y={f.y} />
          {/* image area */}
          <rect fill={A} fillOpacity={0.1 + i * 0.05} height={f.h * 0.52} rx="8" width={f.w - 20} x={f.x + 10} y={f.y + 10} />
          <circle cx={f.x + f.w * 0.68} cy={f.y + 10 + f.h * 0.2} fill={A} fillOpacity="0.55" r={f.w * 0.09} />
          <path d={`M${f.x + 10} ${f.y + 10 + f.h * 0.52}L${f.x + f.w * 0.4} ${f.y + f.h * 0.3}L${f.x + f.w - 10} ${f.y + 10 + f.h * 0.52}Z`} fill={A} fillOpacity="0.22" />
          <rect fill={MIST} fillOpacity="0.8" height="7" rx="3" width={f.w * 0.62} x={f.x + 10} y={f.y + f.h * 0.52 + 22} />
          <rect fill={MIST} fillOpacity="0.3" height="6" rx="3" width={f.w * 0.45} x={f.x + 10} y={f.y + f.h * 0.52 + 36} />
          <rect fill={A} height="14" rx="7" width={f.w * 0.4} x={f.x + 10} y={f.y + f.h - 26} />
          <text className="t-mono" fill={i === 2 ? A : MUTE} fontSize="10.5" letterSpacing="1.3" x={f.x} y={f.y + f.h + 30}>{f.r}</text>
        </g>
      ))}

      {/* Storyboard */}
      <path d="M60 364H540" stroke={LINE} />
      <text className="t-mono" fill={MUTE} fontSize="10" letterSpacing="1.4" x="60" y="390">STORYBOARD</text>
      {BOARD.map((b, i) => {
        const x = 60 + i * 122;
        return (
          <g key={b}>
            <rect fill={DEEP} height="96" rx="10" stroke={i === 0 ? A : LINE} width="110" x={x} y="404" />
            <text className="t-mono" fill={A} fontSize="10" letterSpacing="1.2" x={x + 12} y="424">{String(i + 1).padStart(2, "0")}</text>
            <rect fill={MIST} fillOpacity="0.12" height="40" rx="6" width="86" x={x + 12} y="434" />
            {i === 0 && <circle className="net-pulse" cx={x + 55} cy="454" r="9" stroke={A} />}
            <text fill={MIST} fontSize="12" x={x + 12} y="492">{b}</text>
            {i < BOARD.length - 1 && <path className="dash-flow" d={`M${x + 110} 452H${x + 122}`} stroke={A} />}
          </g>
        );
      })}
      <text className="t-mono" fill={MUTE} fontSize="9.5" letterSpacing="1.3" x="60" y="540">TEST → LEARN → NEXT ROUND OF VARIATIONS</text>
    </Frame>
  );
}
