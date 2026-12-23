"use client";

import { FormEvent, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { getStoredUtmParameters, trackEvent } from "@/lib/tracking";
import { tdxTrack, tdxTrackLead } from "@/lib/site/analytics";
import { COUNTRIES, JOURNEYS, type Journey, budgetsFor, buildLeadBody, eventIdFor, isRetryable, leadFingerprint, settleLead, validatePhone, validateStepOne } from "@/lib/site/enquiry";

const BOOKING_URL = process.env.NEXT_PUBLIC_BOOKING_URL || "";
const TIMELINES = ["This month", "Next 1–3 months", "Later this year", "Just researching"];

type Props = {
  journey?: Journey;
  /** Allow switching journey inside the form (contact page). */
  switchable?: boolean;
  defaultService?: string;
  source: string;
  className?: string;
};

const field = "w-full rounded-xl border border-white/12 bg-white/[0.04] px-4 py-3.5 text-[15px] text-white placeholder:text-tdx-mute/70 transition-colors focus:border-tdx-signal focus:outline-none";
const label = "mb-2 block text-[13px] font-medium text-tdx-mist";
const err = "mt-1.5 text-[13px] text-[#FF8A86]";

export function EnquiryForm({ journey: initial = "business", switchable = false, defaultService = "", source, className = "" }: Props) {
  const uid = useId();
  const [journey, setJourney] = useState<Journey>(initial);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [v, setV] = useState({ name: "", email: "", company: "", service: defaultService, country: "", budget: "", timeline: "", phone: "", message: "", consent: false, trap: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const started = useRef(false);
  const submitting = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const [prevInitial, setPrevInitial] = useState(initial);
  if (initial !== prevInitial) {
    setPrevInitial(initial);
    setJourney(initial);
  }
  useEffect(() => {
    if (step > 1) headingRef.current?.focus();
  }, [step]);

  const j = JOURNEYS[journey];
  const services = j.services;
  const set = (k: keyof typeof v, val: string | boolean) => {
    if (!started.current) {
      started.current = true;
      tdxTrack("tdx_enquiry_start", { journey, source });
    }
    setV((p) => ({ ...p, [k]: val }));
  };

  function next(e: FormEvent) {
    e.preventDefault();
    const found = validateStepOne(v);
    setErrors(found);
    if (Object.keys(found).length) {
      document.getElementById(`${uid}-${Object.keys(found)[0]}`)?.focus();
      return;
    }
    tdxTrack("tdx_enquiry_step", { journey, step: 1, service: v.service, country: v.country });
    setStep(2);
  }

  async function submit(e?: FormEvent) {
    e?.preventDefault();
    if (submitting.current) return;
    const phoneErr = validatePhone(v.phone, v.country);
    if (phoneErr) {
      setErrors({ phone: phoneErr });
      document.getElementById(`${uid}-phone`)?.focus();
      return;
    }
    // The honeypot filters automated fills without discarding fast legitimate enquiries.
    if (v.trap) {
      setStep(3);
      return;
    }
    submitting.current = true;
    setBusy(true);
    setFailure("");
    try {
      const draft = buildLeadBody({ ...v, journey, source, pagePath: window.location.pathname }, getStoredUtmParameters());
      const store = (() => { try { return window.sessionStorage; } catch { return null; } })();
      // Same answers keep the same id until confirmed: retries never create a second lead.
      const eventId = eventIdFor(leadFingerprint(draft), store);
      const body = JSON.stringify({ ...draft, eventId });
      const attempt = async () => {
        const ctl = new AbortController();
        const t = window.setTimeout(() => ctl.abort(), 20_000);
        try {
          const res = await fetch("/api/leads", { method: "POST", headers: { "Content-Type": "application/json" }, body, signal: ctl.signal });
          const data = (await res.json().catch(() => ({}))) as { ok?: boolean; duplicate?: boolean; message?: string };
          return { status: res.status, ok: res.ok && data.ok === true, data };
        } catch {
          return { status: 0, ok: false, data: { message: "Connection problem. Please check your network and try again." } as { ok?: boolean; message?: string } };
        } finally {
          window.clearTimeout(t);
        }
      };
      let r = await attempt();
      if (!r.ok && isRetryable(r.status)) {
        await new Promise((done) => window.setTimeout(done, 1200));
        r = await attempt();
      }
      if (!r.ok) throw new Error(r.data.message || `Request failed (${r.status})`);
      // Track once per confirmed enquiry, whether the confirmation came first time or on a retry.
      if (settleLead(eventId, store)) {
        tdxTrackLead(eventId);
        tdxTrack("tdx_enquiry_submit", { journey, service: v.service, country: v.country, budget: v.budget || "skipped" });
      }
      setStep(3);
    } catch (error) {
      tdxTrack("tdx_enquiry_error", { journey });
      setFailure(error instanceof Error ? error.message : "Something went wrong.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  if (step === 3) {
    return (
      <div aria-live="polite" className={`rounded-[28px] border border-white/10 bg-tdx-night p-7 sm:p-10 ${className}`}>
        <p className="t-kicker text-tdx-signal">Received</p>
        <h3 className="t-h3 mt-4" ref={headingRef} tabIndex={-1}>
          Thank you{v.name ? `, ${v.name.split(" ")[0]}` : ""}. Your request is with our team.
        </h3>
        <p className="mt-4 max-w-md text-tdx-mute">We review every enquiry personally and reply by email. If it is urgent, message us on WhatsApp.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          {BOOKING_URL && (
            <a className="btn btn-signal" data-cta-id={`enquiry-book-${journey}`} href={BOOKING_URL} onClick={() => tdxTrack("tdx_booking_click", { journey })} rel="noopener" target="_blank">
              Pick a call time <span aria-hidden="true" className="arr">→</span>
            </a>
          )}
          <a className="btn btn-ghost" data-cta-id={`enquiry-whatsapp-${journey}`} href="https://wa.me/919467744000" onClick={() => trackEvent("whatsapp_click", { location: `enquiry_${journey}` })} rel="noopener" target="_blank">
            WhatsApp us
          </a>
        </div>
      </div>
    );
  }

  return (
    <form className={`rounded-[28px] border border-white/10 bg-tdx-night p-6 sm:p-9 ${className}`} noValidate onSubmit={step === 1 ? next : submit}>
      <div className="flex items-center justify-between gap-4">
        <p className="t-kicker text-tdx-mute">Step {step} of 2 · {step === 1 ? "About you" : "Optional details"}</p>
        <div aria-hidden="true" className="flex gap-1.5">
          <span className="h-1 w-8 rounded-full bg-tdx-signal" />
          <span className={`h-1 w-8 rounded-full ${step === 2 ? "bg-tdx-signal" : "bg-white/15"}`} />
        </div>
      </div>

      {step === 1 && (
        <div className="mt-6">
          {switchable && (
            <fieldset className="mb-6">
              <legend className={label}>I want to</legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {(Object.keys(JOURNEYS) as Journey[]).map((k) => (
                  <label className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-[14px] transition-colors ${journey === k ? "border-tdx-signal bg-tdx-signal/[0.08] text-white" : "border-white/12 text-tdx-mist hover:border-white/30"}`} key={k}>
                    <input checked={journey === k} className="accent-[#F02D2B]" name={`${uid}-journey`} onChange={() => { setJourney(k); setV((p) => ({ ...p, service: "", budget: "" })); }} type="radio" />
                    {JOURNEYS[k].title}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className={label} htmlFor={`${uid}-name`}>Full name</label>
              <input aria-describedby={errors.name ? `${uid}-name-e` : undefined} aria-invalid={!!errors.name} autoComplete="name" className={field} id={`${uid}-name`} onChange={(e) => set("name", e.target.value)} value={v.name} />
              {errors.name && <p className={err} id={`${uid}-name-e`}>{errors.name}</p>}
            </div>
            <div>
              <label className={label} htmlFor={`${uid}-email`}>Work email</label>
              <input aria-describedby={errors.email ? `${uid}-email-e` : undefined} aria-invalid={!!errors.email} autoComplete="email" className={field} id={`${uid}-email`} inputMode="email" onChange={(e) => set("email", e.target.value)} type="email" value={v.email} />
              {errors.email && <p className={err} id={`${uid}-email-e`}>{errors.email}</p>}
            </div>
            <div>
              <label className={label} htmlFor={`${uid}-company`}>Company or website</label>
              <input aria-describedby={errors.company ? `${uid}-company-e` : undefined} aria-invalid={!!errors.company} autoComplete="organization" className={field} id={`${uid}-company`} onChange={(e) => set("company", e.target.value)} value={v.company} />
              {errors.company && <p className={err} id={`${uid}-company-e`}>{errors.company}</p>}
            </div>
            <div>
              <label className={label} htmlFor={`${uid}-country`}>Country</label>
              <select aria-describedby={errors.country ? `${uid}-country-e` : undefined} aria-invalid={!!errors.country} autoComplete="country-name" className={`${field} [&>option]:bg-tdx-night`} id={`${uid}-country`} onChange={(e) => { set("country", e.target.value); setV((p) => ({ ...p, country: e.target.value, budget: "" })); }} value={v.country}>
                <option value="">Select</option>
                {COUNTRIES.map((c) => <option key={c}>{c}</option>)}
              </select>
              {errors.country && <p className={err} id={`${uid}-country-e`}>{errors.country}</p>}
            </div>
            <div className="sm:col-span-2">
              <label className={label} htmlFor={`${uid}-service`}>What do you need?</label>
              <select aria-describedby={errors.service ? `${uid}-service-e` : undefined} aria-invalid={!!errors.service} className={`${field} [&>option]:bg-tdx-night`} id={`${uid}-service`} onChange={(e) => set("service", e.target.value)} value={v.service}>
                <option value="">Select</option>
                {services.map((s) => <option key={s}>{s}</option>)}
              </select>
              {errors.service && <p className={err} id={`${uid}-service-e`}>{errors.service}</p>}
            </div>
          </div>
          {/* Honeypot: hidden from people and assistive tech. */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
            <label htmlFor={`${uid}-fax`}>Fax</label>
            <input autoComplete="off" id={`${uid}-fax`} onChange={(e) => setV((p) => ({ ...p, trap: e.target.value }))} tabIndex={-1} value={v.trap} />
          </div>
          <label className="mt-6 flex cursor-pointer items-start gap-3 text-[13.5px] leading-6 text-tdx-mute">
            <input aria-describedby={errors.consent ? `${uid}-consent-e` : undefined} aria-invalid={!!errors.consent} checked={v.consent} className="mt-1 h-4 w-4 accent-[#F02D2B]" id={`${uid}-consent`} onChange={(e) => set("consent", e.target.checked)} type="checkbox" />
            <span>
              Technocrats Digimate may contact me about this request. See the{" "}
              <Link className="text-tdx-mist underline underline-offset-4" href="/privacy-policy">privacy policy</Link>.
            </span>
          </label>
          {errors.consent && <p className={err} id={`${uid}-consent-e`}>{errors.consent}</p>}
          <button className="btn btn-signal mt-7 w-full sm:w-auto" data-cta-id={`enquiry-continue-${journey}`} type="submit">
            Continue <span aria-hidden="true" className="arr">→</span>
          </button>
        </div>
      )}

      {step === 2 && (
        <div className="mt-6">
          <h3 className="t-h3 outline-none" ref={headingRef} tabIndex={-1}>A little context helps us prepare.</h3>
          <p className="mt-2 text-[14px] text-tdx-mute">All optional. Send now if you prefer.</p>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <div>
              <label className={label} htmlFor={`${uid}-budget`}>{j.budgetLabel}</label>
              <select className={`${field} [&>option]:bg-tdx-night`} id={`${uid}-budget`} onChange={(e) => set("budget", e.target.value)} value={v.budget}>
                <option value="">Prefer not to say</option>
                {budgetsFor(journey, v.country).map((b) => <option key={b}>{b}</option>)}
              </select>
            </div>
            <div>
              <label className={label} htmlFor={`${uid}-timeline`}>Timeline</label>
              <select className={`${field} [&>option]:bg-tdx-night`} id={`${uid}-timeline`} onChange={(e) => set("timeline", e.target.value)} value={v.timeline}>
                <option value="">Prefer not to say</option>
                {TIMELINES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={label} htmlFor={`${uid}-phone`}>Phone or WhatsApp (optional, with country code)</label>
              <input aria-describedby={errors.phone ? `${uid}-phone-e` : `${uid}-phone-h`} aria-invalid={!!errors.phone} autoComplete="tel" className={field} id={`${uid}-phone`} inputMode="tel" onChange={(e) => set("phone", e.target.value)} placeholder="+1 415 555 0134" type="tel" value={v.phone} />
              {errors.phone ? <p className={err} id={`${uid}-phone-e`}>{errors.phone}</p> : <p className="mt-1.5 text-[12.5px] text-tdx-mute" id={`${uid}-phone-h`}>Any country. We never add you to automated WhatsApp lists.</p>}
            </div>
            <div className="sm:col-span-2">
              <label className={label} htmlFor={`${uid}-message`}>What should we know?</label>
              <textarea className={`${field} min-h-[110px] resize-y`} id={`${uid}-message`} maxLength={1200} onChange={(e) => set("message", e.target.value)} value={v.message} />
            </div>
          </div>
          {failure && (
            <p className="mt-5 rounded-xl border border-[#FF8A86]/40 bg-[#F02D2B]/10 p-4 text-[14px] text-[#FFB3B0]" role="alert">
              {failure} You can also email <a className="underline" href="mailto:info@technocratsdigimate.com">info@technocratsdigimate.com</a>.
            </p>
          )}
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button className="btn btn-signal" data-cta-id={`enquiry-submit-${journey}`} disabled={busy} type="submit">
              {busy ? "Sending…" : "Send request"} {!busy && <span aria-hidden="true" className="arr">→</span>}
            </button>
            <button className="btn btn-ghost" onClick={() => setStep(1)} type="button">Back</button>
          </div>
        </div>
      )}
    </form>
  );
}
