// Unit tests for TDX 2.0 pure logic (enquiry validation, lead body, calculator, recommender).
// Run: node --test scripts/test-tdx-site.mjs   (Node 22.18+ strips TypeScript types natively.)
import { test } from "node:test";
import assert from "node:assert/strict";
import { budgetsFor, validateEmail, validatePhone, normalisePhone, validateStepOne, buildLeadBody, newLeadEventId, JOURNEYS } from "../lib/site/enquiry.ts";
import { calculate, PRESETS } from "../lib/site/calculator.ts";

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
