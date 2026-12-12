"use client";

import Link from "next/link";
import { useState } from "react";
import { tdxTrack } from "@/lib/site/analytics";

const GOALS = [
  { id: "leads", label: "More qualified leads" },
  { id: "ai", label: "Show up in AI answers" },
  { id: "time", label: "Save team hours" },
  { id: "creative", label: "Better ad creative" },
  { id: "agency", label: "Delivery capacity for my agency" },
] as const;
const STAGES = [
  { id: "running", label: "We already run campaigns" },
  { id: "starting", label: "We are just starting" },
] as const;
type Goal = (typeof GOALS)[number]["id"];
type Stage = (typeof STAGES)[number]["id"];

export function recommend(goal: Goal, stage: Stage) {
  switch (goal) {
    case "leads":
      return stage === "running"
        ? { title: "Free growth audit", why: "You have data already. We find where the funnel leaks before you spend more.", href: "/free-growth-audit", contact: "/contact?journey=business#start", tag: "TDX Growth" }
        : { title: "Conversion funnel build", why: "Start with a page, tracking and follow-up that can convert, then add spend.", href: "/services/conversion-funnels", contact: "/contact?journey=business#start", tag: "TDX Growth" };
    case "ai":
      return { title: "Free AI visibility snapshot", why: "See whether ChatGPT and Perplexity mention you for five buyer questions. Human-reviewed, no card.", href: "/ai-visibility-pilot.html#request", contact: "/contact?journey=ai#start", tag: "TDX Intelligence" };
    case "time":
      return { title: "Automation pilot", why: "We map one repetitive workflow and pilot it with human review before anything scales.", href: "/services/business-automation", contact: "/contact?journey=ai#start", tag: "TDX Intelligence · Pilot" };
    case "creative":
      return { title: "Creative studio sprint", why: "A focused batch of ad concepts and formats, built for testing rather than decoration.", href: "/services/creative-studio", contact: "/contact?journey=business#start", tag: "TDX Creative" };
    case "agency":
      return { title: "White-label partnership", why: "Your brand, your client relationship. We deliver quietly behind you.", href: "/agency-partners", contact: "/agency-partners#start", tag: "Agency partners" };
  }
}

export function ServiceFinder() {
  const [goal, setGoal] = useState<Goal | null>(null);
  const [stage, setStage] = useState<Stage | null>(null);
  const needsStage = goal === "leads";
  const rec = goal && (!needsStage || stage) ? recommend(goal, stage || "running") : null;

  function pickGoal(g: Goal) {
    setGoal(g);
    setStage(null);
    if (g !== "leads") tdxTrack("tdx_finder_complete", { goal: g });
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.1fr_.9fr]">
      <div>
        <fieldset>
          <legend className="t-kicker text-tdx-mute">01 · Your main goal</legend>
          <div className="mt-4 flex flex-wrap gap-2">
            {GOALS.map((g) => (
              <button aria-pressed={goal === g.id} className={`min-h-11 rounded-full border px-4 text-[15px] transition-colors ${goal === g.id ? "border-tdx-signal bg-tdx-signal text-tdx-ink" : "border-white/15 text-tdx-mist hover:border-white/40"}`} key={g.id} onClick={() => pickGoal(g.id)} type="button">
                {g.label}
              </button>
            ))}
          </div>
        </fieldset>
        {needsStage && (
          <fieldset className="mt-8">
            <legend className="t-kicker text-tdx-mute">02 · Where you are now</legend>
            <div className="mt-4 flex flex-wrap gap-2">
              {STAGES.map((s) => (
                <button aria-pressed={stage === s.id} className={`min-h-11 rounded-full border px-4 text-[15px] transition-colors ${stage === s.id ? "border-tdx-signal bg-tdx-signal text-tdx-ink" : "border-white/15 text-tdx-mist hover:border-white/40"}`} key={s.id} onClick={() => { setStage(s.id); tdxTrack("tdx_finder_complete", { goal: "leads", stage: s.id }); }} type="button">
                  {s.label}
                </button>
              ))}
            </div>
          </fieldset>
        )}
      </div>

      <div aria-live="polite" className="min-h-[240px] rounded-[24px] border border-white/10 bg-tdx-night p-7">
        {rec ? (
          <div key={rec.title}>
            <p className="t-kicker text-tdx-signal">Recommended start · {rec.tag}</p>
            <p className="t-h3 mt-4">{rec.title}</p>
            <p className="mt-3 text-tdx-mute">{rec.why}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link className="btn btn-signal" data-cta-id={`finder-${goal}`} href={rec.href}>
                Start here <span aria-hidden="true" className="arr">→</span>
              </Link>
              <Link className="btn btn-ghost" data-cta-id={`finder-talk-${goal}`} href={rec.contact}>
                Talk to us
              </Link>
            </div>
          </div>
        ) : (
          <div className="flex h-full flex-col justify-between">
            <p className="t-kicker text-tdx-mute">Your recommendation</p>
            <p className="mt-10 text-[19px] leading-snug text-tdx-mute">Pick a goal. We&apos;ll suggest a first step, not a package.</p>
          </div>
        )}
      </div>
    </div>
  );
}
