// Phone normalisation and skipping one provider at confirmation. Run through scripts/test-tdx-site.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { toE164 } from "../../lib/site/phone.ts";
import { capiLeadBody } from "../../lib/site/capi.ts";
import { __configureOutbox, __resetOutbox, confirmIntegrations, stageIntegrations } from "../../lib/site/lead-outbox.ts";

test("phone numbers get a country code only when the country is certain", () => {
  for (const v of ["9876543210", "98765 43210", "09876543210", "919876543210", "+91 98765-43210", "00919876543210"]) assert.equal(toE164(v), "+919876543210", v);
  assert.equal(toE164("+1 (415) 555-0134"), "+14155550134");
  assert.equal(toE164("+44 20 7946 0958", "United Kingdom"), "+442079460958");
  assert.equal(toE164("9876543210", "Canada"), "9876543210", "never guessed for another country");
  assert.equal(toE164("4155550134"), "4155550134");
  assert.deepEqual([toE164(""), toE164("+12"), toE164("n/a")], ["", "+12", "n/a"]);
});

test("Meta gets the same hash for a normalised and a typed Indian number", () => {
  const ph = (phone) => capiLeadBody({ consent: true, eventId: "tdx-12345678", phone }).data[0].user_data.ph;
  assert.equal(ph("9876543210"), ph(toE164("9876543210")));
});

test("a skipped provider is never queued; the others still are", () => {
  const dir = mkdtempSync(join(tmpdir(), "tdx-skip-")), before = process.env.TDX_LEDGER_DIR;
  process.env.TDX_LEDGER_DIR = dir;
  __configureOutbox({ fetch: async () => { throw new Error("no network in this test"); } });
  try {
    const jobs = ["hubspot", "capi"].map((provider) => ({ provider, env: "staging", target: {}, body: {} }));
    stageIntegrations("staging", "lead-skip-0001", jobs);
    assert.equal(confirmIntegrations("staging", "lead-skip-0001", ["hubspot"]), true);
    assert.equal(confirmIntegrations("staging", "lead-skip-0001"), false, "a later confirmation cannot bring it back");
    const files = readdirSync(join(dir, "staging", "jobs")).filter((f) => f.endsWith(".json"));
    assert.deepEqual(files, ["lead-skip-0001~capi.json"]);
    assert.doesNotMatch(readFileSync(join(dir, "staging", "claims", "lead-skip-0001.json"), "utf8"), /hubspot/);
  } finally { __resetOutbox(); process.env.TDX_LEDGER_DIR = before; }
});
