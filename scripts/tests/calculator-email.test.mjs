import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

const code = readFileSync("integrations/n8n/calculator-email.js.txt", "utf8");
const now = Date.now();
function request(kind, minutes) {
  const email = "owner@example.org";
  return { json: {
    Email: email.toUpperCase(), "Page Path": "/qualified-inquiry-calculator",
    Consent: kind === "access" ? "calculator_access_only" : "one_hour_reminder_requested",
    "Form type (v4)": "tdx_calculator_" + kind, "Request ID (v4)": randomUUID(),
    "Form Answers": JSON.stringify({ email, requestedAt: new Date(now - minutes * 60000).toISOString(),
      fulfillment: kind === "access" ? "email_receipt" : "remind_in_one_hour" })
  } };
}
function run(rows, state = {}, mode = "production") {
  return runInNewContext("(function(){" + code + "})()", {
    $input: { all: () => rows }, $getWorkflowStaticData: () => state, $execution: { mode }
  });
}
test("one reminder after an hour, with explicit consent and no submission", () => {
  const state = {}, due = request("reminder", 60);
  assert.equal(run([request("reminder", 59)]).length, 0);
  assert.equal(run([due], state, "manual").length, 0);
  assert.match(run([due], state)[0].json.subject, /reminder/);
  assert.equal(run([due, request("reminder", 60)], state).length, 0);
  due.json.Consent = "";
  assert.equal(run([due]).length, 0);
});
test("later access suppresses reminder, confirmation is sent once", () => {
  const state = {}, rows = [request("reminder", 70), request("access", 30)];
  const result = run(rows, state);
  assert.equal(result.length, 1);
  assert.equal(result[0].json.to, "owner@example.org");
  assert.match(result[0].json.subject, /Qualified Inquiry Calculator/);
  assert.equal(run(rows, state).length, 0);
  assert.equal(run([request("access", 1500)]).length, 0);
});
