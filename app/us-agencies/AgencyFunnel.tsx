"use client";

import { useRef, useState, type FormEvent } from "react";
import { buildLeadBody, eventIdFor, leadFingerprint, settleLead, validateEmail } from "@/lib/site/enquiry";
import { tdxTrack } from "@/lib/site/analytics";
import { agencyLead, agencyStep } from "./measurement";
import { agencyWebsitePattern } from "@/lib/site/agency-website";
import { hasTrackingConsent, openCookiePreferences } from "@/lib/tracking";
import { offers, type Offer, booking } from "./offers";

const channels = [
  [
    "Meta Ads",
    "Audience plan and creative angles",
    "Campaign build and event checks",
    "Weekly creative and lead-quality review",
  ],
  [
    "Google Ads",
    "Search intent and negative keywords",
    "Campaign build and conversion checks",
    "Weekly search term and lead-quality review",
  ],
];
const priorities = [
  "Compare your ad promise with the first screen of your landing page. Track inquiries per unique visitor.",
  "Define three fit criteria with sales and add one question about the most common disqualifier. Track qualified inquiries per inquiry.",
  "Check the time from the first qualified inquiry to a personal reply. Offer one clear booking link and measure bookings per qualified lead.",
  "Review cancellation reasons and make rescheduling easy. Compare attended calls with bookings due in the same period.",
  "Start with a shared record for inquiry, fit, booking and attendance. Mark unknowns separately and assign a sales owner.",
];
const base = "/us-agencies/";
const video = "/assets/us-agencies/";
const logo = "/assets/tdx/brand/td-logo-wide-84.png";
const site = "https://technocratsdigimate.com";

function tags() {
  if (!hasTrackingConsent()) return {};
  const query = new URLSearchParams(window.location.search);
  const utm: Record<string, string> = {};
  for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]) {
    const value = query.get(key);
    if (value && /^[a-z0-9][a-z0-9_.-]{0,99}$/i.test(value)) utm[key] = value;
  }
  return utm;
}

export default function AgencyFunnel({
  offer,
  preview = false,
  assets = {},
}: {
  offer: Offer;
  preview?: boolean;
  assets?: Record<string, string>;
}) {
  const o = offers[offer];
  const pilot = offer === "white-label";
  const audit = offer === "growth-audit";
  const source = "us-agencies-" + offer;
  const [channel, setChannel] = useState(0);
  const [stage, setStage] = useState(1);
  const [need, setNeed] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [calendar, setCalendar] = useState(booking);
  const started = useRef(false);
  const locked = useRef(false);
  const pending = useRef({ id: "", fp: "" });
  const title = useRef<HTMLHeadingElement>(null);
  const played = useRef(new Set<string>());
  function track(name: Parameters<typeof tdxTrack>[0], action: string) {
    if (!preview && tdxTrack(name, { journey: "agency", source, action })) agencyStep(name, offer, action);
  }
  function start() {
    if (!started.current) {
      track("tdx_enquiry_start", "form");
      started.current = true;
    }
  }
  function go(to: number) {
    setError("");
    setStage(to);
    requestAnimationFrame(() => title.current?.focus());
  }
  function watch(point: string) {
    if (!played.current.has(point)) {
      played.current.add(point);
      track("tdx_demo_run", point);
    }
  }
  async function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (locked.current || stage === 3) return;
    const form = e.currentTarget;
    const data = new FormData(form);
    const read = (k: string) => String(data.get(k) || "").trim();
    if (stage === 1) {
      track("tdx_enquiry_step", "brief_complete");
      go(2);
      return;
    }
    const email = read("email").toLowerCase();
    const company = read("company");
    const name = read("name");
    const emailError = validateEmail(email);
    if (
      emailError ||
      company.length < 2 ||
      name.length < 2 ||
      !read("consent") ||
      !need ||
      !read("role") ||
      !read("country") ||
      !read("extra") ||
      !read("timeline") ||
      read("fax")
    ) {
      setError(emailError || "Please check your answers, name, agency details and contact permission.");
      return;
    }
    if (preview) {
      go(3);
      return;
    }
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      const utm = tags();
      const message = [o.label, read("role"), need, o.extra + " — " + read("extra"), read("timeline")].join(" | ");
      const body = buildLeadBody(
        {
          journey: "agency",
          name,
          email,
          company,
          country: read("country"),
          service: o.service,
          timeline: read("timeline"),
          source,
          pagePath: base + offer,
          message,
        },
        utm,
      );
      Object.assign(body.answers, {
        role: read("role"),
        need,
        context: read("extra"),
        offer,
        marketingConsent: "not_given",
      });
      const store = (() => {
        try {
          return window.sessionStorage;
        } catch {
          return null;
        }
      })();
      const fp = leadFingerprint(body);
      if (fp !== pending.current.fp) pending.current = { fp, id: eventIdFor(fp, store) };
      const eventId = pending.current.id;
      const ctl = new AbortController();
      const timeout = window.setTimeout(() => ctl.abort(), 20000);
      let duplicate = false;
      try {
        const response = await fetch("/api/leads", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...body, eventId }),
          signal: ctl.signal,
        });
        const result = await response.json();
        if (!response.ok || result.ok !== true) throw new Error("Unconfirmed");
        duplicate = result.duplicate === true;
      } finally {
        window.clearTimeout(timeout);
      }
      go(3);
      try {
        const link = new URL(booking);
        if (hasTrackingConsent()) {
          for (const [k, v] of Object.entries(utm)) link.searchParams.set(k, v);
          // Identify this booking link even on a direct visit. Never invent an ad source.
          if (!link.searchParams.has("utm_content")) link.searchParams.set("utm_content", source);
          setCalendar(link.href);
        }
        if (settleLead(eventId, store) && !duplicate) {
          agencyLead(eventId, offer, email, name);
          track("tdx_enquiry_submit", "accepted");
        }
      } catch {
        /* A tag failure must not cause another submission. */
      }
    } catch {
      setError(
        "We couldn’t confirm receipt. Try again with the same details or email info@technocratsdigimate.com.",
      );
      track("tdx_enquiry_error", "unconfirmed");
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  const cta = (
    <a className="af-button" href="#brief" onClick={() => track("tdx_cta_click", "hero")}>
      {o.cta} <span aria-hidden="true">↘</span>
    </a>
  );
  return (
    <div className="af" id="af-top">
      {preview && (
        <aside className="af-preview">Offline preview · Forms are simulated. No details are sent.</aside>
      )}
      <header className="af-wrap af-nav">
        <a href="#af-top" aria-label="Technocrats Digimate home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={assets[logo] || logo} width="232" height="27" alt="Technocrats Digimate" />
        </a>
        <nav aria-label="Page">
          <a href="#process">How it works</a>
          <a href="#questions">FAQ</a>
          <a href="#brief" onClick={() => track("tdx_cta_click", "header")}>
            Get started ↘
          </a>
        </nav>
      </header>
      <main>
        <section className="af-wrap af-hero">
          <div>
            <p className="af-tag">
              <i /> {o.label}
            </p>
            <h1>
              {o.headline} <em>{o.emphasis}</em>
            </h1>
            <p className="af-intro">{o.intro}</p>
            {cta}
            <small>{o.note}</small>
          </div>
          {pilot ? (
            <div className="af-sheet">
              <div className="af-row af-code">
                <span>Sample pilot brief</span>
                <span>01 / 01</span>
              </div>
              <h2>
                One account.
                <br />
                Two clear roles.
              </h2>
              <div className="af-tabs">
                {channels.map(([name], i) => (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={channel === i}
                    onClick={() => {
                      setChannel(i);
                      setNeed(o.needs[i]);
                      track("tdx_demo_run", i ? "search_brief" : "social_brief");
                    }}
                  >
                    {name}
                  </button>
                ))}
              </div>
              <div aria-live="polite">
                <p className="af-code">Your agency owns</p>
                <p>Client relationship, budget and approvals</p>
                <p className="af-code">TDX delivers</p>
                {channels[channel].slice(1).map((line) => (
                  <div key={line} className="af-item">
                    <b>✓</b>
                    {line}
                  </div>
                ))}
              </div>
              <div className="af-stamp">Your branding on every report</div>
            </div>
          ) : audit ? (
            <div className="af-sheet">
              <div className="af-row af-code">
                <span>Quick self-check</span>
                <span>Free</span>
              </div>
              <h2>{o.question}</h2>
              <div className="af-options">
                {o.needs.map((n, i) => (
                  <button
                    type="button"
                    key={n}
                    aria-pressed={need === n}
                    onClick={() => {
                      setNeed(n);
                      track("tdx_demo_run", "audit_check");
                    }}
                  >
                    <span>0{i + 1}</span>
                    {n}
                    <b>{need === n ? "✓" : "↗"}</b>
                  </button>
                ))}
              </div>
              <div className="af-hint" aria-live="polite">
                {need
                  ? priorities[o.needs.indexOf(need)]
                  : "Choose a stage for one immediate check. No email needed."}
              </div>
            </div>
          ) : (
            <div className="af-screen">
              <video
                controls
                playsInline
                preload="metadata"
                aria-label="The $20 lead, a 60-second silent case study"
                poster={assets[video + "poster.webp"] || video + "poster.webp"}
                src={assets[video + "campaign-review.mp4"] || video + "campaign-review.mp4"}
                onPlay={() => watch("vsl_start")}
                onTimeUpdate={(e) => {
                  if (e.currentTarget.currentTime >= 30) watch("vsl_30s");
                }}
                onEnded={() => watch("vsl_end")}
              />
              <div className="af-row af-code">
                <span>01:00 · Watch without sound</span>
                <a href="#example">Read instead ↓</a>
              </div>
            </div>
          )}
        </section>
        <div className="af-light" id="process">
          <section className="af-wrap af-process">
            <p className="af-tag">
              <i /> For US marketing agency owners
            </p>
            <h2>{o.section}</h2>
            <div className="af-three">
              {o.steps.map(([label, desc], i) => (
                <article key={label}>
                  <span className="af-code">0{i + 1} / 03</span>
                  <h3>{label}</h3>
                  <p>{desc}</p>
                </article>
              ))}
            </div>
            {offer === "case-study" && (
              <div className="af-example" id="example">
                <h3>Same spend, different sales outcomes</h3>
                <table>
                  <caption>Illustrative USD figures • Equal time periods</caption>
                  <thead>
                    <tr>
                      <th>Metric</th>
                      <th>Campaign A</th>
                      <th>Campaign B</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      ["Spend", "$2,000", "$2,000"],
                      ["Inquiries", "100", "50"],
                      ["Cost per inquiry", "$20", "$40"],
                      ["Qualified inquiries", "10", "20"],
                      ["Cost per qualified inquiry", "$200", "$100"],
                      ["Qualified calls attended", "4", "10"],
                      ["Cost per attended call", "$500", "$200"],
                    ].map(([label, a, b]) => (
                      <tr key={label}>
                        <th scope="row">{label}</th>
                        <td>{a}</td>
                        <td>{b}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p>
                  B costs twice as much per inquiry but 60% less per attended call. Verify revenue and margin
                  before moving budget.
                </p>
              </div>
            )}
          </section>
        </div>
        <section className="af-wrap af-brief" id="brief">
          <div>
            <p className="af-tag">
              <i /> {pilot ? "Partnership" : audit ? "Growth audit" : "Reporting review"}
            </p>
            <h2>{stage === 3 ? "Let’s talk through it." : o.cta + "."}</h2>
            <p className="af-intro">{o.next}</p>
            <p className="af-safety">Please leave out client names, private records and login details.</p>
          </div>
          <div className="af-form">
            <p className="af-code">
              {stage === 3 ? (preview ? "Preview complete" : "Request received") : "Step 0" + stage + " / 02"}
            </p>
            <h3 ref={title} tabIndex={-1}>
              {stage === 1
                ? "Tell us about your agency"
                : stage === 2
                  ? "Where can we reach you?"
                  : "Choose a time to talk"}
            </h3>
            {stage === 3 ? (
              <div>
                <p>
                  {preview
                    ? "This is a simulated confirmation. The calendar opens the real TDX booking page."
                    : "Your request is in. Booking is a separate step. Use the same work email so we can match your brief."}
                </p>
                <a
                  className="af-button"
                  href={calendar}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    if (!hasTrackingConsent()) e.currentTarget.href = booking;
                    track("tdx_booking_click", "calendar");
                  }}
                >
                  Book a 15-minute discovery call ↗
                </a>
                <small>No appointment is booked until Calendly confirms it.</small>
              </div>
            ) : (
              <form id={"tdx-" + offer} data-hs-do-not-collect="true" onSubmit={send} onChange={start} method="post">
                <fieldset hidden={stage !== 1} disabled={busy}>
                  <label>
                    Your role
                    <select required name="role" defaultValue="">
                      <option disabled value="">
                        Select your role
                      </option>
                      {["Owner or founder", "Partner or executive", "Department lead", "Team member", "Other"].map(
                        (v) => (
                          <option key={v}>{v}</option>
                        ),
                      )}
                    </select>
                  </label>
                  <label>
                    Agency location
                    <select required name="country" defaultValue="">
                      <option disabled value="">
                        Select location
                      </option>
                      <option>United States</option>
                      <option value="Other">Outside the US</option>
                    </select>
                  </label>
                  <label>
                    {o.question}
                    <select name="need" required value={need} onChange={(e) => setNeed(e.target.value)}>
                      <option disabled value="">
                        Choose one
                      </option>
                      {o.needs.map((n) => (
                        <option key={n}>{n}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {o.extra}
                    <select name="extra" required defaultValue="">
                      <option disabled value="">
                        Choose one
                      </option>
                      {o.options.map((n) => (
                        <option key={n}>{n}</option>
                      ))}
                    </select>
                  </label>
                  <button className="af-button" type="submit">
                    Continue →
                  </button>
                </fieldset>
                <fieldset hidden={stage !== 2} disabled={busy || stage !== 2}>
                  <label>
                    Full name
                    <input name="name" required minLength={2} maxLength={90} autoComplete="name" />
                  </label>
                  <label>
                    Work email
                    <input name="email" required type="email" maxLength={254} autoComplete="email" />
                  </label>
                  <label>
                    {audit ? "Agency website" : "Agency name or website"}
                    <input
                      name="company"
                      required
                      minLength={2}
                      maxLength={160}
                      pattern={audit ? agencyWebsitePattern : undefined}
                      title={audit ? "Use your agency’s public website, such as agency.com" : undefined}
                      placeholder={audit ? "agency.com" : ""}
                      autoComplete={audit ? "url" : "organization"}
                    />
                  </label>
                  <label>
                    When would you like help?
                    <select name="timeline" defaultValue="" required>
                      <option value="" disabled>
                        Select timing
                      </option>
                      {["Within 30 days", "In 1–3 months", "Later this year", "Just researching"].map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </label>
                  <input name="fax" hidden autoComplete="off" tabIndex={-1} />
                  <label className="af-consent">
                    <input type="checkbox" required name="consent" />
                    <span>
                      Technocrats Digimate may store my details and email me about this request.{" "}
                      If you allow optional tracking, we share your hashed name and email with Meta for ad measurement.{" "}
                      <a href={site + "/privacy-policy"} rel="noreferrer" target="_blank">
                        Privacy policy
                      </a>
                    </span>
                  </label>
                  <button className="af-button" type="submit">
                    {busy ? "Sending…" : o.submit + " →"}
                  </button>
                  <button className="af-back" type="button" onClick={() => go(1)}>
                    ← Edit brief
                  </button>
                </fieldset>
                {error && (
                  <p className="af-error" role="alert">
                    {error}
                  </p>
                )}
              </form>
            )}
          </div>
        </section>
        <section className="af-wrap af-faq" id="questions">
          <h2>Common questions</h2>
          <div>
            {o.faq.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <footer className="af-wrap af-row">
        <span>Technocrats Digimate</span>
        <a href={site + "/privacy-policy"}>Privacy policy</a>
        {!preview && (
          <button type="button" onClick={openCookiePreferences}>
            Cookie settings
          </button>
        )}
        <a href="mailto:info@technocratsdigimate.com">Email TDX ↗</a>
      </footer>
    </div>
  );
}
