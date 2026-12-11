import { DEEP, Frame, INK, LINE, MIST, MUTE } from "./Frame";

// Performance marketing: campaign → landing page → lead → CRM pipeline. Bars are illustrative.
const A = "#FF413D";

function Card({ x, y, w, h, n, title }: { x: number; y: number; w: number; h: number; n: string; title: string }) {
  return (
    <g>
      <rect fill={DEEP} height={h} rx="14" stroke={LINE} width={w} x={x} y={y} />
      <text className="t-mono" fill={A} fontSize="11" letterSpacing="1.4" x={x + 16} y={y + 26}>{n}</text>
      <text className="t-mono" fill={MIST} fontSize="11" letterSpacing="1.4" x={x + 40} y={y + 26}>{title.toUpperCase()}</text>
    </g>
  );
}

export function PerformanceVisual() {
  return (
    <Frame accent={A} id="pf" label="Lead system" tag="Illustrative">
      {/* Flow lines */}
      <path className="dash-flow" d="M280 185H320" stroke={A} strokeWidth="1.5" />
      <path className="dash-flow" d="M430 280V330" stroke={A} strokeWidth="1.5" />
      <path className="dash-flow" d="M320 435H280" stroke={A} strokeWidth="1.5" />

      {/* 01 Campaigns: Meta + Google rows with tiny bars */}
      <Card h={190} n="01" title="Campaigns" w={220} x={60} y={90} />
      {[
        { label: "META ADS", bars: [18, 30, 24, 40, 34, 46] },
        { label: "GOOGLE ADS", bars: [26, 20, 34, 28, 42, 38] },
      ].map((r, i) => (
        <g key={r.label}>
          <text className="t-mono" fill={MUTE} fontSize="10" letterSpacing="1.2" x={76} y={140 + i * 70}>{r.label}</text>
          {r.bars.map((b, k) => (
            <rect fill={k === r.bars.length - 1 ? A : MIST} fillOpacity={k === r.bars.length - 1 ? 1 : 0.28} height={b * 0.9} key={k} rx="2" width="18" x={76 + k * 30} y={192 + i * 70 - b * 0.9} />
          ))}
        </g>
      ))}

      {/* 02 Landing page wireframe */}
      <Card h={190} n="02" title="Landing page" w={220} x={320} y={90} />
      <rect height="132" rx="8" stroke={LINE} width="188" x="336" y="134" />
      <rect fill={MIST} fillOpacity="0.85" height="10" rx="3" width="120" x="350" y="150" />
      <rect fill={MIST} fillOpacity="0.3" height="6" rx="3" width="150" x="350" y="170" />
      <rect fill={MIST} fillOpacity="0.3" height="6" rx="3" width="100" x="350" y="182" />
      {[0, 1].map((k) => (
        <rect height="18" key={k} rx="4" stroke={MUTE} strokeOpacity="0.5" width="160" x="350" y={200 + k * 24} />
      ))}
      <rect fill={A} height="14" rx="7" width="70" x="350" y="246" />

      {/* 03 Lead card */}
      <Card h={210} n="03" title="Lead" w={220} x={320} y={330} />
      <circle cx="356" cy="390" fill={INK} r="16" stroke={MIST} strokeOpacity="0.4" />
      <rect fill={MIST} fillOpacity="0.8" height="8" rx="3" width="90" x="382" y="380" />
      <rect fill={MIST} fillOpacity="0.3" height="6" rx="3" width="64" x="382" y="394" />
      {["Budget fit", "Timeline", "Consent"].map((t, i) => (
        <g key={t}>
          <rect fill={A} fillOpacity="0.15" height="14" rx="7" stroke={A} strokeOpacity="0.5" width="14" x="340" y={428 + i * 30} />
          <path d={`M343 ${435 + i * 30}l3 3 5-6`} stroke={A} strokeWidth="1.5" />
          <text className="t-mono" fill={MIST} fontSize="11" letterSpacing="1" x="364" y={439 + i * 30}>{t.toUpperCase()}</text>
        </g>
      ))}

      {/* 04 CRM pipeline */}
      <Card h={210} n="04" title="CRM pipeline" w={220} x={60} y={330} />
      {["NEW", "QUAL.", "SALES"].map((c, i) => (
        <g key={c}>
          <text className="t-mono" fill={MUTE} fontSize="9.5" letterSpacing="1" x={76 + i * 66} y={378}>{c}</text>
          <rect height="136" rx="6" stroke={LINE} width="58" x={74 + i * 66} y={386} />
          {Array.from({ length: 3 - i }).map((_, k) => (
            <rect fill={i === 2 ? A : MIST} fillOpacity={i === 2 ? 0.9 : 0.22} height="22" key={k} rx="4" width="46" x={80 + i * 66} y={394 + k * 30} />
          ))}
        </g>
      ))}
      <circle className="net-pulse" cx="223" cy="405" r="6" stroke={A} />
    </Frame>
  );
}
