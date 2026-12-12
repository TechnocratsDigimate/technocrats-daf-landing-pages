// Child process for crash tests: runs one outbox action and can SIGKILL itself at a named persistence boundary.
// argv: <action: stage|confirm|enqueue|drain> <id> ; env: TDX_LEDGER_DIR, KILL_AT, NOW_OFFSET, PROVIDER_LOG,
// PROVIDER_DELAY_MS, PROVIDER_STATUS (comma list, consumed per call), META_CAPI_STAGING_ACCESS_TOKEN,
// JOBSET=receiver (one signed-at-send receiver job instead of HubSpot + CAPI), RECEIVER_ACK (default true).
import fs from "node:fs";
import {
  __configureOutbox, confirmIntegrations, drainOutbox, stageIntegrations, enqueueIntegrations, setReceiverTarget,
} from "../../../lib/site/lead-outbox.ts";

const [action, id] = process.argv.slice(2);
const statuses = (process.env.PROVIDER_STATUS || "").split(",").filter(Boolean).map(Number);
const offset = Number(process.env.NOW_OFFSET || 0);
__configureOutbox({
  now: () => Date.now() + offset,
  boundary: (name) => { if (name === process.env.KILL_AT) process.kill(process.pid, "SIGKILL"); },
  fetch: async (url, init) => {
    const provider = url.includes("hsforms") ? "hubspot" : url.includes("receiver") ? "receiver" : "capi";
    if (process.env.PROVIDER_DELAY_MS) await new Promise((r) => setTimeout(r, Number(process.env.PROVIDER_DELAY_MS)));
    fs.appendFileSync(process.env.PROVIDER_LOG, JSON.stringify({ provider, pid: process.pid, body: JSON.parse(init.body) }) + "\n");
    const status = statuses.length ? statuses.shift() : 200;
    return new Response(provider === "receiver" ? JSON.stringify({ success: process.env.RECEIVER_ACK !== "false" }) : "{}", { status });
  },
});
const JOBS = [
  { provider: "hubspot", env: "staging", target: { portalId: "99999999", formGuid: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee" }, body: { fields: [{ name: "email", value: "qa@example.com" }] } },
  { provider: "capi", env: "staging", target: { pixelId: "111", testEventCode: "TEST123" }, body: { data: [{ event_name: "Lead", event_id: id }] } },
];
// Receiver jobs are signed at send time by the registered target; the fixture "signs" with a per-attempt nonce.
setReceiverTarget(() => ({ url: "https://receiver.invalid/exec", body: (p) => JSON.stringify({ ...p, nonce: crypto.randomUUID() }) }));
const RECEIVER_JOBS = [{ provider: "receiver", env: "staging", target: {}, body: { type: "purchase", requestId: id } }];
const jobs = process.env.JOBSET === "receiver" ? RECEIVER_JOBS : JOBS;
let out;
try {
if (action === "stage") out = stageIntegrations("staging", id, jobs);
else if (action === "confirm") out = confirmIntegrations("staging", id);
else if (action === "enqueue") out = enqueueIntegrations("staging", id, jobs);
else if (action === "drain") out = await drainOutbox("staging");
} catch (e) {
  out = { error: e.name, code: e.code };
}
console.log(JSON.stringify({ action, out }));
