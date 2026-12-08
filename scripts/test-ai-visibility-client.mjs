import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

// The real client script in a minimal DOM harness. Complements, not replaces,
// the real browser layout/form checks. No vendor requests or real lead writes.
const code = readFileSync(new URL("../public/assets/ai-visibility/page.js", import.meta.url), "utf8");
const gaLeads = h => h.context.window.dataLayer.filter(item => item[0] === "event" && item[1] === "generate_lead");
function harness({ consent = null, duplicate = false, reject = false, waitlist = false, pixel = false, now, referrer = "", stored = {}, query = "?utm_source=qa&utm_campaign=do-not-send@email.com" } = {}) {
  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) elements.set(id, {
      hidden: id === "success-panel", listeners: {}, dataset: {}, textContent: "", value: "", children: [],
      addEventListener(type, listener) { this.listeners[type] = listener; },
      focus() {}, setAttribute() {}, removeAttribute() {}, setCustomValidity() {},
      reportValidity() { return true; }, querySelector() { return element("reject"); }
      ,replaceChildren(...children) { this.children = children; }
      ,dispatchEvent(event) { this.listeners[event.type]?.(event); }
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
    timezone: "America/New_York", companyFax: "", contactConsent: "on",
    service: "Roof replacement", market: "Austin, TX"
  }));
  const context = {
    ...(now ? { Date: class extends Date { constructor(...args) { super(...(args.length ? args : [now])); } } } : {}),
    document: {
      referrer,
      cookie: "",
      getElementById: element,
      querySelectorAll: selector => selector === "[data-consent]" ? [element("accept"), element("reject")] : [element("cta")],
      createElement: () => ({}),
      head: { appendChild: script => scripts.push(script) }
    },
    localStorage: { getItem: () => consent, setItem: (_key, value) => { consent = value; } },
    sessionStorage: { getItem: () => JSON.stringify(stored) },
    window: pixel ? { fbq: (...args) => pixelCalls.push(args) } : {}, location: { protocol: "https:", origin: "https://technocratsdigimate.com", search: query, reload() { context.reloaded = true; } },
    URL, URLSearchParams, AbortController, Event, crypto: { randomUUID },
    setTimeout, clearTimeout,
    FormData: class { get(key) { return values.get(key); } },
    fetch: async (url, init) => {
      calls.push({ url, body: init?.body ? JSON.parse(init.body) : null });
      if (url.includes("/config")) return Response.json({ gtmId: "GTM-TEST", metaPixelId: pixel ? "1234567890" : null, ga4Id: "G-TEST" });
      const body = JSON.parse(init.body);
      return reject ? Response.json({ ok: false }, { status: 502 }) :
        Response.json({ ok: true, duplicate, requestId: body.requestId, ...(waitlist ? { waitlist: true } : {}) });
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

test("hero URL step prefills contacts without sending a lead or conversion", async () => {
  const h = harness();
  h.element("hero-website").value = "example.com/private?secret=yes";
  h.element("hero-capture").listeners.submit({ preventDefault() {} });
  assert.equal(h.element("website").value,"https://example.com");
  assert.equal(h.calls.length,0);
  for (const key of ["businessType", "preferredTime", "timezone", "phone"]) h.values.delete(key);
  await h.submit();
  const data = h.calls[0].body.answers;
  assert.equal(data.businessType,undefined);
  assert.equal(data.timezone,undefined);
  assert.equal(h.element("success-panel").hidden,false);
});

test("consultation dates convert to local time across DST and the date line", () => {
  const h = harness({now:"2026-03-07T10:00:00Z"});
  const zone=h.element("demo-timezone");
  zone.value="America/New_York"; zone.listeners.input();
  const rows=h.element("availability-windows").children.map(x=>x.textContent);
  assert.match(rows[0],/8:30.*12:30.*(?:EST|GMT-5)/);
  assert.match(rows[1],/9:30.*1:30.*(?:EDT|GMT-4)/);
  assert.equal(rows.length,6);
  zone.value="Australia/Sydney"; zone.listeners.input();
  assert.match(h.element("availability-windows").children[0].textContent,/(?:Mar 8|8 Mar)/);
  zone.value="Invalid/Timezone"; zone.listeners.input();
  assert.equal(h.element("availability-windows").children.length,0);
  assert.match(h.element("availability-label").textContent,/valid timezone/);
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

test("GA4 receives one PII-free command for each accepted journey, without another tag", async () => {
  for (const demo of [false, true]) {
    const h = harness({ consent: "accepted" }); await h.settle(); await h.submit(demo);
    assert.equal(gaLeads(h).length, 1);
    assert.equal(gaLeads(h)[0][2].enquiry_type, demo ? "strategy_call" : "snapshot");
    assert.equal(gaLeads(h)[0][2].send_to, "G-TEST");
    assert.equal(h.scripts.length, 1);
    assert.doesNotMatch(JSON.stringify(gaLeads(h)), /Synthetic|qa@example|requestId|preferredTime/);
  }
});

test("GA4 suppresses denied, duplicate and failed requests", async () => {
  for (const options of [{}, {consent:"rejected"}, {consent:"accepted",duplicate:true}, {consent:"accepted",reject:true}]) {
    const h=harness(options); await h.settle(); await h.submit(); assert.equal(gaLeads(h).length,0);
  }
});

test("consented organic and AI referrals retain only recognised hostnames", async () => {
  for (const [referrer,source,medium] of [["https://www.google.com/search?q=private","google.com","organic"],["https://chatgpt.com/c/private?email=hidden","chatgpt.com","ai_referral"]]) {
    const h=harness({consent:"accepted",query:"",referrer}); await h.settle(); await h.submit();
    const utm=h.calls.find(c=>c.url==="/api/leads").body.utm;
    assert.equal(utm.utm_source,source); assert.equal(utm.utm_medium,medium);
    assert.doesNotMatch(JSON.stringify(utm),/private|hidden/);
  }
});

test("article-to-form attribution survives internal navigation; unknown and denied sources stay unknown", async () => {
  const h=harness({consent:"accepted",query:"",referrer:"https://technocratsdigimate.com/blog/article",stored:{utm_source:"perplexity.ai",utm_medium:"ai_referral"}});
  await h.settle(); await h.submit(); assert.equal(h.calls.find(c=>c.url==="/api/leads").body.utm.utm_source,"perplexity.ai");
  for (const options of [{consent:"accepted",referrer:"https://chatgpt.com.evil.test/private"},{consent:"rejected",referrer:"https://google.com/search"}]) {
    const x=harness({...options,query:""}); await x.settle(); await x.submit(); assert.deepEqual(x.calls.find(c=>c.url==="/api/leads").body.utm,{});
  }
});

test("snapshot sends service, market and a separate optional marketing opt-in", async () => {
  const h = harness();
  await h.submit(); await h.settle();
  const body = h.calls.find(call => call.url === "/api/leads").body;
  assert.equal(body.answers.service, "Roof replacement");
  assert.equal(body.answers.market, "Austin, TX");
  assert.equal(body.contactConsent, true);
  assert.equal(body.marketingConsent, false);
  const opted = harness();
  opted.values.set("marketingConsent", "on");
  await opted.submit(); await opted.settle();
  assert.equal(opted.calls.find(call => call.url === "/api/leads").body.marketingConsent, true);
  const demo = harness();
  await demo.submit(true); await demo.settle();
  const demoBody = demo.calls.find(call => call.url === "/api/leads").body;
  assert.equal("marketingConsent" in demoBody, false);
  assert.equal(demoBody.answers.service, undefined);
});

test("full week shows the waitlist message instead of the accepted copy", async () => {
  const h = harness({ waitlist: true });
  await h.submit(); await h.settle();
  assert.equal(h.element("success-panel").hidden, false);
  assert.match(h.element("success-title").textContent, /waitlist/);
  assert.match(h.element("success-message").textContent, /fully booked/);
  const accepted = harness();
  await accepted.submit(); await accepted.settle();
  assert.equal(accepted.element("success-title").textContent, "");
});
