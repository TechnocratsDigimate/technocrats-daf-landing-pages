// Run after npm run build. Only a loopback receiver can receive these synthetic submissions.
import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { setTimeout as delay } from "node:timers/promises";

test("calculator lead acknowledgement, privacy, retry and calendar destination", async t => {
  const records = [];
  const receiver = http.createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    records.push(JSON.parse(raw));
    res.end(JSON.stringify({ success: records.length > 1 }));
  });
  receiver.listen(0, "127.0.0.1");
  await once(receiver, "listening");
  t.after(() => receiver.close());
  const free = http.createServer().listen(0, "127.0.0.1");
  await once(free, "listening");
  const port = free.address().port;
  free.close();
  await once(free, "close");
  const ledger = mkdtempSync(join(tmpdir(), "tdx-calculator-"));
  const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(port)], {
    env: { ...process.env, TDX_DEPLOY_ENV: "staging", LEADS_QA_ISOLATION: "true",
      CALCULATOR_EMAIL_ENABLED: "true", WATI_API_ENDPOINT: "https://example.wati.io/123",
      WATI_API_TOKEN: "simulated", WATI_CALCULATOR_TEMPLATE: "calculator_test",
      TDX_LEDGER_DIR: ledger, LEAD_WEBHOOK_URL_STAGING: "http://127.0.0.1:" + receiver.address().port },
    stdio: "inherit"
  });
  t.after(async () => {
    if (child.exitCode === null) { child.kill(); await once(child, "exit"); }
    rmSync(ledger, { recursive: true, force: true });
  });
  const url = "http://127.0.0.1:" + port;
  let page;
  for (let i = 0; i < 120 && !page; i++) {
    await delay(250);
    page = await fetch(url + "/qualified-inquiry-calculator").catch(() => null);
  }
  assert.equal(page?.status, 200);
  const html = await page.text();
  assert.equal(html.split('href="https://calendly.com/punj-sunny/new-meeting"').length, 4);
  assert.doesNotMatch(html, /<iframe|\/api\/calls/);
  const body = { formType: "tdx_calculator_access", eventId: "tdx-" + randomUUID(),
    answers: { email: "owner@example.org", monthlyBudget: "99999", name: "discard" },
    utm: { utm_source: "meta", utm_medium: "paid_social", utm_campaign: "=discard", utm_content: "lead_cost" } };
  const post = (data, cookie = "") => fetch(url + "/api/leads", {
    method: "POST", headers: { "Content-Type": "application/json", cookie }, body: JSON.stringify(data)
  });
  assert.equal((await post({ ...body, answers: { email: "bad" } })).status, 400);
  assert.equal(records.length, 0);
  assert.equal((await post(body)).status, 502);
  assert.equal((await (await post(body)).json()).ok, true);
  assert.equal((await (await post(body)).json()).replayed, true);
  assert.equal(records.length, 2);
  const sent = records[1];
  assert.equal(sent.requestId, records[0].requestId);
  assert.equal(sent.qaClass, "staging");
  assert.equal(sent.email, "owner@example.org");
  assert.equal(sent.pagePath, "/qualified-inquiry-calculator");
  assert.equal(sent.consent, "calculator_access_only");
  assert.equal(sent.answers.marketingConsent, "not_given");
  assert.equal(sent.utm_source, "");
  assert.equal(sent.utm_content, "");
  assert.doesNotMatch(JSON.stringify(sent), /lead_cost/);
  assert.doesNotMatch(JSON.stringify(sent), /99999|discard/);
  await post({ ...body, eventId: "tdx-" + randomUUID() }, "td_tracking_consent=accepted");
  assert.equal(records[2].utm_source, "meta");
  assert.equal(records[2].utm_medium, "paid_social");
  assert.equal(records[2].utm.utm_content, "lead_cost");
  assert.equal(records[2].utmContent, "lead_cost");
  assert.equal(records[2].utm_campaign, "");
  const reminder = { formType: "tdx_calculator_reminder", eventId: "tdx-" + randomUUID(),
    answers: { email: "OWNER@example.org", whatsapp: "+12025550100", requestedAt: "2000-01-01" } };
  const wa = { ...reminder, formType: "tdx_calculator_whatsapp", eventId: "tdx-" + randomUUID() };
  assert.equal((await post(reminder)).status, 400);
  assert.equal((await post(wa)).status, 400);
  wa.consentStatus = "one_whatsapp_requested";
  reminder.consentStatus = "one_hour_reminder_requested";
  assert.equal((await post({ ...wa, answers: { whatsapp: "123" } })).status, 400);
  assert.equal((await (await post(reminder)).json()).isolated, true);
  assert.equal((await (await post(wa)).json()).isolated, true);
  assert.equal((await (await post(wa)).json()).replayed, true);
  assert.equal(records.length, 5);
  assert.equal(records[3].phone, "");
  assert.equal(records[3].email, "owner@example.org");
  assert.equal(records[3].consent, reminder.consentStatus);
  assert.notEqual(records[3].answers.requestedAt, "2000-01-01");
  assert.equal(records[4].email, "");
  assert.equal(records[4].phone, "+12025550100");
  assert.equal(records[4].consent, wa.consentStatus);
  for (const row of records.slice(3)) {
    assert.equal(row.answers.fulfillment, "isolated");
    assert.equal(row.integrationStatus, "none");
    assert.equal(row.answers.marketingConsent, "not_given");
  }
});
