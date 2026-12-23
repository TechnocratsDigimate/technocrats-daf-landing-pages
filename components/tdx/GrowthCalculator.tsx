"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { CURRENCIES, type Currency, PRESETS, calculate, formatMoney } from "@/lib/site/calculator";
import { tdxTrack } from "@/lib/site/analytics";

type Cur = Currency;

function Slider({ id, label, value, min, max, step, onChange, display }: { id: string; label: string; value: number; min: number; max: number; step: number; onChange: (n: number) => void; display: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <label className="text-[14px] text-tdx-mist" htmlFor={id}>{label}</label>
        <output className="t-mono text-[15px] text-white" htmlFor={id}>{display}</output>
      </div>
      <input aria-valuetext={display} className="mt-2 text-tdx-mist" id={id} max={max} min={min} onChange={(e) => onChange(Number(e.target.value))} step={step} type="range" value={value} />
    </div>
  );
}

export function GrowthCalculator() {
  const uid = useId();
  const [cur, setCur] = useState<Cur>("USD");
  const [v, setV] = useState({ ...PRESETS.USD });
  const [lift, setLift] = useState(25);
  const [tracked, setTracked] = useState(false);
  // Completion means the visitor replaced all four placeholder inputs; sent once per page view.
  const [inputsSet, setInputsSet] = useState<string[]>([]);
  const [completed, setCompleted] = useState(false);
  const p = PRESETS[cur];

  const touch = () => {
    if (!tracked) {
      setTracked(true);
      tdxTrack("tdx_calculator_use", { currency: cur });
    }
  };
  const upd = (k: "spend" | "cpl" | "closeRate" | "dealValue") => (n: number) => {
    touch();
    const next = inputsSet.includes(k) ? inputsSet : [...inputsSet, k];
    if (next !== inputsSet) setInputsSet(next);
    if (next.length === 4 && !completed) {
      setCompleted(true);
      tdxTrack("tdx_calculator_complete", { currency: cur });
    }
    setV((x) => ({ ...x, [k]: n }));
  };

  const base = calculate(v);
  const better = calculate({ ...v, cpl: v.cpl * (1 - lift / 200), closeRate: v.closeRate * (1 + lift / 100) });
  const m = (n: number) => formatMoney(n, cur);
  const num = (n: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: n < 10 ? 1 : 0 }).format(n);

  return (
    <div className="grid overflow-hidden rounded-[28px] border border-white/10 lg:grid-cols-[1fr_1.1fr]">
      <div className="bg-tdx-night p-6 md:p-9">
        <div className="flex items-center justify-between gap-4">
          <p className="t-kicker text-tdx-mute">Your numbers</p>
          <label className="flex items-center gap-2 text-[12.5px] text-tdx-mute" htmlFor={`${uid}-cur`}>
            Currency
            <select
              className="t-mono min-h-11 rounded-full border border-white/15 bg-tdx-ink px-3 text-[13px] text-white"
              id={`${uid}-cur`}
              onChange={(e) => { const c = e.target.value as Cur; setCur(c); setV({ ...PRESETS[c] }); setInputsSet([]); tdxTrack("tdx_calculator_currency", { currency: c }); }}
              value={cur}
            >
              {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
        </div>
        <p className="mt-3 text-[12.5px] text-tdx-mute">Starting values are round placeholders, not benchmarks. Set your own.</p>
        <div className="mt-8 space-y-7">
          <Slider display={m(v.spend)} id={`${uid}-s`} label="Monthly ad spend" max={p.spendMax} min={p.spendMax / 100} onChange={upd("spend")} step={p.spendMax / 200} value={v.spend} />
          <Slider display={m(v.cpl)} id={`${uid}-c`} label="Cost per lead" max={p.cplMax} min={p.cplMax / 100} onChange={upd("cpl")} step={p.cplMax / 500} value={v.cpl} />
          <Slider display={`${v.closeRate}%`} id={`${uid}-r`} label="Lead-to-customer rate" max={40} min={0.5} onChange={upd("closeRate")} step={0.5} value={v.closeRate} />
          <Slider display={m(v.dealValue)} id={`${uid}-d`} label="Average customer value" max={p.dealMax} min={p.dealMax / 200} onChange={upd("dealValue")} step={p.dealMax / 400} value={v.dealValue} />
        </div>
      </div>

      <div className="relative bg-tdx-deep p-6 md:p-9">
        <p className="t-kicker text-tdx-mute">Your funnel today</p>
        <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3">
          {[
            ["Leads / month", num(base.leads)],
            ["Customers", num(base.customers)],
            ["Revenue", m(base.revenue)],
            ["Return on ad spend", `${base.roas.toFixed(2)}×`],
            ["Cost per customer", base.customers ? m(base.cac) : "–"],
          ].map(([k, val]) => (
            <div key={k}>
              <dt className="text-[12.5px] text-tdx-mute">{k}</dt>
              <dd className="mt-1 text-[clamp(1.3rem,2.2vw,1.9rem)] font-semibold tracking-[-0.03em] text-white">{val}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-9 rounded-2xl border border-tdx-signal/30 bg-tdx-signal/[0.06] p-5">
          <Slider display={`${lift}%`} id={`${uid}-l`} label="Scenario: improve conversion by" max={60} min={0} onChange={(n) => { touch(); setLift(n); }} step={5} value={lift} />
          <p className="mt-4 text-[14px] text-tdx-mist">
            Revenue becomes <span className="font-semibold text-white">{m(better.revenue)}</span>
            {" "}(<span className="text-tdx-signal-soft">{base.revenue ? `+${m(better.revenue - base.revenue)}` : "–"}</span>) on the same spend, with cost per customer at {better.customers ? m(better.cac) : "–"}.
          </p>
        </div>
        <p className="mt-5 text-[12.5px] leading-5 text-tdx-mute">
          Illustrative arithmetic: lift applies to close rate, half of it to cost per lead. Not a forecast or a promise.
        </p>
        <Link className="btn btn-signal mt-6" data-cta-id="calculator-review" href="/contact?journey=business#start">
          Review my real numbers <span aria-hidden="true" className="arr">→</span>
        </Link>
      </div>
    </div>
  );
}
