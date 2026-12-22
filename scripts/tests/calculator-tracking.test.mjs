import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

function simulate() {
  const elements = {}, scripts = [], window = { addEventListener() {} };
  const document = {
    cookie: "",
    getElementById: id => elements[id] ||= {},
    createElement: () => ({}),
    head: { appendChild: tag => scripts.push(tag.src) }
  };
  let reloaded = false;
  const location = { hostname: "technocratsdigimate.com", reload() { reloaded = true; } };
  runInNewContext(readFileSync("public/assets/inquiry/measure.js", "utf8"),
    { window, document, location, localStorage: { setItem() {} } });
  return { elements, window, scripts, document, reloaded: () => reloaded };
}

test("no tags before permission, only a confirmed access event counts once", () => {
  const { window, scripts, elements, document, reloaded } = simulate();
  window.tdxMeasure("generate_lead", "ignored");
  elements.deny.onclick();
  assert.equal(scripts.length, 0);
  assert.ok(document.cookie.includes("rejected"));
  elements.allow.onclick();
  assert.equal(scripts.length, 2);
  for (const name of ["form_start", "form_dismiss", "reminder_requested", "whatsapp_requested", "booking_click"]) {
    window.tdxMeasure(name);
  }
  const leads = () => window.fbq.queue.filter(item => item[1] === "Lead");
  assert.equal(leads().length, 0);
  window.tdxMeasure("generate_lead", "sample-id");
  window.tdxMeasure("generate_lead", "sample-id");
  assert.equal(leads().length, 1);
  assert.equal(leads()[0][3].eventID, "sample-id");
  assert.equal(window.dataLayer.filter(item => item[1] === "generate_lead").length, 1);
  assert.equal(window.dataLayer.find(item => item[1] === "generate_lead")[2].form_name, "qualified_inquiry_calculator");
  elements.deny.onclick();
  assert.equal(reloaded(), true);
  window.tdxMeasure("generate_lead", "ignored-again");
  assert.equal(leads().length, 1);
});

test("Google Ads imports the GA4 event without a second conversion tag", () => {
  const { window, elements } = simulate();
  elements.allow.onclick();
  window.tdxMeasure("generate_lead", "sample-id");
  assert.equal(window.dataLayer.some(item => item[1] === "conversion"), false);
  assert.equal(window.dataLayer.some(item => item[1] === "generate_lead"), true);
});

test("calculator activity stays separate from leads and requires consent", () => {
  const { window, elements } = simulate();
  window.tdxMeasure("calculator_start");
  assert.equal(window.dataLayer, undefined);
  elements.allow.onclick();
  const events = ["calculator_start", "calculator_complete"];
  for (const event of events) window.tdxMeasure(event);
  for (const event of events) {
    assert.equal(window.dataLayer.filter(row => row[1] === event).length, 1);
    assert.equal(window.fbq.queue.filter(row => row[0] === "trackCustom" && row[1] === event).length, 1);
  }
  assert.equal(window.fbq.queue.some(row => row[1] === "Lead"), false);
});

test("comparison is open, excludes examples, and confirms a plan only after a successful retry", async () => {
  const elements = {}, events = [], requests = [];
  const el = id => elements[id] ||= {
    validity: {}, value: "", get valueAsNumber() { return Number(this.value); },
    append() {}, replaceChildren() {}, setAttribute() {}, focus() {}, reset() {},
    addEventListener(key, fn) { this[key] = fn; },
    showModal() { this.open = true; }, close() { this.open = false; },
    querySelector: selector => el(id + selector),
    querySelectorAll: () => Object.keys(elements).filter(k => /^[AB][0-3]$/.test(k)).map(el)
  };
  el("tool").hidden = true;
  const context = {
    document: { getElementById: el, createElement: el, createElementNS: () => el("svg"),
      querySelectorAll: () => [], querySelector: el },
    window: { scrollTo() {}, tdxMeasure: (...args) => events.push(args) },
    crypto, TextEncoder, AbortSignal,
    fetch: async (_, req) => {
      requests.push(JSON.parse(req.body));
      return { ok: requests.length > 1, json: async () => ({ ok: true }) };
    }
  };
  runInNewContext(readFileSync("public/assets/inquiry/app.js", "utf8"), context);
  el("openGate").onclick();
  assert.equal(el("tool").hidden, false);
  assert.ok(!el("signup").open);
  el("sample").onclick();
  assert.match(el("headline").textContent, /100.00/);
  assert.equal(el("nextSteps").hidden, true);
  function edit(id, value) {
    el(id).value = String(value);
    el("cards").input({ target: el(id) });
  }
  edit("A0", 1357);
  assert.equal(el("B1").value, "");
  for (const [id, value] of Object.entries({ A1: 60, A2: 6, A3: 4, B0: 1200, B1: 30, B2: 12, B3: 13 })) edit(id, value);
  assert.deepEqual(events, [["calculator_start"]]);
  edit("B3", 8);
  edit("B3", 9);
  assert.deepEqual(events, [["calculator_start"], ["calculator_complete"]]);
  assert.equal(el("nextSteps").hidden, false);
  el("planButton").onclick();
  el("email").value = "owner@example.org";
  await context.submit("access", el("gate"));
  assert.equal(el("plan").hidden, true);
  assert.equal(events.some(e => e[0] === "generate_lead"), false);
  await context.submit("access", el("gate"));
  assert.equal(el("plan").hidden, false);
  assert.equal(requests[0].eventId, requests[1].eventId);
  assert.doesNotMatch(JSON.stringify(requests), /1357/);
  assert.deepEqual(events.filter(e => e[0] === "generate_lead"), [["generate_lead", requests[1].eventId]]);
});
