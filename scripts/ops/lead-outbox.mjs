// Operator tool for the lead-integration outbox (HubSpot / Meta CAPI deliveries). Plain JavaScript, runs on Node 18+.
// Run on the server with the same TDX_LEDGER_DIR as the site (default <os tmpdir>/tdx-lead-ledger):
//   node scripts/ops/lead-outbox.mjs status                        counts and dead jobs (no personal data)
//   node scripts/ops/lead-outbox.mjs requeue <id> <hubspot|capi>   move a dead job back to pending
// The running site retries pending jobs itself (on its timer, and at the next start or request after a restart).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const jobs = path.join(process.env.TDX_LEDGER_DIR || path.join(os.tmpdir(), "tdx-lead-ledger"), "jobs");
const read = (f) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return null; } };
const [cmd, id, provider] = process.argv.slice(2);

if (cmd === "status") {
  const out = { dir: jobs, pending: 0, dead: 0, deadJobs: [] };
  for (const f of fs.existsSync(jobs) ? fs.readdirSync(jobs).filter((x) => x.endsWith(".json")) : []) {
    const j = read(path.join(jobs, f));
    if (!j) continue;
    if (j.state === "pending") out.pending++;
    else { out.dead++; out.deadJobs.push({ id: j.id, provider: j.provider, attempts: j.attempts, lastStatus: j.lastStatus, hasBody: Boolean(j.body) }); }
  }
  console.log(JSON.stringify(out, null, 2));
} else if (cmd === "requeue" && /^[A-Za-z0-9_-]{1,80}$/.test(id || "") && (provider === "hubspot" || provider === "capi")) {
  const file = path.join(jobs, `${id}~${provider}.json`);
  const j = read(file);
  if (!j || j.state !== "dead" || !j.body) { console.log("not found, not dead, or personal data already removed"); process.exit(1); }
  Object.assign(j, { state: "pending", attempts: 0, nextAt: Date.now() });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(j), { mode: 0o600 });
  fs.renameSync(tmp, file);
  console.log("requeued; the site sends it on its next drain");
} else {
  console.error("usage: status | requeue <id> <hubspot|capi>");
  process.exit(1);
}
