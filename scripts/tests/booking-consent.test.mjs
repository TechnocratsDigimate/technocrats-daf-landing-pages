import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

const root = fileURLToPath(new URL("../../", import.meta.url));
const require = createRequire(import.meta.url);
const bookingUrl = "https://booking.example.invalid/choose-time";

// Execute the actual TS/TSX modules. Only framework request context / browser boundaries are supplied.
function loader({ overrides = {}, env = {}, globals = {} } = {}) {
  const cache = new Map();
  function load(file) {
    if (cache.has(file)) return cache.get(file).exports;
    const loadedModule = { exports: {} };
    cache.set(file, loadedModule);
    const source = readFileSync(path.join(root, file), "utf8");
    const code = ts.transpileModule(source, { compilerOptions: {
      module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020,
      jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true
    } }).outputText;
    const resolve = name => {
      if (name in overrides) return overrides[name];
      if (name.startsWith("@/")) return load(name.slice(2) + (name.startsWith("@/components/") ? ".tsx" : ".ts"));
      return require(name);
    };
    vm.runInNewContext(code, { module: loadedModule, exports: loadedModule.exports, require: resolve,
      process: { env }, Buffer, URL, ...globals }, { filename: file });
    return loadedModule.exports;
  }
  return load;
}

function client({ consent = null, qaIsolated = false, ssr = false } = {}) {
  const listeners = new Map();
  let storedConsent = consent;
  let subscribe;
  const fakeReact = { ...React, useSyncExternalStore: (sub, snapshot) => { subscribe = sub; return snapshot(); } };
  const load = loader({ env: { NEXT_PUBLIC_BOOKING_URL: bookingUrl }, overrides: {
    react: ssr ? React : fakeReact,
    "@/components/WhatsAppLink": { WhatsAppLink: () => null }
  }, globals: { window: { localStorage: { getItem: () => storedConsent },
    addEventListener: (name, callback) => listeners.set(name, callback),
    removeEventListener: name => listeners.delete(name) }, document: { cookie: "" } } });
  const { ThankYouActions } = load("components/ThankYouActions.tsx");
  return {
    html: () => renderToStaticMarkup(React.createElement(ThankYouActions, { niche: "Real Estate", qaIsolated })),
    subscribe: callback => subscribe(callback), listeners,
    setConsent: value => { storedConsent = value; }
  };
}

test("denied, unknown and QA sessions create no iframe; explicit external booking remains available", () => {
  for (const consent of [null, "rejected", "accepted"]) {
    for (const qaIsolated of [false, true]) {
      const html = client({ consent, qaIsolated }).html();
      assert.equal(html.includes("<iframe"), consent === "accepted" && !qaIsolated);
      assert.ok(html.includes(`href="${bookingUrl}"`));
      assert.ok(html.includes('rel="noopener noreferrer"'));
      if (consent !== "accepted" || qaIsolated) assert.match(html, /Choose an appointment time/);
    }
  }
});

test("server render never embeds even with accepted consent; no pre-hydration vendor request", () => {
  assert.ok(!client({ consent: "accepted", ssr: true }).html().includes("<iframe"));
});

test("existing consent events and cross-tab changes remove the iframe and clean up listeners", () => {
  const c = client({ consent: "accepted" });
  assert.ok(c.html().includes("<iframe"));
  let changes = 0;
  const unsubscribe = c.subscribe(() => { changes++; });
  c.setConsent("rejected");
  for (const event of ["td-cookie-consent-changed", "storage", "focus", "pageshow"]) c.listeners.get(event)();
  assert.equal(changes, 4);
  assert.ok(!c.html().includes("<iframe"));
  unsubscribe();
  assert.equal(c.listeners.size, 0);
});

const syntheticKey = "synthetic-booking-qa-key-not-a-real-credential";
const syntheticHash = createHash("sha256").update(syntheticKey).digest("hex");

async function serverProps({ host = "technocratsdigimate.com", cookie, header, forwarded, env = {} } = {}) {
  let props;
  const requestHeaders = { get: name => ({ host, "x-tdx-qa-key": header, "x-forwarded-host": forwarded })[name] ?? null };
  const empty = () => null;
  const load = loader({ env, overrides: {
    "next/headers": { headers: async () => requestHeaders, cookies: async () => ({ get: name => name === "tdx_qa_key" && cookie ? { value: cookie } : undefined }) },
    "next/link": { default: empty, __esModule: true },
    "@/components/BrandHeader": { BrandHeader: empty },
    "@/components/Footer": { Footer: empty },
    "@/components/ThankYouTracker": { ThankYouTracker: empty },
    "@/components/ui/TrackedAnchor": { TrackedAnchor: empty },
    "@/components/ui/TrackedPdfLink": { TrackedPdfLink: empty },
    "@/components/ThankYouActions": { ThankYouActions: value => { props = value; return null; } }
  } });
  const page = await load("app/thank-you/page.tsx").default({ searchParams: Promise.resolve({ niche: "Real Estate" }) });
  renderToStaticMarkup(page);
  return props;
}

test("server forwards only verified QA classification, never the credential or hash", async () => {
  const env = { TDX_QA_KEY_SHA256: syntheticHash };
  for (const request of [{ cookie: syntheticKey }, { header: syntheticKey }]) {
    const props = await serverProps({ ...request, env });
    assert.equal(props.qaIsolated, true);
    assert.ok(!JSON.stringify(props).includes(syntheticKey));
    assert.ok(!JSON.stringify(props).includes(syntheticHash));
  }
  assert.equal((await serverProps({ cookie: "invalid", env })).qaIsolated, false);
  assert.equal((await serverProps()).qaIsolated, false);
});

test("staging, ambiguous deployment and explicit QA isolation always suppress embedding", async () => {
  for (const request of [{ host: "localhost:3000" }, { host: "" },
    { forwarded: "untrusted.example" }, { env: { TDX_DEPLOY_ENV: "invalid" } },
    { env: { LEADS_QA_ISOLATION: "true" } }]) {
    assert.equal((await serverProps(request)).qaIsolated, true);
  }
});
