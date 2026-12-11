"use client";

import { useEffect, useRef, useState } from "react";
import { tdxTrack } from "@/lib/site/analytics";

const SCENARIOS = {
  lead: {
    label: "New website lead",
    steps: [
      ["Capture", "Form submitted · source: Google Ads · country: Canada"],
      ["Enrich", "Company site read · industry: dental clinic · 2 locations"],
      ["Qualify", "Budget band and timeline matched to criteria · score: warm"],
      ["Route", "CRM record created · owner assigned · campaign attached"],
      ["Follow up", "Personal email drafted for human approval"],
    ],
    result: "Qualified lead routed with full context, reply drafted for review.",
  },
  report: {
    label: "Weekly client report",
    steps: [
      ["Collect", "Ad platform and analytics exports gathered"],
      ["Reconcile", "Leads matched to CRM outcomes · duplicates removed"],
      ["Analyse", "Spend, cost per qualified lead and pipeline compared to last week"],
      ["Draft", "Plain-English summary with three recommended actions"],
      ["Deliver", "Agency-branded report queued for account manager approval"],
    ],
    result: "Report drafted in minutes; a human approves before it is sent.",
  },
  support: {
    label: "Customer question",
    steps: [
      ["Receive", "WhatsApp message: “Do you offer weekend appointments?”"],
      ["Retrieve", "Answer found in approved business knowledge base"],
      ["Check", "Confidence high · no pricing or medical advice involved"],
      ["Reply", "Answer sent with a booking link"],
      ["Log", "Conversation summarised in the CRM timeline"],
    ],
    result: "Routine question answered instantly; edge cases escalate to staff.",
  },
} as const;
type Key = keyof typeof SCENARIOS;

export function AutomationDemo() {
  const [key, setKey] = useState<Key>("lead");
  const [done, setDone] = useState(-1);
  const [running, setRunning] = useState(false);
  const timers = useRef<number[]>([]);
  const sc = SCENARIOS[key];

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  function run() {
    timers.current.forEach(clearTimeout);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    tdxTrack("tdx_demo_run", { demo: key });
    if (reduce) {
      setDone(sc.steps.length);
      return;
    }
    setRunning(true);
    setDone(-1);
    timers.current = sc.steps.map((_, n) => window.setTimeout(() => setDone(n), 450 + n * 650));
    timers.current.push(window.setTimeout(() => { setDone(sc.steps.length); setRunning(false); }, 450 + sc.steps.length * 650));
  }

  return (
    <div className="overflow-hidden rounded-[24px] border border-white/10 bg-tdx-night">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-tdx-ice" />
          <p className="t-kicker text-tdx-mist">Automation run</p>
        </div>
        <p className="t-kicker rounded-full border border-tdx-sand/40 px-2.5 py-1 !text-[10px] text-tdx-sand">Simulated demonstration · sample data</p>
      </div>
      <div className="p-5 md:p-6">
        <div aria-label="Scenario" className="flex flex-wrap gap-2" role="group">
          {(Object.keys(SCENARIOS) as Key[]).map((k) => (
            <button aria-pressed={key === k} className={`rounded-full border px-3.5 py-2 text-[13.5px] transition-colors ${key === k ? "border-tdx-ice bg-tdx-ice/10 text-white" : "border-white/12 text-tdx-mute hover:text-white"}`} key={k} onClick={() => { timers.current.forEach(clearTimeout); setRunning(false); setKey(k); setDone(-1); }} type="button">
              {SCENARIOS[k].label}
            </button>
          ))}
        </div>
        <ol aria-live="polite" className="mt-6 space-y-2">
          {sc.steps.map(([t, d], n) => {
            const state = done >= n ? "done" : running && done === n - 1 ? "run" : "idle";
            return (
              <li className={`stage grid grid-cols-[28px_88px_1fr] items-start gap-3 rounded-xl border px-3 py-3 text-[14px] ${state === "done" ? "border-tdx-ice/30 bg-tdx-ice/[0.06]" : "border-white/[0.06]"}`} key={t}>
                <span aria-hidden="true" className={`mt-0.5 grid h-5 w-5 place-items-center rounded-full border text-[10px] ${state === "done" ? "border-tdx-ice bg-tdx-ice text-tdx-ink" : state === "run" ? "net-pulse border-tdx-ice" : "border-white/20"}`}>
                  {state === "done" ? "✓" : ""}
                </span>
                <span className={`t-mono text-[12px] uppercase tracking-[0.12em] ${state === "idle" ? "text-tdx-mute" : "text-tdx-ice"}`}>{t}</span>
                <span className={state === "idle" ? "text-tdx-mute/70" : "text-tdx-paper"}>{d}</span>
              </li>
            );
          })}
        </ol>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
          <p className="min-h-6 text-[14px] text-tdx-mist" role="status">{done >= sc.steps.length ? sc.result : running ? "Running…" : "Press run to watch the workflow."}</p>
          <button className="btn btn-ghost !min-h-10" data-cta-id={`demo-run-${key}`} disabled={running} onClick={run} type="button">
            {done >= sc.steps.length ? "Run again" : "Run workflow"} <span aria-hidden="true">▸</span>
          </button>
        </div>
      </div>
    </div>
  );
}
