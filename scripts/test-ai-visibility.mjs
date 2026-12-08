import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import ts from "typescript";

// Runs the real handler with an injected transport. No live CRM, email or Meta calls.
const source = readFileSync(new URL("../lib/ai-visibility-lead.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 }
}).outputText;
const { submitAiVisibilityLead } = await import("data:text/javascript;base64," + Buffer.from(compiled).toString("base64"));
const origin = "https://technocratsdigimate.com";
const request = () => new Request(origin + "/api/leads", { headers: { origin } });
const payload = () => ({
  niche: "ai_visibility", formType: "ai_visibility_snapshot",
  requestId: randomUUID(), contactConsent: true, consentStatus: "snapshot_request_consent_v1",
  answers: { name: "Internal QA", email: randomUUID() + "@example.com", website: "https://example.com/private?q=secret",
    market: "Test service, Austin TX", role: "Agency owner / founder", companyFax: "" }
});
const options = fetcher => ({ webhookUrl: "https://example.invalid/test-receiver", fetcher });
const noCall = () => { throw new Error("Unexpected external call"); };

test("validated payload preserves routing, strips private URL data and requires explicit acknowledgement", async () => {
  const body = payload();
  body.utm = { utm_source: "qa", utm_campaign: "test@example.com", arbitrary: "not forwarded" };
  const calls = [];
  const result = await submitAiVisibilityLead(body, request(), options(async (url, init) => {
    calls.push({ url, body: JSON.parse(init.body) });
    return Response.json({ ok: true });
  }));
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), { ok: true, duplicate: false, requestId: body.requestId });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].body.answers.website, "https://example.com");
  assert.equal(calls[0].body.niche, "ai_visibility");
  assert.equal(calls[0].body.pagePath, "/ai-visibility-pilot.html");
  assert.equal(calls[0].body.answers.role, "Agency owner / founder");
  assert.equal(calls[0].body.consent, "snapshot_request_consent_v1");
  assert.equal(calls[0].body.utm.utm_source, "qa");
  assert.equal(calls[0].body.utm.utm_campaign, undefined);
  assert.equal(calls[0].body.utm.arbitrary, undefined);
});
test("contact consent, required fields, honeypot, URLs and role validated server-side", async () => {
  for (const mutate of [
    b => { b.contactConsent = false; }, b => { b.consentStatus = ""; },
    b => { b.answers.email = "invalid"; }, b => { b.answers.name = " "; },
    b => { b.answers.name = "x".repeat(101); }, b => { b.answers.role = "made up"; },
    b => { b.answers.website = "https://user:password@example.com"; },
    b => { b.answers.website = "http://127.0.0.1"; },
    b => { b.answers.website = "http://company.internal"; },
    b => { b.answers.website = "javascript:alert(1)"; },
    b => { b.answers.companyFax = "bot"; }, b => { b.answers = []; },
    b => { b.requestId = "invalid"; }
  ]) {
    const body = payload(); mutate(body);
    assert.equal((await submitAiVisibilityLead(body, request(), options(noCall))).status, 400);
  }
});
test("cross-origin or missing-origin requests rejected before delivery", async () => {
  for (const headers of [{ origin: "https://other.example" }, {}]) {
    const req = new Request(origin + "/api/leads", { headers });
    assert.equal((await submitAiVisibilityLead(payload(), req, options(noCall))).status, 403);
  }
});
test("production origin survives internal proxy URLs; arbitrary forwarded origins are rejected", async () => {
  const proxied = new Request("http://localhost:3000/api/leads", {
    headers: { origin, host: "technocratsdigimate.com" }
  });
  assert.equal((await submitAiVisibilityLead(payload(), proxied, options(async () => Response.json({ ok: true })))).status, 200);
  const forged = new Request("http://localhost:3000/api/leads", {
    headers: { origin: "https://untrusted.example", "x-forwarded-host": "untrusted.example" }
  });
  assert.equal((await submitAiVisibilityLead(payload(), forged, options(noCall))).status, 403);
});
test("missing destination fails closed without external calls", async () => {
  assert.equal((await submitAiVisibilityLead(payload(), request(), { fetcher: noCall })).status, 503);
});
test("200 HTML, empty JSON, explicit rejection and upstream HTTP failures never become success", async () => {
  for (const response of [
    new Response("<html>Login</html>"), Response.json({}), Response.json({ ok: false }),
    Response.json({ ok: true }, { status: 500 })
  ]) {
    assert.equal((await submitAiVisibilityLead(payload(), request(), options(async () => response))).status, 502);
  }
});
test("duplicate acknowledgement is preserved for conversion suppression", async () => {
  const result = await submitAiVisibilityLead(payload(), request(), options(async () => Response.json({ ok: true, duplicate: true })));
  assert.equal((await result.json()).duplicate, true);
});

test("verified legacy success acknowledgement is accepted; contradictory or string values are not", async () => {
  const accepted = await submitAiVisibilityLead(payload(), request(), options(async () => Response.json({ success: true, message: "Lead saved" })));
  assert.equal(accepted.status, 200);
  for (const acknowledgement of [{success: "true"}, {success: false}, {success: true, ok: false}, {ok: true, success: false}]) {
    assert.equal((await submitAiVisibilityLead(payload(), request(), options(async () => Response.json(acknowledgement)))).status, 502);
  }
});
test("network rejection and timeout have distinct non-success responses", async () => {
  assert.equal((await submitAiVisibilityLead(payload(), request(), options(async () => { throw new Error("offline"); }))).status, 502);
  const result = await submitAiVisibilityLead(payload(), request(), {
    ...options((_url, init) => new Promise((_resolve, reject) => {
      init.signal.addEventListener("abort", () => reject(new Error("timeout")), { once: true });
    })), timeoutMs: 5
  });
  assert.equal(result.status, 504);
});
test("repeated requests are limited within a process", async () => {
  const body = payload();
  for (let i = 0; i < 5; i++) {
    body.requestId = randomUUID();
    assert.equal((await submitAiVisibilityLead(body, request(), options(async () => Response.json({ ok: true })))).status, 200);
  }
  body.requestId = randomUUID();
  assert.equal((await submitAiVisibilityLead(body, request(), options(noCall))).status, 429);
});

test("both current journeys preserve enquiry type, preferred time, timezone and optional phone", async () => {
  for (const demo of [false, true]) {
    const body = payload();
    body.formType = demo ? "ai_visibility_demo" : "ai_visibility_snapshot";
    body.consentStatus = demo ? "demo_request_consent_v1" : "snapshot_request_consent_v1";
    body.answers = { name: "Synthetic QA", email: randomUUID() + "@example.com", website: "https://example.com",
      businessType: "Marketing / SEO agency", preferredTime: "Tuesday 10 AM", timezone: "America/New_York", phone: "+1 555 123 4567" };
    let received;
    const result = await submitAiVisibilityLead(body, request(), options(async (_url, init) => {
      received = JSON.parse(init.body); return Response.json({ ok: true });
    }));
    assert.equal(result.status, 200);
    assert.equal(received.enquiryType, demo ? "strategy_call" : "free_snapshot");
    assert.equal(received.answers.preferredTime, "Tuesday 10 AM");
    assert.equal(received.answers.timezone, "America/New_York");
    assert.equal(received.phone, "+1 555 123 4567");
    const retry = await submitAiVisibilityLead(body, request(), options(noCall));
    assert.equal((await retry.json()).duplicate, true);
    body.answers.preferredTime = "Friday noon";
    assert.equal((await submitAiVisibilityLead(body, request(), options(noCall))).status, 409);
    for (const invalid of [{ timezone: "Unknown/City" }, ...(demo ? [{ preferredTime: "" }] : []), { phone: "not a phone" }, { businessType: "invented" }]) {
      const bad = { ...body, requestId: randomUUID(), answers: { ...body.answers, ...invalid } };
      assert.equal((await submitAiVisibilityLead(bad, request(), options(noCall))).status, 400);
    }
  }
});

test("snapshot accepts three contact fields without invented qualification or meeting data", async () => {
  const body = payload();
  body.answers = { name: "Minimal snapshot", email: "minimal@example.com", website: "https://example.com" };
  let delivered;
  const result = await submitAiVisibilityLead(body, request(), options(async (_url, init) => {
    delivered = JSON.parse(init.body); return Response.json({success:true});
  }));
  assert.equal(result.status,200);
  assert.equal(delivered.businessType, "");
  assert.equal(delivered.preferredTime, "");
  assert.equal(delivered.timezone, "");
  assert.equal(delivered.enquiryType, "free_snapshot");
  body.formType = "ai_visibility_demo";
  body.consentStatus = "demo_request_consent_v1";
  body.requestId = randomUUID();
  assert.equal((await submitAiVisibilityLead(body, request(), options(noCall))).status,400);
});

test("in-flight duplicate never reaches the receiver twice", async () => {
  const body = payload();
  let finish;
  const first = submitAiVisibilityLead(body, request(), options(() => new Promise(resolve => { finish = resolve; })));
  assert.equal((await submitAiVisibilityLead(body, request(), options(noCall))).status, 409);
  finish(Response.json({ ok: true }));
  assert.equal((await first).status, 200);
});

test("snapshot service, market and optional marketing consent are forwarded separately from request consent", async () => {
  const body = payload();
  body.answers.service = "Roof replacement";
  body.answers.market = "Austin, TX";
  body.marketingConsent = true;
  let delivered;
  const ok = await submitAiVisibilityLead(body, request(), options(async (_url, init) => {
    delivered = JSON.parse(init.body); return Response.json({ success: true });
  }));
  assert.equal(ok.status, 200);
  assert.equal(delivered.answers.service, "Roof replacement");
  assert.equal(delivered.answers.location, "Austin, TX");
  assert.equal(delivered.answers.marketingConsent, "marketing_email_opt_in_v1");
  assert.equal(delivered.consent, "snapshot_request_consent_v1");
  const optedOut = payload();
  let second;
  await submitAiVisibilityLead(optedOut, request(), options(async (_url, init) => {
    second = JSON.parse(init.body); return Response.json({ success: true });
  }));
  assert.equal(second.answers.marketingConsent, "not_given");
  for (const mutate of [b => { b.marketingConsent = "yes"; }, b => { b.answers.service = "x"; }]) {
    const bad = payload(); mutate(bad);
    assert.equal((await submitAiVisibilityLead(bad, request(), options(noCall))).status, 400);
  }
});

test("receiver waitlist acknowledgement reaches the page; anything else is omitted", async () => {
  const waitlisted = await submitAiVisibilityLead(payload(), request(), options(async () => Response.json({ success: true, waitlist: true })));
  assert.equal(waitlisted.status, 200);
  assert.equal((await waitlisted.json()).waitlist, true);
  const accepted = await submitAiVisibilityLead(payload(), request(), options(async () => Response.json({ success: true, waitlist: "true", deliveryDue: "x" })));
  const json = await accepted.json();
  assert.equal(json.waitlist, undefined);
  assert.equal(json.deliveryDue, undefined);
});
