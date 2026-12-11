import { DEEP, Frame, INK, LINE, MIST, MUTE } from "./Frame";

// Business automation: a node workflow from trigger to CRM, follow-up and reporting,
// with a human checkpoint at the decision point.
const A = "#9CC3FF";
const W = 190;
const H = 56;

function Node({ x, y, kind, label, hot }: { x: number; y: number; kind: string; label: string; hot?: boolean }) {
  return (
    <g>
      <rect fill={hot ? INK : DEEP} height={H} rx="12" stroke={hot ? A : LINE} strokeOpacity={hot ? 0.8 : 1} width={W} x={x} y={y} />
      <rect fill={A} fillOpacity="0.14" height="28" rx="8" width="28" x={x + 14} y={y + 14} />
      <circle cx={x + 28} cy={y + 28} fill={A} r="4" />
      <text className="t-mono" fill={MUTE} fontSize="9.5" letterSpacing="1.3" x={x + 54} y={y + 24}>{kind.toUpperCase()}</text>
      <text fill={MIST} fontSize="13" x={x + 54} y={y + 42}>{label}</text>
    </g>
  );
}

export function AutomationVisual() {
  return (
    <Frame accent={A} id="au" label="Workflow" tag="Illustrative">
      {/* Edges */}
      <g stroke={A} strokeOpacity="0.75">
        <path className="dash-flow" d="M300 146V186" />
        <path className="dash-flow" d="M300 242V274" />
        <path className="dash-flow" d="M262 312H155V386" />
        <path className="dash-flow" d="M338 312H445V386" />
        <path className="dash-flow" d="M155 442V476" />
        <path className="dash-flow" d="M445 442V476" />
      </g>
      <text className="t-mono" fill={MUTE} fontSize="9.5" letterSpacing="1.2" x="184" y="304">FIT</text>
      <text className="t-mono" fill={MUTE} fontSize="9.5" letterSpacing="1.2" x="380" y="304">REVIEW</text>

      <Node kind="Trigger" label="Form submitted" x={205} y={90} hot />
      <Node kind="Step" label="Clean and dedupe" x={205} y={186} />

      {/* Human checkpoint */}
      <path d="M300 274L338 312L300 350L262 312Z" fill={INK} stroke={A} />
      <circle className="net-pulse" cx="300" cy="312" r="10" stroke={A} />
      <circle cx="300" cy="306" fill={A} r="5" />
      <path d="M291 324a9 8 0 0 1 18 0" fill={A} />
      <text className="t-mono" fill={A} fontSize="9.5" letterSpacing="1.3" textAnchor="middle" x="300" y="370">HUMAN CHECK</text>

      <Node kind="CRM" label="Update stage" x={60} y={386} />
      <Node kind="Alert" label="Notify owner" x={350} y={386} />
      <Node kind="Follow-up" label="WhatsApp or email" x={60} y={476} />
      <Node kind="Report" label="Log and summarise" x={350} y={476} />
    </Frame>
  );
}
