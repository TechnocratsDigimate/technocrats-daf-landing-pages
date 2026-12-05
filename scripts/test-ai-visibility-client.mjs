import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

// The real client script in a minimal DOM harness. Complements, not replaces,
// the real browser layout/form checks. No vendor requests or real lead writes.
const code = readFileSync(new URL("../public/assets/ai-visibility/page.js", import.meta.url), "utf8");
function harness({ consent = null, duplicate = false, reject = false, pixel = false } = {}) {
  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) elements.set(id, {
      hidden: id === "success-panel", listeners: {}, dataset: {}, textContent: "",
      addEventListener(type, listener) { this.listeners[type] = listener; },
      focus() {}, setAttribute() {}, removeAttribute() {}, setCustomValidity() {},
      reportValidity() { return true; }, querySelector() { return element("reject"); }
    });
    return elements.get(id);
  }
  element("accept").dataset.consent = "accepted";
  element("reject").dataset.consent = "rejected";
  element("cta").dataset.cta = "hero";
  const scripts = [];
  const calls = [];
  const pixelCalls = [];
  const values = new Map(Object.entries({
    name: "Synthetic QA", email: "qa@example.com", website: "https://example.com/private?q=hidden",
    businessType: "Marketing / SEO agency", preferredTime: "Tuesday 10 AM",
    timezone: "America/New_York", companyFax: "", contactConsent: "on"
  }));
  const context = {
    document: {
      cookie: "",
      getElementById: element,
      querySelectorAll: selector => selector === "[data-consent]" ? [element("accept"), element("reject")] : [element("cta")],
      createElement: () => ({}),
      head: { appendChild: script => scripts.push(script) }
    },
    localStorage: { getItem: () => consent, setItem: (_key, value) => { consent = value; } },
    window: pixel ? { fbq: (...args) => pixelCalls.push(args) } : {}, location: { protocol: "https:", search: "?utm_source=qa&utm_campaign=do-not-send@email.com", reload() { context.reloaded = true; } },
    URL, URLSearchParams, AbortController, crypto: { randomUUID },
    setTimeout, clearTimeout,
    FormData: class { get(key) { return values.get(key); } },
    fetch: async (url, init) => {
      calls.push({ url, body: init?.body ? JSON.parse(init.body) : null });
      if (url.includes("/config")) return Response.json({ gtmId: "GTM-TEST", metaPixelId: pixel ? "1234567890" : null });
      const body = JSON.parse(init.body);
      return reject ? Response.json({ ok: false }, { status: 502 }) :
        Response.json({ ok: true, duplicate, requestId: body.requestId });
    }
  };
  vm.runInNewContext(code, context);
  return { context, element, scripts, calls, values, pixelCalls,
    events: () => context.window.dataLayer.filter(item => item.event?.startsWith("ai_visibility_")),
    submit: (demo = false) => element(demo ? "demo-form" : "snapshot-form").listeners.submit({ preventDefault() {} }),
    settle: () => new Promise(resolve => setImmediate(resolve))
  };
}
test("no optional request, event or script before consent or after rejection", async () => {
  const h = harness();
  await h.element("cta").listeners.click();
  h.element("snapshot-form").listeners.input();
  await h.element("reject").listeners.click();
  await h.submit();
  assert.equal(h.scripts.length, 0);
  assert.deepEqual(h.calls.map(call => call.url), ["/api/leads"]);
  assert.equal(h.events().length, 0);
  assert.deepEqual(h.calls[0].body.utm, {});
  assert.equal(h.element("success-panel").hidden, false);
});

test("strategy enquiry and configured Meta Lead fire only after consented acceptance", async () => {
  const h = harness({ consent: "accepted", pixel: true });
  await h.settle();
  await h.submit(true);
  const lead = h.calls.find(c => c.url === "/api/leads").body;
  assert.equal(lead.formType, "ai_visibility_demo");
  assert.equal(lead.consentStatus, "demo_request_consent_v1");
  assert.equal(lead.answers.preferredTime, "Tuesday 10 AM");
  assert.equal(lead.answers.timezone, "America/New_York");
  assert.equal(h.element("demo-success").hidden, false);
  assert.equal(h.events().filter(e => e.event === "ai_visibility_demo_request_accepted").length, 1);
  assert.deepEqual(h.pixelCalls[0].slice(0, 3), ["trackSingle", "1234567890", "Lead"]);
  for (const mode of [{ consent: null }, { consent: "accepted", duplicate: true }, { consent: "accepted", reject: true }]) {
    const denied = harness({ ...mode, pixel: true });
    await denied.settle(); await denied.submit(true);
    assert.equal(denied.pixelCalls.length, 0);
  }
});
test("acceptance loads a single container; events exclude form values; withdrawal reloads", async () => {
  const h = harness();
  await h.element("accept").listeners.click();
  await h.settle();
  await h.element("accept").listeners.click();
  await h.settle();
  h.element("snapshot-form").listeners.input();
  await h.element("cta").listeners.click();
  await h.submit();
  assert.equal(h.scripts.length, 1);
  assert.equal(h.events().filter(e => e.event === "ai_visibility_page_view").length, 1);
  assert.equal(h.events().filter(e => e.event === "ai_visibility_request_accepted").length, 1);
  const eventText = JSON.stringify(h.events());
  for (const privateValue of ["qa@example.com", "Synthetic QA", "example.com", "Austin", "requestId"]) {
    assert.equal(eventText.includes(privateValue), false);
  }
  const lead = h.calls.find(call => call.url === "/api/leads").body;
  assert.equal(lead.answers.website, "https://example.com");
  assert.equal(lead.utm.utm_source, "qa");
  assert.equal(lead.utm.utm_campaign, undefined);
  await h.element("reject").listeners.click();
  assert.equal(h.context.reloaded, true);
});
test("duplicate and rejected responses never fire accepted-conversion events", async () => {
  for (const mode of [{ duplicate: true }, { reject: true }]) {
    const h = harness({ consent: "accepted", ...mode });
    await h.settle();
    await h.submit();
    assert.equal(h.events().some(e => e.event === "ai_visibility_request_accepted"), false);
    assert.equal(h.element("success-panel").hidden, !!mode.reject);
    if (mode.reject) {
      assert.equal(h.element("snapshot-form").hidden, false);
      assert.equal(h.values.get("email"), "qa@example.com");
      assert.match(h.element("form-status").textContent, /couldn’t confirm/);
    }
  }
});
test("unchanged retries retain a reference, edited requests get a new reference", async () => {
  const h = harness({ reject: true });
  await h.submit();
  await h.submit();
  assert.equal(h.calls[0].body.requestId, h.calls[1].body.requestId);
  h.values.set("preferredTime", "Wednesday 10 AM");
  h.element("snapshot-form").listeners.input();
  await h.submit();
  assert.notEqual(h.calls[1].body.requestId, h.calls[2].body.requestId);
});
