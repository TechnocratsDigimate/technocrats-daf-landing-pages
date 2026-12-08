import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { test } from "node:test";

// Runs the real consent-gated loader in a minimal DOM. No request leaves the process:
// the Meta base script is only recorded as an inserted element, never fetched.
const code = readFileSync(new URL("../public/assets/ai-visibility/aiv-pixel.js", import.meta.url), "utf8");

function harness({ stored = null, cookie = "", panel = false, auto = "how-to-check-chatgpt-visibility" } = {}) {
  const listeners = {};
  const inserted = [];
  const fbqCalls = [];
  const make = (attrs = {}) => ({
    hidden: true, attrs, listeners: {},
    getAttribute(k) { return this.attrs[k] ?? null; },
    addEventListener(t, fn) { this.listeners[t] = fn; },
    focus() {}, querySelector() { return null; }
  });
  const accept = make({ "data-consent": "accepted" });
  const reject = make({ "data-consent": "rejected" });
  const panelEl = panel ? Object.assign(make(), { querySelectorAll: () => [reject, accept] }) : null;
  const prefs = panel ? make() : null;
  const script = make(auto ? { "data-aiv-content": auto, "data-aiv-name": "Guide" } : {});
  let value = stored;
  const document = {
    title: "Guide title", cookie, currentScript: script,
    getElementById: (id) => (id === "cookie-panel" ? panelEl : id === "cookie-preferences" ? prefs : null),
    getElementsByTagName: () => [{ parentNode: { insertBefore: (el) => { inserted.push(el); } } }],
    createElement: () => ({}),
    head: { insertBefore: (el) => inserted.push(el) }
  };
  const window = {
    location: { pathname: "/how-to-check-chatgpt-visibility.html", protocol: "https:" },
    localStorage: { getItem: () => value, setItem: (_k, v) => { value = v; } },
    crypto: { randomUUID: () => "11111111-2222-3333-4444-555555555555" },
    addEventListener: (t, fn) => { (listeners[t] ||= []).push(fn); },
    dispatchEvent: (e) => { (listeners[e.type] || []).forEach((fn) => fn(e)); return true; }
  };
  class CustomEvent { constructor(type, init) { this.type = type; this.detail = init?.detail; } }
  const context = { window, document, CustomEvent };
  vm.createContext(context);
  // Stands in for fbevents.js arriving: drain the stub queue once, then record calls live.
  const capture = () => {
    if (!window.fbq || window.fbq.callMethod) return;
    fbqCalls.push(...window.fbq.queue.map((a) => Array.from(a)));
    window.fbq.callMethod = (...a) => fbqCalls.push(a);
  };
  const run = () => { vm.runInContext(code, context); capture(); };
  const events = () => fbqCalls.filter((c) => c[0] === "trackSingle").map((c) => c[2]);
  const choose = (choice) => { window.dispatchEvent(new CustomEvent("td-cookie-consent-changed", { detail: { choice } })); capture(); };
  return { run, window, document, inserted, fbqCalls, events, choose, accept, reject, panelEl, prefs, get stored() { return value; } };
}

test("no consent: no Meta script, no fbq, no events", () => {
  const h = harness();
  h.run();
  assert.equal(h.window.fbq, undefined);
  assert.equal(h.inserted.length, 0);
});

test("rejected consent: nothing loads", () => {
  const h = harness({ stored: "rejected" });
  h.run();
  assert.equal(h.window.fbq, undefined);
  assert.equal(h.inserted.length, 0);
});

test("accepted consent: one init, one PageView, one ViewContent with education content id", () => {
  const h = harness({ stored: "accepted" });
  h.run();
  assert.equal(h.inserted.length, 1);
  assert.equal(h.inserted[0].src, "https://connect.facebook.net/en_US/fbevents.js");
  assert.deepEqual(h.fbqCalls.filter((c) => c[0] === "init"), [["init", "357870675925394"]]);
  assert.deepEqual(h.fbqCalls.find((c) => c[0] === "set"), ["set", "autoConfig", false, "357870675925394"]);
  assert.deepEqual(h.events(), ["PageView", "ViewContent"]);
  const vc = h.fbqCalls.find((c) => c[2] === "ViewContent");
  assert.equal(vc[1], "357870675925394");
  assert.deepEqual([...vc[3].content_ids], ["tdx-aiv-edu-how-to-check-chatgpt-visibility"]);
  assert.equal(vc[3].content_category, "ai_visibility_education");
  assert.ok(!vc[3].content_ids[0].includes("tdx-ai-visibility-audit"), "must not match audit audience rules");
  assert.equal(vc[3].value, undefined);
  assert.match(vc[4].eventID, /^aiv-view-/);
});

test("consent cookie fallback works when storage is empty", () => {
  const h = harness({ cookie: "x=1; td_tracking_consent=accepted" });
  h.run();
  assert.deepEqual(h.events(), ["PageView", "ViewContent"]);
});

test("repeated views of the same page do not duplicate events", () => {
  const h = harness({ stored: "accepted" });
  h.run();
  h.window.tdxAiv.view({ id: "how-to-check-chatgpt-visibility" });
  h.window.tdxAivQ.push({ id: "how-to-check-chatgpt-visibility" });
  h.choose("accepted");
  assert.deepEqual(h.events(), ["PageView", "ViewContent"]);
});

test("second load of the script is a no-op", () => {
  const h = harness({ stored: "accepted" });
  h.run();
  h.run();
  assert.equal(h.fbqCalls.filter((c) => c[0] === "init").length, 1);
  assert.deepEqual(h.events(), ["PageView", "ViewContent"]);
});

test("accepting later (site banner event) starts tracking once", () => {
  const h = harness();
  h.run();
  assert.equal(h.window.fbq, undefined);
  // Banner stores the choice, then dispatches the event.
  h.window.localStorage.setItem("td_tracking_consent", "accepted");
  h.choose("accepted");
  h.choose("accepted");
  assert.deepEqual(h.events(), ["PageView", "ViewContent"]);
});

test("rejecting after acceptance revokes consent and sends nothing further", () => {
  const h = harness({ stored: "accepted" });
  h.run();
  h.window.localStorage.setItem("td_tracking_consent", "rejected");
  h.choose("rejected");
  assert.deepEqual(h.fbqCalls.at(-1), ["consent", "revoke"]);
  h.window.tdxAiv.view({ id: "another-guide" });
  assert.deepEqual(h.events(), ["PageView", "ViewContent"]);
});

test("Next.js queue: views pushed before load are processed with blog prefix", () => {
  const h = harness({ stored: "accepted", auto: null });
  h.window.tdxAivQ = [{ id: "blog-ai-visibility-audit-mentions-citations", name: "Post" }];
  h.run();
  const vc = h.fbqCalls.find((c) => c[2] === "ViewContent");
  assert.deepEqual([...vc[3].content_ids], ["tdx-aiv-edu-blog-ai-visibility-audit-mentions-citations"]);
});

test("static page panel: shown without a choice, Accept stores choice and starts pixel", () => {
  const h = harness({ panel: true });
  h.run();
  assert.equal(h.panelEl.hidden, false);
  assert.equal(h.prefs.hidden, false);
  assert.equal(h.window.fbq, undefined);
  h.accept.listeners.click({ currentTarget: h.accept });
  assert.equal(h.stored, "accepted");
  assert.match(h.document.cookie, /td_tracking_consent=accepted; Max-Age=31536000; Path=\/; SameSite=Lax; Secure/);
  assert.equal(h.panelEl.hidden, true);
  assert.equal(h.inserted.length, 1);
});

test("static page panel: Reject stores choice and loads nothing", () => {
  const h = harness({ panel: true });
  h.run();
  h.reject.listeners.click({ currentTarget: h.reject });
  assert.equal(h.stored, "rejected");
  assert.equal(h.window.fbq, undefined);
  assert.equal(h.inserted.length, 0);
});

test("published articles keep the free snapshot CTA and add a uniquely tagged audit CTA", () => {
  for (const slug of ["how-to-check-chatgpt-visibility", "white-label-aeo-geo-services", "tdx-ai-visibility-baseline"]) {
    const html = readFileSync(new URL(`../public/${slug}.html`, import.meta.url), "utf8");
    assert.ok(html.includes("Get My Free AI Visibility Snapshot"), `${slug}: snapshot CTA kept`);
    assert.ok(html.includes(`utm_content=${slug.replace(/-/g, "_")}_audit_cta`), `${slug}: unique audit UTM`);
    assert.ok(html.includes(`data-aiv-content="${slug}"`), `${slug}: pixel loader`);
    assert.ok(html.includes('id="cookie-panel"'), `${slug}: consent panel`);
    assert.ok(!/connect\.facebook\.net|fbq\(/.test(html), `${slug}: no inline Meta code`);
  }
});
