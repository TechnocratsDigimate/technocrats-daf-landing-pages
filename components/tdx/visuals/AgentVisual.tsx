import { DEEP, Frame, INK, LINE, MIST, MUTE } from "./Frame";

// AI agents: a labelled demonstration transcript that produces a qualification card
// and hands over to a person. Sample text only; no real client or conversation.
const A = "#9CC3FF";
const MSGS: { who: "v" | "a"; text: string }[] = [
  { who: "v", text: "Do you run Google Ads for clinics?" },
  { who: "a", text: "Yes. What is your monthly ad budget?" },
  { who: "v", text: "Not decided yet." },
  { who: "a", text: "Thanks. A strategist will reply today." },
];

export function AgentVisual() {
  return (
    <Frame accent={A} id="ag" label="Lead assistant" tag="Demonstration">
      {/* Transcript */}
      {MSGS.map((m, i) => {
        const w = m.text.length * 6.9 + 32;
        const y = 82 + i * 60;
        const x = m.who === "v" ? 540 - w : 60;
        return (
          <g key={i}>
            <rect fill={m.who === "v" ? DEEP : INK} height="42" rx="14" stroke={m.who === "v" ? LINE : A} strokeOpacity={m.who === "v" ? 1 : 0.55} width={w} x={x} y={y} />
            <text fill={MIST} fontSize="13" x={x + 16} y={y + 26}>{m.text}</text>
          </g>
        );
      })}
      <g>
        {[0, 1, 2].map((k) => (
          <circle className="net-pulse" cx={78 + k * 14} cy="335" fill={A} fillOpacity="0.6" key={k} r="3" style={{ animationDelay: `${k * 0.25}s` }} />
        ))}
        <text className="t-mono" fill={MUTE} fontSize="10" letterSpacing="1.2" x="124" y="339">WRITING SUMMARY</text>
      </g>

      {/* Qualification card */}
      <path className="dash-flow" d="M300 352V372" stroke={A} />
      <rect fill={DEEP} height="164" rx="16" stroke={A} strokeOpacity="0.6" width="480" x="60" y="372" />
      <text className="t-mono" fill={A} fontSize="11" letterSpacing="1.6" x="80" y="400">QUALIFICATION CARD</text>
      <path d="M80 412H520" stroke={LINE} />
      {[
        ["SERVICE", "Google Ads"],
        ["INDUSTRY", "Healthcare"],
        ["BUDGET", "Not decided"],
      ].map(([k, v], i) => (
        <g key={k}>
          <text className="t-mono" fill={MUTE} fontSize="10" letterSpacing="1.2" x="80" y={438 + i * 26}>{k}</text>
          <text fill={MIST} fontSize="13" x="180" y={438 + i * 26}>{v}</text>
        </g>
      ))}
      {/* Human handover */}
      <rect fill={INK} height="78" rx="12" stroke={LINE} width="150" x="370" y="424" />
      <text className="t-mono" fill={MUTE} fontSize="10" letterSpacing="1.2" x="386" y="446">ROUTE</text>
      <circle cx="394" cy="474" fill={A} r="10" />
      <circle cx="394" cy="470" fill={INK} r="3.5" />
      <path d="M387 481a7 6 0 0 1 14 0" fill={INK} />
      <text fill={MIST} fontSize="13" x="412" y="479">Human review</text>
      <text className="t-mono" fill={MUTE} fontSize="9.5" letterSpacing="1.4" textAnchor="middle" x="300" y="562">SAMPLE CONVERSATION · NOT A REAL CLIENT</text>
    </Frame>
  );
}
