// Unit tests for TDX 2.0 pure logic (enquiry validation, lead body, calculator, recommender).
// Run: node --test scripts/test-tdx-site.mjs   (Node 22.18+ strips TypeScript types natively.)
import { test } from "node:test";
import assert from "node:assert/strict";
import { budgetsFor, validateEmail, validatePhone, normalisePhone, validateStepOne, buildLeadBody, newLeadEventId, JOURNEYS, eventIdFor, leadFingerprint, settleLead, isRetryable } from "../lib/site/enquiry.ts";
import { deliverOnce, __simulateRestart } from "../lib/site/lead-ledger.ts";
import { enqueueIntegrations, drainOutbox, outboxStatus, requeueDead, housekeeping, BACKOFF_MS, MAX_ATTEMPTS, __configureOutbox, __resetOutbox } from "../lib/site/lead-outbox.ts";
import { resolveDeployEnv, destinations } from "../lib/site/deploy-env.ts";
import { trackingModeFor } from "../lib/site/tracking-mode.ts";
import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Keep the ledger's claim file out of the shared temp dir while testing.
process.env.TDX_LEDGER_DIR = mkdtempSync(join(tmpdir(), "tdx-ledger-test-"));
import { calculate, PRESETS, CURRENCIES, formatMoney } from "../lib/site/calculator.ts";

test("international phone numbers are accepted with a country code", () => {
  for (const n of ["+1 416 555 0134", "+44 20 7946 0958", "+971 50 123 4567", "+61 2 9374 4000", "+49 30 901820"]) {
    assert.equal(validatePhone(n, "Other"), null, n);
  }
});

test("Indian 10-digit mobiles are accepted only when country is India", () => {
  assert.equal(validatePhone("98765 43210", "India"), null);
  assert.notEqual(validatePhone("98765 43210", "Canada"), null);
});

test("phone is optional but junk is rejected", () => {
  assert.equal(validatePhone("", "India"), null);
  assert.notEqual(validatePhone("12", "Canada"), null);
  assert.notEqual(validatePhone("+1 23", "Canada"), null);
  assert.notEqual(validatePhone("+1234567890123456", "Canada"), null);
  assert.match(normalisePhone(" +1 (416) 555-0134 "), /^\+1/);
});

test("budget bands follow country: INR for India, USD elsewhere", () => {
  assert.ok(budgetsFor("business", "India").every((b) => b.includes("₹") || b === "Not decided"));
  assert.ok(budgetsFor("business", "United Kingdom").some((b) => b.includes("US$")));
  assert.ok(!budgetsFor("business", "Canada").some((b) => b.includes("₹")));
});

test("agency and strategic journeys use their own option lists", () => {
  assert.deepEqual(budgetsFor("agency", "India"), JOURNEYS.agency.budgets);
  assert.deepEqual(budgetsFor("strategic", "Canada"), JOURNEYS.strategic.budgets);
});

test("email validation rejects malformed and placeholder domains", () => {
  assert.equal(validateEmail("founder@clinic.co.uk"), null);
  assert.notEqual(validateEmail("not-an-email"), null);
  assert.notEqual(validateEmail("a@example.com"), null);
  assert.notEqual(validateEmail(""), null);
});

test("step one requires the core fields and consent", () => {
  const errs = validateStepOne({ name: "", email: "", company: "", service: "", country: "", consent: false });
  assert.ok(Object.keys(errs).length >= 5);
  const ok = validateStepOne({ name: "A B", email: "a@b.io", company: "Acme", service: JOURNEYS.business.services[0], country: "Canada", consent: true });
  assert.deepEqual(ok, {});
});

test("lead body carries journey niche, answers and UTM for /api/leads", () => {
  const body = buildLeadBody(
    { name: "QA", email: "qa@b.io", company: "Acme", service: JOURNEYS.agency.services[0], country: "United Kingdom", budget: "3–5", timeline: "", phone: "+44 20 7946 0958", message: "", consent: true, journey: "agency", source: "test", pagePath: "/agency-partners" },
    { utm_source: "qa" }
  );
  assert.equal(body.niche, JOURNEYS.agency.niche);
  assert.equal(body.answers.journey, "agency");
  assert.equal(body.answers.location, "United Kingdom");
  assert.ok(JSON.stringify(body).includes("qa"));
});

test("calculator arithmetic is correct and safe on bad input", () => {
  const r = calculate({ spend: 5000, cpl: 50, closeRate: 10, dealValue: 1000 });
  assert.equal(r.leads, 100);
  assert.equal(r.customers, 10);
  assert.equal(r.revenue, 10000);
  assert.equal(r.roas, 2);
  assert.equal(r.cac, 500);
  const z = calculate({ spend: NaN, cpl: 0, closeRate: -5, dealValue: Infinity });
  assert.deepEqual(z, { leads: 0, customers: 0, revenue: 0, roas: 0, cac: 0 });
  assert.equal(calculate({ spend: 100, cpl: 1, closeRate: 500, dealValue: 1 }).customers, 100);
  assert.ok(PRESETS.INR.spend > 0 && PRESETS.USD.spend > 0);
});

test("each enquiry gets a unique Meta dedup event id that the server will accept", () => {
  const a = newLeadEventId();
  const b = newLeadEventId();
  assert.notEqual(a, b);
  for (const id of [a, b]) assert.match(id, /^tdx-[A-Za-z0-9-]{8,64}$/);
  const input = { journey: "business", name: "QA Test", email: "qa@example.org", company: "QA", service: "Performance marketing", country: "Canada", consent: true, source: "test", pagePath: "/contact" };
  assert.equal(buildLeadBody(input, {}, a).eventId, a);
  assert.equal("eventId" in buildLeadBody(input, {}), false);
});

// ---- QA-02: submission idempotency ----
function memStore() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}
const baseInput = { journey: "business", source: "contact", pagePath: "/contact", name: "QA Test", email: "qa@example.com", company: "example.com", phone: "+1 416 555 0134", country: "Canada", service: "Performance marketing", budget: "", timeline: "", message: "", consent: true };

test("a retry of the same answers reuses the eventId until the server confirms it", () => {
  const store = memStore();
  const fp = leadFingerprint(buildLeadBody(baseInput, {}));
  const a = eventIdFor(fp, store);
  const b = eventIdFor(fp, store); // retry, or reload then resubmit
  assert.equal(a, b);
  assert.equal(settleLead(a, store), true, "first confirmation is tracked");
  assert.equal(settleLead(a, store), false, "a second confirmation of the same id is not tracked again");
  assert.notEqual(eventIdFor(fp, store), a, "after confirmation a new enquiry gets a new id");
});

test("changed answers are a new enquiry with a new eventId", () => {
  const store = memStore();
  const a = eventIdFor(leadFingerprint(buildLeadBody(baseInput, {})), store);
  const b = eventIdFor(leadFingerprint(buildLeadBody({ ...baseInput, message: "Different" }, {})), store);
  assert.notEqual(a, b);
  assert.equal(leadFingerprint(buildLeadBody(baseInput, {}, "tdx-aaaaaaaa")), leadFingerprint(buildLeadBody(baseInput, {}, "tdx-bbbbbbbb")), "eventId is not part of the fingerprint");
});

test("only network, timeout, rate-limit and server errors are retried automatically", () => {
  for (const s of [0, 408, 429, 500, 502, 504]) assert.equal(isRetryable(s), true, String(s));
  for (const s of [200, 400, 403, 404]) assert.equal(isRetryable(s), false, String(s));
});

test("server ledger delivers concurrent and repeated requests with one id exactly once", async () => {
  __simulateRestart();
  let calls = 0;
  const deliver = async () => { calls++; await new Promise((r) => setTimeout(r, 20)); return { status: 200, body: { ok: true, duplicate: false } }; };
  const [x, y] = await Promise.all([deliverOnce("tdx-qa-0001-ledger", deliver), deliverOnce("tdx-qa-0001-ledger", deliver)]);
  const z = await deliverOnce("tdx-qa-0001-ledger", deliver);
  assert.equal(calls, 1);
  assert.equal(x.body.ok, true); assert.equal(y.body.replayed, true); assert.equal(z.body.replayed, true);
});

test("server ledger lets a failed delivery be retried", async () => {
  __simulateRestart();
  let calls = 0;
  const fail = async () => { calls++; return { status: 504, body: { ok: false } }; };
  const ok = async () => { calls++; return { status: 200, body: { ok: true, duplicate: true } }; };
  assert.equal((await deliverOnce("tdx-qa-0002-ledger", fail)).status, 504);
  assert.equal((await deliverOnce("tdx-qa-0002-ledger", ok)).body.ok, true);
  assert.equal(calls, 2);
});

// ── Deployment environment and destinations ──
const PROD_ENV = { LEAD_WEBHOOK_URL: "https://prod.example/receiver", META_CAPI_ACCESS_TOKEN: "prod-token", NOTIFICATION_EMAIL: "ops@example.com" };

test("deploy env: production only on the production hosts or when set explicitly", () => {
  assert.equal(resolveDeployEnv("technocratsdigimate.com", {}), "production");
  assert.equal(resolveDeployEnv("www.technocratsdigimate.com:443", {}), "production");
  assert.equal(resolveDeployEnv("agreeable-blanchedalmond-ferret-42.hostingersite.com", {}), "staging");
  assert.equal(resolveDeployEnv("127.0.0.1:3100", {}), "staging");
  assert.equal(resolveDeployEnv("", {}), "staging");
  assert.equal(resolveDeployEnv("anything", { TDX_DEPLOY_ENV: "production" }), "production");
  assert.equal(resolveDeployEnv("technocratsdigimate.com", { TDX_DEPLOY_ENV: "staging" }), "staging");
});

test("production keeps its existing HubSpot, pixel and receiver destinations", () => {
  const d = destinations("production", PROD_ENV);
  assert.deepEqual(d.hubspot, { portalId: "246581458", formGuid: "92e3fb71-11c2-400b-bef9-0f5b26e4637c" });
  assert.equal(d.capi.pixelId, "357870675925394");
  assert.equal(d.capi.testEventCode, undefined);
  assert.equal(d.webhookUrl, PROD_ENV.LEAD_WEBHOOK_URL);
  assert.equal(destinations("production", {}).capi, null, "no CAPI without a token, as before");
});

test("a preview that inherits production variables reaches no production destination", () => {
  const d = destinations("staging", PROD_ENV);
  assert.equal(d.hubspot, null); assert.equal(d.capi, null); assert.equal(d.webhookUrl, undefined);
  assert.equal(d.notificationEmail, undefined); assert.equal(d.sheetUrl, undefined);
});

test("staging destinations come only from *_STAGING variables and cannot point at production", () => {
  const env = {
    LEAD_WEBHOOK_URL_STAGING: "https://script.google.com/macros/s/staging/exec",
    HUBSPOT_STAGING_PORTAL_ID: "99999999", HUBSPOT_STAGING_FORM_GUID: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
    META_CAPI_STAGING_ACCESS_TOKEN: "t", META_CAPI_STAGING_PIXEL_ID: "111", META_CAPI_STAGING_TEST_EVENT_CODE: "TEST123",
  };
  const d = destinations("staging", env);
  assert.equal(d.webhookUrl, env.LEAD_WEBHOOK_URL_STAGING);
  assert.deepEqual(d.hubspot, { portalId: "99999999", formGuid: env.HUBSPOT_STAGING_FORM_GUID });
  assert.deepEqual(d.capi, { pixelId: "111", token: "t", testEventCode: "TEST123" });
  assert.equal(destinations("staging", { ...env, HUBSPOT_STAGING_PORTAL_ID: "246581458" }).hubspot, null, "production portal refused");
  assert.equal(destinations("staging", { ...env, META_CAPI_STAGING_TEST_EVENT_CODE: "" }).capi, null, "staging CAPI needs a Test Events code");
});

// ── Durable delivery outbox ──
function fakeProviders(script) {
  const calls = [];
  const fetchFn = async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body) });
    const next = script.length ? script.shift() : 200;
    if (next === "throw") throw Object.assign(new Error("timeout"), { name: "AbortError" });
    return new Response(next === 200 ? '{"ok":true}' : '{"error":"x"}', { status: next });
  };
  return { calls, fetchFn };
}
let clock = 1_800_000_000_000;
const HS_JOB = { provider: "hubspot", env: "staging", target: { portalId: "99999999", formGuid: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee" }, body: { fields: [{ name: "email", value: "qa@example.com" }] } };
const CAPI_JOB = { provider: "capi", env: "staging", target: { pixelId: "111", testEventCode: "TEST123" }, body: { data: [{ event_name: "Lead", event_id: "tdx-qa-capi" }] } };
function outboxSetup(script) {
  __resetOutbox();
  clock = 1_800_000_000_000;
  const p = fakeProviders(script);
  __configureOutbox({ fetch: p.fetchFn, now: () => clock });
  return p;
}

test("outbox: each lead id is claimed once, across restarts and repeated requests", async () => {
  const p = outboxSetup([]);
  assert.equal(enqueueIntegrations("tdx-qa-0101-outbox", [HS_JOB]), true);
  assert.equal(enqueueIntegrations("tdx-qa-0101-outbox", [HS_JOB]), false);
  __simulateRestart(); // in-process state gone; the claim is on disk
  assert.equal(enqueueIntegrations("tdx-qa-0101-outbox", [HS_JOB]), false);
  assert.equal(enqueueIntegrations("bad id\n../x", [HS_JOB]), false, "unsafe ids refused");
  await Promise.all([drainOutbox(), drainOutbox()]);
  assert.equal(p.calls.length, 1, "one HubSpot request in total");
  assert.equal(outboxStatus().pending, 0);
});

test("outbox: a failed provider request is retried with backoff until it succeeds", async () => {
  const p = outboxSetup([503, "throw", 200]);
  enqueueIntegrations("tdx-qa-0102-outbox", [HS_JOB]);
  let r = await drainOutbox();
  assert.deepEqual([r.sent, r.retried], [0, 1]);
  r = await drainOutbox();
  assert.equal(r.retried + r.sent, 0, "not due before backoff");
  clock += BACKOFF_MS[0];
  r = await drainOutbox(); assert.equal(r.retried, 1, "network error / timeout is retried");
  __simulateRestart(); // a restart between attempts keeps the job
  clock += BACKOFF_MS[1];
  r = await drainOutbox(); assert.equal(r.sent, 1);
  assert.equal(p.calls.length, 3);
  assert.equal(outboxStatus().pending + outboxStatus().dead, 0);
});

test("outbox: permanent rejections and exhausted retries are kept for reconciliation, never dropped", async () => {
  outboxSetup([400]);
  enqueueIntegrations("tdx-qa-0103-outbox", [HS_JOB]);
  await drainOutbox();
  let st = outboxStatus();
  assert.equal(st.dead, 1); assert.equal(st.deadJobs[0].lastStatus, 400);
  assert.equal(requeueDead("tdx-qa-0103-outbox", "hubspot"), true);
  const r = await drainOutbox(); assert.equal(r.sent, 1, "operator re-queue delivers it");

  outboxSetup(Array(MAX_ATTEMPTS).fill(500));
  enqueueIntegrations("tdx-qa-0104-outbox", [HS_JOB]);
  for (let i = 0; i < MAX_ATTEMPTS; i++) { await drainOutbox(); clock += 25 * 3_600_000; }
  st = outboxStatus();
  assert.equal(st.dead, 1); assert.equal(st.deadJobs[0].attempts, MAX_ATTEMPTS);
});

test("outbox: CAPI uses the test event code and the token is never written to disk", async () => {
  process.env.META_CAPI_STAGING_ACCESS_TOKEN = "secret-staging-token";
  const p = outboxSetup([503, 200]);
  enqueueIntegrations("tdx-qa-0105-outbox", [CAPI_JOB]);
  await drainOutbox();
  const dir = join(process.env.TDX_LEDGER_DIR, "jobs");
  for (const f of readdirSync(dir)) assert.doesNotMatch(readFileSync(join(dir, f), "utf8"), /secret-staging-token/);
  clock += BACKOFF_MS[0]; await drainOutbox();
  assert.equal(p.calls.length, 2);
  assert.match(p.calls[1].url, /graph\.facebook\.com\/v19\.0\/111\/events\?access_token=secret-staging-token/);
  assert.equal(p.calls[1].body.test_event_code, "TEST123");
  assert.equal(p.calls[1].body.data[0].event_id, "tdx-qa-capi", "same event id on every attempt, so Meta deduplicates");
  delete process.env.META_CAPI_STAGING_ACCESS_TOKEN;
});

test("outbox: personal data in undelivered jobs is removed after the retention period", async () => {
  outboxSetup([400]);
  enqueueIntegrations("tdx-qa-0106-outbox", [HS_JOB]);
  await drainOutbox();
  clock += 8 * 24 * 3_600_000;
  housekeeping();
  const dir = join(process.env.TDX_LEDGER_DIR, "jobs");
  for (const f of readdirSync(dir)) assert.doesNotMatch(readFileSync(join(dir, f), "utf8"), /qa@example\.com/);
  assert.equal(enqueueIntegrations("tdx-qa-0106-outbox", [HS_JOB]), true, "expired claim no longer blocks");
});

test("every calculator currency formats correctly and has valid slider ranges", () => {
  const expect = { USD: "$", INR: "₹", GBP: "£", EUR: "€", AED: "AED", AUD: "$", CAD: "$", SGD: "$" };
  for (const c of CURRENCIES) {
    const p = PRESETS[c];
    assert.ok(formatMoney(1234, c).includes(expect[c]), `${c}: ${formatMoney(1234, c)}`);
    for (const [v, max] of [[p.spend, p.spendMax], [p.cpl, p.cplMax], [p.dealValue, p.dealMax]]) assert.ok(v > 0 && v <= max, c);
    // Results are the same arithmetic in every currency: no hidden exchange rates.
    const r = calculate(p);
    assert.equal(Math.round(r.leads * 1000) / 1000, Math.round((p.spend / p.cpl) * 1000) / 1000);
  }
});

test("tracking loads the live GTM container only on production hosts", () => {
  assert.equal(trackingModeFor("technocratsdigimate.com", "", ""), "production");
  assert.equal(trackingModeFor("WWW.technocratsdigimate.com", "", ""), "production");
  // Hostinger preview, localhost and look-alike hosts load nothing by default.
  for (const h of ["agreeable-blanchedalmond-ferret-42.hostingersite.com", "localhost", "127.0.0.1", "technocratsdigimate.com.evil.test"]) {
    assert.equal(trackingModeFor(h, "", ""), "off");
  }
  // A GTM environment (not the live container) can be enabled for staging; malformed values cannot.
  assert.equal(trackingModeFor("localhost", "Abc123_-xyz", "env-7"), "staging");
  assert.equal(trackingModeFor("localhost", "x&gtm_auth=1", "env-7"), "off");
  assert.equal(trackingModeFor("localhost", "Abc123_-xyz", "live"), "off");
});
