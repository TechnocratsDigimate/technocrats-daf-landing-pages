// First/last-touch attribution: detection, merging, consent, privacy and the HubSpot fallback. No network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import "../../public/assets/td-attribution.js";
import { hubspotAttributionFields, hubspotContext, readAttribution, utmFromAttribution } from "../../lib/site/attribution.ts";
import { withoutAttributionFields } from "../../lib/site/lead-outbox.ts";

const { detect, merge } = globalThis.tdAttribution;
const land = (search = "", referrer = "", path = "/blog/post") => detect({ search, referrer, host: "technocratsdigimate.com", path });
const brief = (t) => t && [t.t, t.c, t.s].join("|");

test("each supported source is classified as organic, paid, referral or direct", () => {
  const cases = [
    ["", "https://www.google.com/", "organic|organic_search|google"],
    ["", "https://www.google.co.in/", "organic|organic_search|google"],
    ["?gclid=abc", "https://www.google.com/", "paid|paid|google"],
    ["?utm_source=google&utm_medium=cpc&gclid=abc", "", "paid|paid|google"],
    ["?utm_source=meta&utm_medium=paid_social&fbclid=x", "https://l.facebook.com/", "paid|paid|meta"],
    ["?fbclid=x", "https://l.facebook.com/", "organic|organic_social|facebook"],
    ["?fbclid=x", "", "organic|organic_social|meta"],
    ["", "https://l.instagram.com/", "organic|organic_social|instagram"],
    ["", "https://www.linkedin.com/", "organic|organic_social|linkedin"],
    ["", "android-app://com.linkedin.android/", "organic|organic_social|linkedin"],
    ["", "https://www.youtube.com/", "organic|organic_video|youtube"],
    ["", "https://out.reddit.com/", "organic|community|reddit"],
    ["", "https://t.co/", "organic|organic_social|x"],
    ["", "https://www.quora.com/", "organic|community|quora"],
    ["", "https://someone.substack.com/", "organic|newsletter|substack"],
    ["", "https://web.whatsapp.com/", "organic|messaging|whatsapp"],
    ["", "https://mail.google.com/", "organic|email|email"],
    ["", "https://chatgpt.com/", "referral|ai_referral|chatgpt.com"],
    ["?utm_source=chatgpt.com", "", "referral|ai_referral|chatgpt.com"],
    ["", "https://gemini.google.com/", "referral|ai_referral|gemini.google.com"],
    ["", "https://www.perplexity.ai/", "referral|ai_referral|perplexity.ai"],
    ["?src=partner&utm_source=partner&utm_medium=referral&utm_campaign=tdx_global_organic", "", "referral|referral|partner"],
    ["?src=linkedin&utm_source=linkedin&utm_medium=organic&utm_campaign=scale100", "", "organic|organic_social|linkedin"],
    ["?src=linkedin", "", "organic|organic_social|linkedin"],
    ["", "https://some-blog.example/", "referral|referral|some-blog.example"],
    ["", "", "direct|direct|"],
    ["?src=constructor", "", "direct|direct|"],
    ["?utm_source=mystery&utm_medium=foo", "", "unknown|unknown|mystery"],
  ];
  for (const [search, ref, want] of cases) assert.equal(brief(land(search, ref)), want, `${search} ${ref}`);
});

test("internal navigation, subdomains, sign-in, booking and payment returns are not new touches", () => {
  for (const ref of ["https://technocratsdigimate.com/", "https://www.technocratsdigimate.com/x", "https://tdxlive.technocratsdigimate.com/",
    "https://accounts.google.com/", "https://calendly.com/", "https://api.razorpay.com/"]) assert.equal(land("", ref), null, ref);
  assert.equal(brief(land("", "https://nottechnocratsdigimate.com/")), "referral|referral|nottechnocratsdigimate.com");
});

test("first touch is written once; last touch follows real sources but never a direct visit", () => {
  let c = merge(null, land("?utm_source=linkedin&utm_medium=organic_social&utm_campaign=a", "", "/scale"), "/scale", "2026-12-23T10:00Z");
  c = merge(c, land(), "/", "2026-12-24T10:00Z");
  assert.equal(c.l.s, "linkedin");
  c = merge(c, land("", "https://chatgpt.com/", "/contact"), "/contact", "2026-12-25T10:00Z");
  assert.deepEqual([c.f.s, c.f.n, c.f.l, c.l.s, c.l.l], ["linkedin", "a", "/scale", "chatgpt.com", "/contact"]);
  assert.deepEqual(merge(c, null, "/x", "2026-12-26T10:00Z"), c, "internal page keeps both");
});

test("consent given after the landing page was left is unknown, not direct", () => {
  assert.equal(merge(null, null, "/contact", "2026-12-23T10:00Z").f.t, "unknown");
});

test("emails, phone numbers and formulas never survive; long ad ids do", () => {
  const t = land("?utm_source=meta&utm_medium=paid_social&utm_campaign=a@b.com&utm_content=%3DHYPERLINK(1)&utm_term=%2B91 98765 43210");
  assert.deepEqual([t.n, t.o, t.k], ["", "", ""]);
  assert.equal(land("?utm_source=meta&utm_campaign=120211234567890123").n, "120211234567890123");
  assert.equal(land("?utm_source=meta&utm_campaign=Leads (IN) | Dec").n, "Leads (IN) | Dec");
  assert.equal(land("", "", "/x?email=a@b.com").l, "/");
});

const jar = (o) => ({ get: (k) => (o[k] === undefined ? undefined : { value: o[k] }) });
const cookie = (c) => encodeURIComponent(JSON.stringify(c));
const saved = merge(merge(null, land("?utm_source=linkedin&utm_medium=organic_social&utm_campaign=a&utm_content=b&utm_term=c", "", "/scale"), "/scale", "2026-12-23T10:00Z"),
  land("?gclid=1", "https://www.google.com/", "/contact"), "/contact", "2026-12-24T10:00Z");

test("server ignores the cookie without consent and re-validates it with consent", () => {
  assert.deepEqual(readAttribution(jar({ td_attribution: cookie(saved) })), { status: "no_consent" });
  assert.deepEqual(readAttribution(jar({ td_tracking_consent: "rejected", td_attribution: cookie(saved) })), { status: "no_consent" });
  assert.deepEqual(readAttribution(jar({ td_tracking_consent: "accepted", td_attribution: "%7Bbroken" })), { status: "not_recorded" });
  const forged = { v: 1, f: { ...saved.f, s: "=1+1", n: "x@y.com", l: "javascript:1", r: "<b>" }, l: saved.l };
  const a = readAttribution(jar({ td_tracking_consent: "accepted", td_attribution: cookie(forged) }));
  assert.deepEqual([a.firstTouch.source, a.firstTouch.campaign, a.firstTouch.landingPage, a.firstTouch.referringDomain], ["", "", "", ""]);
  assert.equal(readAttribution(jar({ td_tracking_consent: "accepted", td_attribution: cookie({ ...saved, l: { ...saved.l, t: "evil" } }) })).status, "not_recorded");
});

test("sheet columns carry the last touch; direct is labelled and unknown stays blank", () => {
  const read = (c) => readAttribution(jar({ td_tracking_consent: "accepted", td_attribution: cookie(c) }));
  assert.deepEqual(utmFromAttribution(read(saved)), { utm_source: "google", utm_medium: "cpc", utm_campaign: "", utm_content: "", utm_term: "" });
  assert.deepEqual(utmFromAttribution(read(merge(null, land(), "/", "2026-12-23T10:00Z"))), { utm_source: "(direct)", utm_medium: "(none)" });
  assert.equal(utmFromAttribution(read(merge(null, null, "/", "2026-12-23T10:00Z"))), undefined);
});

test("HubSpot gets our own td_ fields only, a tagged page address and no visitor cookie", () => {
  const a = readAttribution(jar({ td_tracking_consent: "accepted", td_attribution: cookie(saved), hubspotutk: "a".repeat(32) }));
  const fields = hubspotAttributionFields(a);
  assert.ok(fields.length && fields.every((f) => f.name.startsWith("td_") && f.value));
  assert.deepEqual(fields.find((f) => f.name === "td_first_touch_source"), { name: "td_first_touch_source", value: "linkedin" });
  assert.match(fields.find((f) => f.name === "td_first_touch_details").value, /content: b; term: c; landing page: \/scale/);
  const ctx = hubspotContext("/contact", a);
  assert.deepEqual(ctx, { pageUri: "https://technocratsdigimate.com/contact?utm_source=google&utm_medium=cpc" });
  assert.deepEqual(hubspotContext("//evil.example/", { status: "no_consent" }), { pageUri: "https://technocratsdigimate.com/" });
  assert.deepEqual(hubspotAttributionFields({ status: "no_consent" }), []);
  assert.deepEqual(withoutAttributionFields({ fields: [{ name: "email" }, ...fields], context: ctx }), { fields: [{ name: "email" }], context: ctx });
});

function browser({ cookies = {}, search = "", referrer = "", path = "/" } = {}) {
  const store = { ...cookies }, handlers = {};
  const env = {
    URL, URLSearchParams, Date, JSON, Object, setTimeout: (f) => f(),
    location: { search, hostname: "technocratsdigimate.com", pathname: path, protocol: "https:" },
    document: {
      referrer, addEventListener: (n, f) => { handlers["doc:" + n] = f; },
      get cookie() { return Object.entries(store).map(([k, v]) => `${k}=${v}`).join("; "); },
      set cookie(line) {
        const [pair, ...rest] = line.split("; "), i = pair.indexOf("=");
        assert.ok(rest.includes("SameSite=Lax") && rest.includes("Secure"));
        if (rest.includes("Max-Age=0")) delete store[pair.slice(0, i)]; else store[pair.slice(0, i)] = pair.slice(i + 1);
      },
    },
  };
  env.window = { addEventListener: (n, f) => { handlers[n] = f; } };
  env.encodeURIComponent = encodeURIComponent; env.decodeURIComponent = decodeURIComponent;
  runInNewContext(readFileSync(new URL("../../public/assets/td-attribution.js", import.meta.url), "utf8"), env);
  return { store, fire: (n) => handlers[n]() };
}

test("nothing is stored before consent; accepting saves the landing source; withdrawing deletes it", () => {
  const b = browser({ search: "?utm_source=reddit&utm_medium=community", path: "/scale" });
  assert.equal(b.store.td_attribution, undefined);
  b.store.td_tracking_consent = "accepted"; b.fire("td-cookie-consent-changed");
  assert.equal(JSON.parse(decodeURIComponent(b.store.td_attribution)).f.s, "reddit");
  b.store.td_tracking_consent = "rejected"; b.fire("doc:click");
  assert.equal(b.store.td_attribution, undefined);
});

test("personal data is kept out of page addresses sent to analytics", () => {
  for (const f of ["app/audit/AuditShortForm.tsx", "app/(site)/free-growth-audit/AuditForm.tsx", "app/performance-marketing-survival-kit/PmskForm.tsx",
    "app/courses/[slug]/RazorpayCheckout.tsx", "app/thank-you/real-estate/page.tsx", "app/thank-you/study-abroad/page.tsx"]) {
    assert.doesNotMatch(readFileSync(new URL("../../" + f, import.meta.url), "utf8"), /thank-you[^`"]*name=|&name=/, f);
  }
});

test("HubSpot refusing the attribution fields never loses or duplicates the lead", async () => {
  const outbox = await import("../../lib/site/lead-outbox.ts");
  const { mkdtempSync } = await import("node:fs"), { tmpdir } = await import("node:os"), { join } = await import("node:path");
  const previous = process.env.TDX_LEDGER_DIR;
  process.env.TDX_LEDGER_DIR = mkdtempSync(join(tmpdir(), "tdx-attribution-"));
  const run = async (id, answer) => {
    const calls = [];
    outbox.__configureOutbox({ fetch: async (_url, init) => { const b = JSON.parse(init.body); calls.push(b); return answer(b); } });
    const job = { provider: "hubspot", env: "staging", target: { portalId: "99999999", formGuid: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee" },
      body: { fields: [{ name: "email", value: "qa@example.com" }, { name: "td_first_touch_source", value: "linkedin" }], context: { pageUri: "https://technocratsdigimate.com/contact" } } };
    outbox.stageIntegrations("staging", id, [job]);
    outbox.confirmIntegrations("staging", id);
    return { calls, report: await outbox.drainOutbox("staging") };
  };
  const hasTd = (b) => b.fields.some((f) => f.name.startsWith("td_"));
  const refused = await run("tdx-qa-attribution-1", (b) => hasTd(b)
    ? Response.json({ errors: [{ errorType: "FIELD_NOT_IN_FORM_DEFINITION" }] }, { status: 400 }) : Response.json({}));
  assert.deepEqual([refused.calls.length, refused.report.sent, hasTd(refused.calls[1]), refused.calls[1].fields[0].value], [2, 1, false, "qa@example.com"]);
  const accepted = await run("tdx-qa-attribution-2", () => Response.json({}));
  assert.deepEqual([accepted.calls.length, accepted.report.sent, hasTd(accepted.calls[0])], [1, 1, true]);
  outbox.__resetOutbox();
  if (previous === undefined) delete process.env.TDX_LEDGER_DIR; else process.env.TDX_LEDGER_DIR = previous;
});

test("SCALE source line is short, plain text and honest about missing consent", async () => {
  const { attributionSummary } = await import("../../lib/site/attribution.ts");
  assert.equal(attributionSummary({ status: "no_consent" }), "source not recorded (no consent)");
  const line = attributionSummary(readAttribution(jar({ td_tracking_consent: "accepted", td_attribution: cookie(saved) })));
  assert.equal(line, "last: paid / google | first: organic / linkedin / a");
  const env = {};
  runInNewContext(readFileSync(new URL("../../integrations/apps-script/scale.gs", import.meta.url), "utf8") + ";out={ok:scaleSource_(x),none:scaleSource_(undefined),bad:scaleSource_('=1+1<')}", Object.assign(env, { x: line, out: null }));
  assert.equal(env.out.ok, "/scale | " + line);
  assert.deepEqual([env.out.none, env.out.bad], ["/scale", "/scale"]);
});

test("workshop page has no tag manager code of its own; it loads only through the consent script", () => {
  const page = readFileSync(new URL("../../app/growth-ai-workshop/route.ts", import.meta.url), "utf8");
  assert.doesNotMatch(page, /googletagmanager|gtm\.start|GTM-/);
  assert.match(page, /td-gtm-consent\.js/);
});

test("payment attribution is added only after the signature check and never awaited", () => {
  const s = readFileSync(new URL("../../app/api/payments/verify/route.ts", import.meta.url), "utf8");
  assert.ok(s.indexOf("readAttribution(request") > s.indexOf("Payment verification failed"));
  assert.doesNotMatch(s, /await logPurchase/);
});

test("team devices are labelled for the GA4 internal filter; visitors never are", () => {
  const code = readFileSync(new URL("../../public/assets/td-attribution.js", import.meta.url), "utf8");
  function visit(search, cookies = "") {
    const jarMap = new Map(cookies ? cookies.split("; ").map((c) => c.split("=")) : []);
    const window = { addEventListener() {} };
    const document = { referrer: "", readyState: "loading", addEventListener() {}, get cookie() { return [...jarMap].map((c) => c.join("=")).join("; "); },
      set cookie(v) { const [k, val] = v.split(";")[0].split("="); if (/Max-Age=0/.test(v)) jarMap.delete(k); else jarMap.set(k, val); } };
    let url = "";
    runInNewContext(code, { window, document, location: { search, hostname: "technocratsdigimate.com", pathname: "/scale", protocol: "https:", hash: "" },
      history: { state: null, replaceState: (_, __, u) => { url = u; } }, URL, URLSearchParams, setTimeout });
    return { layer: Array.from(window.dataLayer || [], (a) => JSON.stringify([...a])), cookie: document.cookie, url };
  }
  const set = '["set",{"traffic_type":"internal"}]';
  assert.deepEqual(visit("").layer, []);
  assert.deepEqual(visit("?tdx_device=true").layer, []);
  const on = visit("?src=home&tdx_device=internal");
  assert.deepEqual([on.layer, on.cookie, on.url], [[set], "td_internal=1", "/scale?src=home"]);
  assert.deepEqual(visit("", "td_internal=1").layer, [set]);
  const off = visit("?tdx_device=visitor", "td_internal=1");
  assert.deepEqual([off.layer, off.cookie], [[], ""]);
});
