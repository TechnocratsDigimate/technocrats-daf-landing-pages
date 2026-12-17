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
