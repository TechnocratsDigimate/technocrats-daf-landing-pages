// Unit tests for TDX 2.0 pure logic (enquiry validation, lead body, calculator, recommender).
// Run: node --test scripts/test-tdx-site.mjs   (Node 22.18+ strips TypeScript types natively.)
import { test } from "node:test";
import assert from "node:assert/strict";
import { budgetsFor, validateEmail, validatePhone, normalisePhone, validateStepOne, buildLeadBody, newLeadEventId, JOURNEYS, eventIdFor, leadFingerprint, settleLead, isRetryable } from "../lib/site/enquiry.ts";
import { deliverOnce, __simulateRestart } from "../lib/site/lead-ledger.ts";
import { enqueueIntegrations, stageIntegrations, confirmIntegrations, activateOutbox, drainOutbox, outboxStatus, outboxHealth, requeueDead, housekeeping, OutboxUnavailable, BACKOFF_MS, MAX_ATTEMPTS, __configureOutbox, __resetOutbox } from "../lib/site/lead-outbox.ts";
import { resolveDeployEnv, resolveDeployment, destinations } from "../lib/site/deploy-env.ts";
import { trackingModeFor } from "../lib/site/tracking-mode.ts";
import { qaClassFor } from "../lib/site/qa-class.ts";
import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, writeFileSync, utimesSync } from "node:fs";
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
const H = (h) => ({ get: (n) => h[n.toLowerCase()] ?? null });
const PREVIEW = "agreeable-blanchedalmond-ferret-42.hostingersite.com";

test("deploy env: production only on a production Host header", () => {
  assert.equal(resolveDeployEnv("technocratsdigimate.com", {}), "production");
  assert.equal(resolveDeployEnv("www.technocratsdigimate.com:443", {}), "production");
  assert.equal(resolveDeployEnv(PREVIEW, {}), "staging");
  assert.equal(resolveDeployEnv("127.0.0.1:3100", {}), "staging");
  assert.equal(resolveDeployEnv("technocratsdigimate.com.evil.test", {}), "staging");
  assert.equal(resolveDeployEnv("", {}), null, "missing Host is refused");
});

test("deploy env: an inherited TDX_DEPLOY_ENV=production never makes a non-production host production", () => {
  assert.equal(resolveDeployEnv(PREVIEW, { TDX_DEPLOY_ENV: "production" }), null);
  assert.deepEqual(resolveDeployment(H({ host: PREVIEW }), { ...PROD_ENV, TDX_DEPLOY_ENV: "production" }), { ok: false, reason: "explicit_env_conflict" });
  assert.deepEqual(resolveDeployment(H({ host: "technocratsdigimate.com" }), { TDX_DEPLOY_ENV: "staging" }), { ok: false, reason: "explicit_env_conflict" });
  assert.deepEqual(resolveDeployment(H({ host: "technocratsdigimate.com" }), { TDX_DEPLOY_ENV: "prod" }), { ok: false, reason: "explicit_env_invalid" });
  assert.deepEqual(resolveDeployment(H({ host: "technocratsdigimate.com" }), { TDX_DEPLOY_ENV: "production" }), { ok: true, env: "production" });
});

test("deploy env: a forwarded host that disagrees with Host is refused (spoofing on the preview)", () => {
  // Verified on the Hostinger preview: a client-sent X-Forwarded-Host reaches the app unchanged.
  for (const h of [
    { host: PREVIEW, "x-forwarded-host": "technocratsdigimate.com" },
    { host: PREVIEW, "x-forwarded-host": `${PREVIEW}, technocratsdigimate.com` },
    { host: PREVIEW, forwarded: 'for=1.2.3.4;host="www.technocratsdigimate.com"' },
    { host: "technocratsdigimate.com", "x-forwarded-host": PREVIEW },
  ]) assert.deepEqual(resolveDeployment(H(h), PROD_ENV), { ok: false, reason: "forwarded_host_mismatch" }, JSON.stringify(h));
  // Consistent values (what Next.js itself sets) are accepted.
  assert.deepEqual(resolveDeployment(H({ host: "technocratsdigimate.com", "x-forwarded-host": "technocratsdigimate.com" }), {}), { ok: true, env: "production" });
  assert.deepEqual(resolveDeployment(H({ host: PREVIEW, "x-forwarded-host": PREVIEW }), {}), { ok: true, env: "staging" });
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

const STAGING_ENV = {
  LEAD_WEBHOOK_URL_STAGING: "https://script.google.com/macros/s/staging/exec",
  HUBSPOT_STAGING_PORTAL_ID: "99999999", HUBSPOT_STAGING_FORM_GUID: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
  META_CAPI_STAGING_ACCESS_TOKEN: "t", META_CAPI_STAGING_PIXEL_ID: "111", META_CAPI_STAGING_TEST_EVENT_CODE: "TEST123",
};

test("staging destinations come only from *_STAGING variables", () => {
  const d = destinations("staging", { ...PROD_ENV, ...STAGING_ENV });
  assert.equal(d.webhookUrl, STAGING_ENV.LEAD_WEBHOOK_URL_STAGING);
  assert.deepEqual(d.hubspot, { portalId: "99999999", formGuid: STAGING_ENV.HUBSPOT_STAGING_FORM_GUID });
  assert.deepEqual(d.capi, { pixelId: "111", token: "t", testEventCode: "TEST123" });
  assert.deepEqual(d.collisions, []);
  assert.equal(destinations("staging", { ...STAGING_ENV, META_CAPI_STAGING_TEST_EVENT_CODE: "" }).capi, null, "staging CAPI needs a Test Events code");
});

test("staging destinations equal to their effective production equivalents are disabled", () => {
  const all = { ...PROD_ENV, ...STAGING_ENV };
  const cases = [
    [{ LEAD_WEBHOOK_URL_STAGING: "https://PROD.example/receiver/" }, "webhookUrl", undefined],
    [{ LEAD_GOOGLE_SHEET_URL: "https://sheet.example/x", LEAD_WEBHOOK_URL_STAGING: "https://sheet.example/x" }, "webhookUrl", undefined],
    [{ HUBSPOT_STAGING_PORTAL_ID: "246581458" }, "hubspot", null],                       // built-in production portal
    [{ HUBSPOT_PORTAL_ID: "55555555", HUBSPOT_STAGING_PORTAL_ID: "55555555" }, "hubspot", null], // effective (env) portal
    [{ HUBSPOT_STAGING_FORM_GUID: "92e3fb71-11c2-400b-bef9-0f5b26e4637c" }, "hubspot", null],
    [{ META_CAPI_STAGING_PIXEL_ID: "357870675925394" }, "capi", null],                    // production dataset
    [{ NEXT_PUBLIC_META_PIXEL_ID: "222", META_CAPI_STAGING_PIXEL_ID: "222" }, "capi", null],
    [{ META_CAPI_STAGING_ACCESS_TOKEN: "prod-token" }, "capi", null],                    // production token
  ];
  for (const [over, key, want] of cases) {
    const d = destinations("staging", { ...all, ...over });
    assert.equal(d[key], want, JSON.stringify(over));
    assert.equal(d.collisions.length, 1, JSON.stringify(over));
  }
});

// ── Durable delivery outbox (in-process; real kill tests are in scripts/tests/lead-outbox-crash.test.mjs) ──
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
function outboxSetup(script, env = "staging") {
  __resetOutbox();
  clock = 1_800_000_000_000;
  const p = fakeProviders(script);
  __configureOutbox({ fetch: p.fetchFn, now: () => clock });
  activateOutbox(env);
  return p;
}
const enqueue = (id, jobs) => enqueueIntegrations("staging", id, jobs);
const stagingDir = (...p) => join(process.env.TDX_LEDGER_DIR, "staging", ...p);

test("outbox: each lead id is confirmed once, across restarts and repeated requests", async () => {
  const p = outboxSetup([]);
  assert.equal(enqueue("tdx-qa-0101-outbox", [HS_JOB]), true);
  assert.equal(enqueue("tdx-qa-0101-outbox", [HS_JOB]), false);
  __simulateRestart();
  __resetOutbox({ keepFiles: true }); __configureOutbox({ fetch: p.fetchFn, now: () => clock });
  assert.equal(enqueue("tdx-qa-0101-outbox", [HS_JOB]), false);
  assert.equal(enqueue("bad id\n../x", [HS_JOB]), false, "unsafe ids refused");
  await Promise.all([drainOutbox("staging"), drainOutbox("staging")]);
  assert.equal(p.calls.length, 1, "one HubSpot request in total");
  assert.equal(outboxStatus("staging").pending, 0);
});

test("outbox: environments are isolated by directory; a worker never drains the other environment", async () => {
  const p = outboxSetup([]);
  assert.equal(stageIntegrations("production", "tdx-qa-0109-outbox", [HS_JOB]), "refused", "job env must match the request env");
  assert.equal(enqueue("tdx-qa-0109-outbox", [HS_JOB]), true);
  assert.equal(readdirSync(stagingDir("jobs")).length, 1);
  assert.equal(outboxStatus("production").pending, 0);
  const prodRun = await drainOutbox("production");
  assert.equal(prodRun.sent, 0); assert.equal(p.calls.length, 0, "a production drain does not touch staging jobs");
  // A staging job planted in the production directory is refused as foreign.
  const prodJobs = join(process.env.TDX_LEDGER_DIR, "production", "jobs");
  mkdirSync(prodJobs, { recursive: true });
  for (const f of readdirSync(stagingDir("jobs"))) writeFileSync(join(prodJobs, f), readFileSync(stagingDir("jobs", f)));
  assert.equal((await drainOutbox("production")).foreign, 1);
  assert.equal(p.calls.length, 0);
  assert.equal((await drainOutbox("staging")).sent, 1);
});

test("outbox: a failed provider request is retried with backoff until it succeeds", async () => {
  const p = outboxSetup([503, "throw", 200]);
  enqueue("tdx-qa-0102-outbox", [HS_JOB]);
  let r = await drainOutbox("staging");
  assert.deepEqual([r.sent, r.retried], [0, 1]);
  r = await drainOutbox("staging");
  assert.equal(r.retried + r.sent, 0, "not due before backoff");
  clock += BACKOFF_MS[0];
  r = await drainOutbox("staging"); assert.equal(r.retried, 1, "network error / timeout is retried");
  clock += BACKOFF_MS[1];
  r = await drainOutbox("staging"); assert.equal(r.sent, 1);
  assert.equal(p.calls.length, 3);
  assert.equal(outboxStatus("staging").pending + outboxStatus("staging").dead, 0);
});

test("outbox: permanent rejections and exhausted retries are kept for reconciliation, never dropped", async () => {
  outboxSetup([400]);
  enqueue("tdx-qa-0103-outbox", [HS_JOB]);
  await drainOutbox("staging");
  let st = outboxStatus("staging");
  assert.equal(st.dead, 1); assert.equal(st.deadJobs[0].lastStatus, 400);
  assert.equal(requeueDead("production", "tdx-qa-0103-outbox", "hubspot"), false, "wrong environment");
  assert.equal(requeueDead("staging", "tdx-qa-0103-outbox", "hubspot"), true);
  const r = await drainOutbox("staging"); assert.equal(r.sent, 1, "operator re-queue delivers it");

  outboxSetup(Array(MAX_ATTEMPTS).fill(500));
  enqueue("tdx-qa-0104-outbox", [HS_JOB]);
  for (let i = 0; i < MAX_ATTEMPTS; i++) { await drainOutbox("staging"); clock += 25 * 3_600_000; }
  st = outboxStatus("staging");
  assert.equal(st.dead, 1); assert.equal(st.deadJobs[0].attempts, MAX_ATTEMPTS);
});

test("outbox: CAPI uses the test event code and the token is never written to disk", async () => {
  process.env.META_CAPI_STAGING_ACCESS_TOKEN = "secret-staging-token";
  const p = outboxSetup([503, 200]);
  enqueue("tdx-qa-0105-outbox", [CAPI_JOB]);
  await drainOutbox("staging");
  for (const d of ["jobs", "claims"]) for (const f of readdirSync(stagingDir(d))) assert.doesNotMatch(readFileSync(stagingDir(d, f), "utf8"), /secret-staging-token/);
  clock += BACKOFF_MS[0]; await drainOutbox("staging");
  assert.equal(p.calls.length, 2);
  assert.match(p.calls[1].url, /graph\.facebook\.com\/v25\.0\/111\/events\?access_token=secret-staging-token/);
  assert.equal(p.calls[1].body.test_event_code, "TEST123");
  assert.equal(p.calls[1].body.data[0].event_id, "tdx-qa-capi", "same event id on every attempt, so Meta deduplicates");
  delete process.env.META_CAPI_STAGING_ACCESS_TOKEN;
});

test("outbox: personal data in undelivered jobs and unconfirmed intents is removed after retention", async () => {
  outboxSetup([400]);
  enqueue("tdx-qa-0106-outbox", [HS_JOB]);
  stageIntegrations("staging", "tdx-qa-0107-outbox", [HS_JOB]); // never confirmed
  await drainOutbox("staging");
  clock += 8 * 24 * 3_600_000;
  housekeeping("staging");
  for (const d of ["jobs", "held", "claims"]) for (const f of readdirSync(stagingDir(d))) assert.doesNotMatch(readFileSync(stagingDir(d, f), "utf8"), /qa@example\.com/);
});

// ── Degraded storage: the failure is reported, never silent ──
const errno = (code) => Object.assign(new Error(code), { code });

test("outbox: read-only or permission-denied storage throws OutboxUnavailable with the error code", () => {
  for (const [op, code] of [["mkdir", "EROFS"], ["write", "EACCES"], ["link", "EPERM"]]) {
    outboxSetup([]);
    __configureOutbox({ fault: (o) => { if (o === op) throw errno(code); } });
    assert.throws(() => stageIntegrations("staging", "tdx-qa-0201-outbox", [HS_JOB]), (e) => e instanceof OutboxUnavailable && e.code === code, `${op} ${code}`);
    assert.deepEqual(outboxHealth("staging"), { ok: false, code });
  }
});

test("outbox: a partial write (disk full) leaves no visible job; temp files are cleaned up", async () => {
  const p = outboxSetup([]);
  __configureOutbox({ fault: (o) => (o === "write" ? "partial" : undefined) });
  assert.throws(() => stageIntegrations("staging", "tdx-qa-0202-outbox", [HS_JOB]), (e) => e.code === "ENOSPC");
  __configureOutbox({ fault: () => {} });
  assert.equal(readdirSync(stagingDir("held")).filter((f) => f.endsWith(".json")).length, 0);
  assert.equal(readdirSync(stagingDir("held")).filter((f) => f.endsWith(".tmp")).length, 1, "only a temp file remains");
  // The client retries once storage works again: the lead is staged and delivered.
  assert.equal(enqueue("tdx-qa-0202-outbox", [HS_JOB]), true);
  await drainOutbox("staging");
  assert.equal(p.calls.length, 1);
  // A corrupt (truncated) record is reported, not sent.
  writeFileSync(stagingDir("jobs", "tdx-qa-0203-outbox~hubspot.json"), '{"v":1,"id":"tdx-qa-0203');
  assert.equal(outboxStatus("staging").corrupt, 1);
  await drainOutbox("staging");
  assert.equal(p.calls.length, 1);
  clock += 2 * 3_600_000;
  utimesSync(stagingDir("held"), new Date(), new Date());
  for (const f of readdirSync(stagingDir("held"))) utimesSync(stagingDir("held", f), new Date(clock - 2 * 3_600_000 - 1), new Date(clock - 2 * 3_600_000 - 1));
  housekeeping("staging");
  assert.equal(readdirSync(stagingDir("held")).filter((f) => f.endsWith(".tmp")).length, 0);
});

test("outbox: a confirmation that fails after the receiver stored the lead is listed as unconfirmed", async () => {
  const p = outboxSetup([]);
  assert.equal(stageIntegrations("staging", "tdx-qa-0204-outbox", [HS_JOB]), "staged");
  __configureOutbox({ fault: (o, f) => { if (o === "link" && f.includes("claims")) throw errno("EACCES"); } });
  assert.throws(() => confirmIntegrations("staging", "tdx-qa-0204-outbox"), (e) => e instanceof OutboxUnavailable && e.code === "EACCES");
  __configureOutbox({ fault: () => {} });
  clock += 11 * 60_000;
  assert.deepEqual(outboxStatus("staging").unconfirmed.map((u) => u.id), ["tdx-qa-0204-outbox"]);
  // Operator verifies the sheet row and confirms (same operation as scripts/ops/lead-outbox.mjs confirm).
  assert.equal(confirmIntegrations("staging", "tdx-qa-0204-outbox"), true);
  await drainOutbox("staging");
  assert.equal(p.calls.length, 1);
  assert.equal(outboxStatus("staging").unconfirmed.length, 0);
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

test("QA class: staging is always QA; production only with the operator key matching TDX_QA_KEY_SHA256", () => {
  const key = "k".repeat(16) + "0123456789abcdef0123456789abcdef";
  const hash = createHash("sha256").update(key).digest("hex");
  assert.equal(qaClassFor("staging", undefined, undefined), "staging");
  assert.equal(qaClassFor("staging", "anything", hash), "staging");
  assert.equal(qaClassFor("production", key, hash), "verified");
  assert.equal(qaClassFor("production", key, hash.toUpperCase()), "verified");
  // fail-safe: genuine unless the exact key is presented and a valid hash is configured
  assert.equal(qaClassFor("production", undefined, hash), "");
  assert.equal(qaClassFor("production", key + "x", hash), "");
  assert.equal(qaClassFor("production", hash, hash), "", "the hash itself is not the key");
  assert.equal(qaClassFor("production", "short", createHash("sha256").update("short").digest("hex")), "", "keys under 32 characters are refused");
  assert.equal(qaClassFor("production", key, undefined), "");
  assert.equal(qaClassFor("production", key, "not-a-hash"), "");
  assert.equal(qaClassFor("production", "qa", hash), "");
});

// ── receiver request signing (lib/site/receiver-auth.ts) ──
import { receiverBody, receiverSignature, usableSecret } from "../lib/site/receiver-auth.ts";
import { createHmac as hmac } from "node:crypto";
const RSECRET = "s".repeat(40);
test("receiver body is signed over env, ts, nonce and the exact payload string", () => {
  const payload = { name: "A", requestId: "1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed", qaClass: "verified" };
  const out = JSON.parse(receiverBody(payload, { env: "production", secret: RSECRET, now: 1_800_000_000_000, nonce: "n-1234567890abcdef" }));
  assert.equal(out.tdxAuth.v, 1);
  assert.equal(out.tdxAuth.ts, 1_800_000_000);
  assert.equal(out.tdxAuth.payload, JSON.stringify(payload));
  const expected = hmac("sha256", RSECRET).update(`tdx-receiver-v1\nproduction\n1800000000\nn-1234567890abcdef\n${JSON.stringify(payload)}`).digest("hex");
  assert.equal(out.tdxAuth.sig, expected);
  assert.equal(out.name, "A", "legacy top-level copy kept for receivers older than v4");
  assert.notEqual(receiverSignature(RSECRET, "staging", 1_800_000_000, "n-1234567890abcdef", out.tdxAuth.payload), expected, "env is bound into the signature");
  assert.doesNotMatch(JSON.stringify(out), new RegExp(RSECRET), "the secret never appears in the body");
});
test("receiver body: every send gets a fresh nonce; without a usable secret it is the unsigned legacy body", () => {
  const a = JSON.parse(receiverBody({ x: 1 }, { env: "staging", secret: RSECRET }));
  const b = JSON.parse(receiverBody({ x: 1 }, { env: "staging", secret: RSECRET }));
  assert.notEqual(a.tdxAuth.nonce, b.tdxAuth.nonce);
  assert.deepEqual(JSON.parse(receiverBody({ x: 1 }, { env: "production" })), { x: 1 });
  assert.deepEqual(JSON.parse(receiverBody({ x: 1 }, { env: "production", secret: "too-short" })), { x: 1 });
  assert.equal(usableSecret("  " + RSECRET + "  "), RSECRET);
  assert.equal(usableSecret("x".repeat(31)), undefined);
});
test("receiver body never forwards a caller-supplied tdxAuth", () => {
  const forged = { x: 1, tdxAuth: { v: 1, sig: "f".repeat(64) } };
  assert.deepEqual(JSON.parse(receiverBody(forged, { env: "production" })), { x: 1 });
  const signedOut = JSON.parse(receiverBody(forged, { env: "production", secret: RSECRET }));
  assert.equal(JSON.parse(signedOut.tdxAuth.payload).tdxAuth, undefined);
  assert.notEqual(signedOut.tdxAuth.sig, "f".repeat(64));
});
test("signing secrets are per environment: staging never uses or equals the production secret", () => {
  const prodSecret = "p".repeat(40), stagingSecret = "q".repeat(40);
  assert.equal(destinations("production", { LEAD_WEBHOOK_SECRET: prodSecret, LEAD_WEBHOOK_SECRET_STAGING: stagingSecret }).receiverSecret, prodSecret);
  assert.equal(destinations("staging", { LEAD_WEBHOOK_SECRET: prodSecret, LEAD_WEBHOOK_SECRET_STAGING: stagingSecret }).receiverSecret, stagingSecret);
  assert.equal(destinations("staging", { LEAD_WEBHOOK_SECRET: prodSecret }).receiverSecret, undefined, "no fallback to the production secret");
  const same = destinations("staging", { LEAD_WEBHOOK_SECRET: prodSecret, LEAD_WEBHOOK_SECRET_STAGING: prodSecret });
  assert.equal(same.receiverSecret, undefined);
  assert.ok(same.collisions.includes("LEAD_WEBHOOK_SECRET_STAGING"));
  assert.equal(destinations("production", { LEAD_WEBHOOK_SECRET_STAGING: stagingSecret }).receiverSecret, undefined);
});

// ── M1 / M3 source-order guards (behaviour is exercised end to end by the local E2E harness) ──
const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
test("payments/verify: Razorpay verification is unchanged and the purchase log runs only after it, never awaited", () => {
  const s = src("app/api/payments/verify/route.ts");
  assert.doesNotMatch(s, /LEAD_WEBHOOK_URL|fetch\(/, "no direct, unsigned receiver call");
  const verifyFail = s.indexOf("Payment verification failed.");
  const log = s.indexOf("logPurchase(request");
  assert.ok(verifyFail > 0 && log > verifyFail, "purchase log after the signature check");
  assert.doesNotMatch(s, /await\s+logPurchase/, "the payment response never waits on the log");
  assert.match(s, /return NextResponse\.json\(\{ ok: true, paymentId: razorpay_payment_id \}\)/);
});
test("purchase log: keyed by the payment id, durable outbox first, one direct signed attempt only when storage fails", () => {
  const s = src("lib/site/purchase-log.ts");
  assert.match(s, /enqueueIntegrations\(dest\.env, requestId, \[\{ provider: "receiver"/);
  assert.match(s, /receiverBody\(payload, \{ env: dest\.env, secret: dest\.receiverSecret \}\)/);
  assert.ok(s.indexOf("OutboxUnavailable)") < s.indexOf("void fetch("), "direct send only in the degraded branch");
});
test("/api/leads: every funnel stages providers before the receiver call and releases them only after an explicit ack", () => {
  const s = src("app/api/leads/route.ts");
  assert.doesNotMatch(s, /if \(!isTdxEnquiry\) sendDirect/, "no provider send before persistence");
  const stage = s.indexOf("stageIntegrations(dest.env, eventKey, jobs)");
  const call = s.indexOf("fetch(dest.webhookUrl");
  const ack = s.indexOf("acknowledgement?.ok !== true && acknowledgement?.success !== true");
  const release = s.indexOf("dispatchIntegrations(duplicate, crmMatch");
  assert.ok(stage > 0 && call > stage && ack > call && release > ack, `order stage(${stage}) < call(${call}) < ack(${ack}) < release(${release})`);
  assert.equal((s.match(/sendDirect\(/g) || []).length, 2, "defined once, used once (degraded branch inside dispatchIntegrations)");
  assert.match(s, /await deliverOnce\(eventKey, deliver\)/);
  assert.match(s, /webhookPayload = \{ \.\.\.payload, requestId, integrationStatus \}/, "every funnel carries a durable request id");
});

import "./tests/calculator-viewport.test.mjs";
import "./tests/calculator-tracking.test.mjs";
import "./tests/attribution.test.mjs";
import "./tests/agency-crm.test.mjs";
import "./tests/capi-waitlist.test.mjs";
import "./tests/phone.test.mjs";
