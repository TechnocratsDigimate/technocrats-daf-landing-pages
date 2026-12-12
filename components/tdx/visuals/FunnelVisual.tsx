import { DEEP, Frame, INK, LINE, MIST, MUTE } from "./Frame";

// Conversion funnel: stepped stages, each with a measurement checkpoint, ending in follow-up.
const A = "#F02D2B";
const STAGES = [
  { label: "Ad click", check: "UTM + GA4" },
  { label: "Landing page", check: "GTM events" },
  { label: "Form start", check: "Pixel" },
  { label: "Qualified lead", check: "CAPI" },
  { label: "Follow-up", check: "CRM stage" },
];
const CX = 230;

export function FunnelVisual() {
  return (
    <Frame accent={A} id="fn" label="Conversion funnel" tag="Illustrative">
      <text className="t-mono" fill={MUTE} fontSize="10" letterSpacing="1.4" x="60" y="96">STAGE</text>
      <text className="t-mono" fill={MUTE} fontSize="10" letterSpacing="1.4" x="430" y="96">CHECKPOINT</text>
      <path d="M60 106H540" stroke={LINE} />

      {STAGES.map((s, i) => {
        const w = 340 - i * 52;
        const y = 126 + i * 78;
        const last = i === STAGES.length - 1;
        return (
          <g key={s.label}>
            <rect fill={last ? A : DEEP} fillOpacity={last ? 0.95 : 1} height="58" rx="10" stroke={last ? A : LINE} width={w} x={CX - w / 2} y={y} />
            <rect fill={last ? INK : A} fillOpacity={last ? 0.25 : 0.85} height="58" rx="2" width="3" x={CX - w / 2} y={y} />
            <text className="t-mono" fill={last ? INK : MIST} fontSize="11.5" fontWeight={last ? 600 : 400} letterSpacing="1.5" textAnchor="middle" x={CX} y={y + 34}>
              {s.label.toUpperCase()}
            </text>
            {/* connector to checkpoint */}
            <path className={i % 2 ? "dash-flow" : undefined} d={`M${CX + w / 2 + 6} ${y + 29}H418`} stroke={i % 2 ? A : LINE} strokeDasharray={i % 2 ? undefined : "2 6"} />
            <circle cx="430" cy={y + 29} fill={INK} r="11" stroke={A} strokeOpacity="0.7" />
            <path d={`M425 ${y + 29}l4 4 7-8`} stroke={A} strokeWidth="1.6" />
            <text className="t-mono" fill={MIST} fontSize="10.5" letterSpacing="1.2" x="450" y={y + 33}>{s.check.toUpperCase()}</text>
            {!last && <path d={`M${CX} ${y + 58}V${y + 78}`} stroke={MIST} strokeOpacity="0.25" />}
          </g>
        );
      })}

      {/* follow-up branches */}
      <path className="dash-flow" d="M230 496V530H150M230 530H310" stroke={A} strokeOpacity="0.8" />
      {[
        { t: "WHATSAPP", x: 150 },
        { t: "EMAIL", x: 310 },
      ].map(({ t, x }) => (
        <g key={t}>
          <circle className="net-pulse" cx={x} cy="530" r="5" stroke={A} />
          <circle cx={x} cy="530" fill={A} r="4" />
          <text className="t-mono" fill={MIST} fontSize="10.5" letterSpacing="1.3" textAnchor="middle" x={x} y="558">{t}</text>
        </g>
      ))}
    </Frame>
  );
}
