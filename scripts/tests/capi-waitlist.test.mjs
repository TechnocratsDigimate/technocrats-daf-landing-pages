// Meta CAPI rules and the workshop waitlist. Run through scripts/test-tdx-site.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { capiLeadBody, metaPhone } from "../../lib/site/capi.ts";
import { WAITLIST_CONSENT, WAITLIST_FORM, WAITLIST_INDUSTRIES, WAITLIST_ROLES, waitlistRequest } from "../../lib/site/workshop-waitlist.ts";

const src = (p) => readFileSync(new URL("../../" + p, import.meta.url), "utf8");
const sha = (v) => createHash("sha256").update(v).digest("hex");
const ID = "tdx-0b6f1c1e-8a53-4a3e-9f0a-2f1f3a1b2c3d";
const lead = { consent: true, eventId: ID, email: " A@B.io ", phone: "9876543210", pagePath: "/audit", niche: "x", funnelType: "growth" };

test("CAPI: nothing is sent without consent or without the browser's event id", () => {
  assert.equal(capiLeadBody({ ...lead, consent: false }), null);
  for (const eventId of ["", "lead-123", "tdx-<x>"]) assert.equal(capiLeadBody({ ...lead, eventId }), null);
});

test("CAPI: the event carries the shared id and only hashed contact details", () => {
  const body = capiLeadBody({ ...lead, userAgent: "UA", fbp: "fb.1.1700000000000.123456789", fbc: "<bad>" });
  const e = body.data[0];
  assert.equal(e.event_id, ID);
  assert.equal(e.user_data.em, sha("a@b.io"));
  assert.equal(e.user_data.ph, sha("919876543210"));
  assert.deepEqual([e.user_data.client_user_agent, e.user_data.fbp, e.user_data.fbc], ["UA", "fb.1.1700000000000.123456789", undefined]);
  assert.doesNotMatch(JSON.stringify(body), /b\.io|9876543210/);
  assert.equal(metaPhone("+1 415 555 0134"), "14155550134");
  assert.equal(metaPhone("+971 50 123 4567"), "971501234567");
});

test("CAPI: the lead route uses this rule for every funnel", () => {
  const route = src("app/api/leads/route.ts");
  assert.match(route, /const analyticsConsent = request\.cookies\.get\("td_tracking_consent"\)\?\.value === "accepted"/);
  assert.equal(route.match(/provider: "capi"/g).length, 1);
  assert.match(route, /if \(dest\.capi && capiBody\)/);
  assert.doesNotMatch(route + src("lib/site/lead-outbox.ts"), /v19\.0\//);
});

test("Pixel: every form we may change sends its Lead with an event id", () => {
  for (const f of ["app/audit/AuditShortForm.tsx", "app/free-google-ai-tool/GuideForm.tsx"]) {
    const s = src(f);
    for (const call of s.match(/fbq\("track", "Lead".*$/gm)) assert.match(call, /eventID: lead\.eventId/, f);
    assert.match(s, /firstConfirmation\(\) && hasTrackingConsent\(\)/, f);
  }
  for (const f of ["app/(site)/free-growth-audit/AuditForm.tsx", "app/performance-marketing-survival-kit/PmskForm.tsx"]) {
    assert.match(src(f), /if \(lead\.firstConfirmation\(\)\) tdxTrackLead\(lead\.eventId\)/, f);
    assert.doesNotMatch(src(f), /trackLeadSubmitted/, f);
  }
});

const valid = { formType: WAITLIST_FORM, consentStatus: WAITLIST_CONSENT, eventId: ID,
  answers: { name: "Asha  Rao", whatsapp: "98765 43210", email: "Asha@clinic.co.uk", role: WAITLIST_ROLES[0], industry: WAITLIST_INDUSTRIES[0], extra: "x" } };

test("waitlist: valid answers are rebuilt from an allowlist", () => {
  const { body } = waitlistRequest(valid);
  assert.deepEqual([body.answers.name, body.answers.whatsapp, body.answers.email], ["Asha Rao", "+919876543210", "asha@clinic.co.uk"]);
  assert.equal(body.answers.extra, undefined);
  assert.equal(body.answers.marketingConsent, "not_given");
});

test("waitlist: missing consent, bad contact details and formulas are refused", () => {
  const bad = (patch, answers) => waitlistRequest({ ...valid, ...patch, answers: { ...valid.answers, ...answers } });
  for (const r of [bad({ consentStatus: "contact_consent_accepted" }), bad({ eventId: "x" }), bad({}, { name: "=HYPERLINK(1)" }),
    bad({}, { whatsapp: "12345" }), bad({}, { email: "a@b" }), bad({}, { role: "Hacker" }), bad({}, { industry: "" }), waitlistRequest({})]) {
    assert.ok(r.error); assert.equal(r.body, undefined);
  }
});

const pageHtml = () => src("app/growth-ai-workshop/route.ts").split("const html = `")[1].split("\n`;")[0];

test("workshop page makes no seat, payment or date claim", () => {
  assert.doesNotMatch(pageHtml(), /\[DATE\]|seats? (left|reserved)|\d+ of 60|60 Seats|Razorpay|You're In|3,999|within 5 minutes/i);
  for (const o of [...WAITLIST_ROLES, ...WAITLIST_INDUSTRIES]) assert.ok(pageHtml().includes(`<option>${o}</option>`), o);
  assert.match(pageHtml(), /id="fconsent">/);
});

test("workshop form shows success only after the server confirms, and tracks only with consent", async () => {
  const js = pageHtml().split("// ── WAITLIST ──")[1].split("// ── SCROLL REVEAL ──")[0];
  async function run({ ok, consent, times = 1 }) {
    const el = {}; const get = (id) => (el[id] ??= { value: id === "frole" ? "Other" : id === "findustry" ? "Other" : "v", checked: true, style: {}, hidden: true, focus() {}, addEventListener(_, f) { this.on = f; } });
    const ids = [], win = { dataLayer: [], fb: [] }; win.fbq = (...a) => win.fb.push(a);
    runInNewContext(js, { document: { getElementById: get }, window: win, crypto: { randomUUID: () => ID.slice(4) }, location: { pathname: "/growth-ai-workshop" },
      localStorage: { getItem: () => (consent ? "accepted" : null) },
      fetch: async (_, o) => { ids.push(JSON.parse(o.body).eventId); return { ok, json: async () => ({ ok, message: ok ? "" : "No" }) }; } });
    for (let i = 0; i < times; i++) await get("regForm").on({ preventDefault() {} });
    return { el, win, ids };
  }
  const good = await run({ ok: true, consent: true });
  assert.equal(good.el.formSuccess.style.display, "block");
  assert.equal(good.win.dataLayer[0].event, "lead_submitted");
  assert.equal(good.win.fb[0][3].eventID, good.ids[0]);
  assert.doesNotMatch(JSON.stringify(good.win), /whatsapp|email/);
  const quiet = await run({ ok: true, consent: false });
  assert.deepEqual([quiet.win.dataLayer.length, quiet.win.fb.length], [0, 0]);
  const failed = await run({ ok: false, consent: true, times: 2 });
  assert.equal(failed.el.formSuccess, undefined);
  assert.equal(failed.el.formError.hidden, false);
  assert.equal(failed.ids[0], failed.ids[1], "a retry keeps the id");
  assert.equal(failed.win.dataLayer.length, 0);
});
