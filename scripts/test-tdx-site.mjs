// Unit tests for TDX 2.0 pure logic (enquiry validation, lead body, calculator, recommender).
// Run: node --test scripts/test-tdx-site.mjs   (Node 22.18+ strips TypeScript types natively.)
import { test } from "node:test";
import assert from "node:assert/strict";
import { budgetsFor, validateEmail, validatePhone, normalisePhone, validateStepOne, buildLeadBody, newLeadEventId, JOURNEYS, eventIdFor, leadFingerprint, settleLead, isRetryable } from "../lib/site/enquiry.ts";
import { deliverOnce, markIntegrated, __resetLeadLedger, __simulateRestart } from "../lib/site/lead-ledger.ts";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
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
  __resetLeadLedger();
  let calls = 0;
  const deliver = async () => { calls++; await new Promise((r) => setTimeout(r, 20)); return { status: 200, body: { ok: true, duplicate: false } }; };
  const [x, y] = await Promise.all([deliverOnce("tdx-qa-0001-ledger", deliver), deliverOnce("tdx-qa-0001-ledger", deliver)]);
  const z = await deliverOnce("tdx-qa-0001-ledger", deliver);
  assert.equal(calls, 1);
  assert.equal(x.body.ok, true); assert.equal(y.body.replayed, true); assert.equal(z.body.replayed, true);
});

test("server ledger lets a failed delivery be retried and dispatches integrations once", async () => {
  __resetLeadLedger();
  let calls = 0;
  const fail = async () => { calls++; return { status: 504, body: { ok: false } }; };
  const ok = async () => { calls++; return { status: 200, body: { ok: true, duplicate: true } }; };
  assert.equal((await deliverOnce("tdx-qa-0002-ledger", fail)).status, 504);
  assert.equal((await deliverOnce("tdx-qa-0002-ledger", ok)).body.ok, true);
  assert.equal(calls, 2);
  assert.equal(markIntegrated("tdx-qa-0002-ledger"), true);
  assert.equal(markIntegrated("tdx-qa-0002-ledger"), false);
});

test("integration claims survive a server restart, so HubSpot/CAPI dispatch at most once per id", () => {
  __resetLeadLedger();
  assert.equal(markIntegrated("tdx-qa-0003-ledger"), true);
  __simulateRestart();
  assert.equal(markIntegrated("tdx-qa-0003-ledger"), false, "claim reloaded from file after restart");
  assert.equal(markIntegrated("tdx-qa-0004-ledger"), true, "other ids unaffected");
  __simulateRestart();
  assert.equal(markIntegrated("tdx-qa-0004-ledger"), false);
});

test("integration claim file ignores malformed and expired lines and never stores unsafe ids", () => {
  __resetLeadLedger();
  const file = join(process.env.TDX_LEDGER_DIR, "integrated.log");
  const old = Date.now() - 25 * 60 * 60 * 1000;
  writeFileSync(file, `garbage\n${old} tdx-qa-expired\n${Date.now()} tdx-qa-live\n`);
  __simulateRestart();
  assert.equal(markIntegrated("tdx-qa-live"), false);
  assert.equal(markIntegrated("tdx-qa-expired"), true, "expired claim (>24h) no longer blocks");
  assert.equal(markIntegrated("bad id\n123 injected"), true);
  assert.doesNotMatch(readFileSync(file, "utf8"), /injected/);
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
