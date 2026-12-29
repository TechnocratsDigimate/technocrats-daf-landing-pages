import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { agencyBrief, agencyVisitor } from "../../lib/site/agency-crm.ts";
import { agencyMatch } from "../../lib/site/agency-match.ts";
import { capiLeadBody } from "../../lib/site/capi.ts";
import { offers } from "../../app/us-agencies/offers.ts";

test("Only brief fields go to the contact and the reference matches Sheets", () => {
  for (const [offer, spec] of Object.entries(offers)) {
    const brief = agencyBrief({ offer, businessName: "Example\nAgency", role: "Founder", location: "United States",
      businessType: spec.service, need: spec.needs[0], context: spec.options[0], timeline: "Within 30 days",
      unrelated: "private", fulfillment: "internal-data" }, "abc-123");
    for (const field of [offer, "Example Agency", "Founder", "United States", spec.service, spec.needs[0],
      spec.options[0], "Within 30 days", "Request ID: abc-123"]) assert.ok(brief.includes(field), field);
    assert.doesNotMatch(brief, /private|internal-data/);
  }
});

test("HubSpot visitor data needs consent and a valid cookie or public proxy hop", () => {
  const headers = new Headers({ "x-forwarded-for": "9.9.9.9, 1.1.1.1" });
  const token = "ab".repeat(16);
  assert.deepEqual(agencyVisitor(headers, token, false), {});
  assert.deepEqual(agencyVisitor(headers, token, true), { ipAddress: "1.1.1.1", hutk: token });
  for (const ip of ["bad ip", "10.0.0.1", "127.0.0.1", "::1", "192.168.1.2", "fe80::1"]) {
    headers.set("x-forwarded-for", "9.9.9.9, " + ip);
    assert.deepEqual(agencyVisitor(headers, "invalid", true), {});
  }
});

test("Pixel matching uses only normalized hashes and matches the direct server email format", async () => {
  const sha = text => createHash("sha256").update(text).digest("hex");
  const email = " QA@Example.org ";
  const matched = await agencyMatch(email, " Jo  Q.  Test ");
  assert.deepEqual(matched, { em: sha("qa@example.org"), fn: sha("jo"), ln: sha("test") });
  const eventId = "tdx-34567890-abcd";
  const server = capiLeadBody({ consent: true, email, eventId });
  assert.equal(server.data[0].user_data.em, matched.em);
  assert.equal(server.data[0].event_id, eventId);
  assert.equal(server.data[0].event_name, "Lead");
  assert.equal(capiLeadBody({ consent: false, email, eventId }), null);
  assert.equal((await agencyMatch(email, "Jo")).ln, undefined);
});
