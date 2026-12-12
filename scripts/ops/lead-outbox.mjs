// Operator tool for the lead-integration outbox (HubSpot / Meta CAPI deliveries, signed receiver deliveries). Plain JavaScript, Node 18+.
// Run on the server with the same TDX_LEDGER_DIR as the site (default <os tmpdir>/tdx-lead-ledger).
// <env> is production or staging; each has its own directory.
//   node scripts/ops/lead-outbox.mjs status <env>                       counts, unconfirmed and dead jobs (no personal data)
//   node scripts/ops/lead-outbox.mjs requeue <env> <id> <hubspot|capi|receiver>  move a dead job back to pending
//   node scripts/ops/lead-outbox.mjs confirm <env> <id>                 confirm a staged lead whose sheet row exists
//                                                                       (Request ID column = id without "tdx-")
// The running site recovers interrupted work and sends pending jobs on its next drain (any request to the
// site, including GET /api/leads).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const [cmd, env, id, provider] = process.argv.slice(2);
const SAFE = /^[A-Za-z0-9_-]{1,80}$/;
if (env !== "production" && env !== "staging") { console.error("usage: status|requeue|confirm <production|staging> ..."); process.exit(1); }
const root = path.join(process.env.TDX_LEDGER_DIR || path.join(os.tmpdir(), "tdx-lead-ledger"), env);
const dir = (d) => path.join(root, d);
const read = (f) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return null; } };
const list = (d) => (fs.existsSync(dir(d)) ? fs.readdirSync(dir(d)).filter((x) => x.endsWith(".json")) : []);

if (cmd === "status") {
  const out = { dir: root, pending: 0, dead: 0, unexpanded: 0, corrupt: 0, unconfirmed: [], deadJobs: [] };
  for (const f of list("jobs")) {
    const j = read(path.join(dir("jobs"), f));
    if (!j) { out.corrupt++; continue; }
    if (j.state === "pending") out.pending++;
    else { out.dead++; out.deadJobs.push({ id: j.id, provider: j.provider, attempts: j.attempts, lastStatus: j.lastStatus, hasBody: Boolean(j.body) }); }
  }
  for (const f of list("claims")) { const c = read(path.join(dir("claims"), f)); if (!c) out.corrupt++; else if (!c.expanded) out.unexpanded++; }
  for (const f of list("held")) {
    const h = read(path.join(dir("held"), f));
    if (!h) { out.corrupt++; continue; }
    out.unconfirmed.push({ id: h.id, requestId: String(h.id).replace(/^tdx-/, ""), ageMinutes: Math.round((Date.now() - h.createdAt) / 60000) });
  }
  console.log(JSON.stringify(out, null, 2));
} else if (cmd === "requeue" && SAFE.test(id || "") && (provider === "hubspot" || provider === "capi" || provider === "receiver")) {
  const file = path.join(dir("jobs"), `${id}~${provider}.json`);
  const j = read(file);
  if (!j || j.env !== env || j.state !== "dead" || !j.body) { console.log("not found, not dead, wrong environment, or personal data already removed"); process.exit(1); }
  Object.assign(j, { state: "pending", attempts: 0, nextAt: Date.now() });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(j), { mode: 0o600 });
  fs.renameSync(tmp, file);
  console.log("requeued; the site sends it on its next drain");
} else if (cmd === "confirm" && SAFE.test(id || "")) {
  const held = path.join(dir("held"), `${id}.json`);
  const claim = path.join(dir("claims"), `${id}.json`);
  try { fs.linkSync(held, claim); } catch (e) {
    console.log(e.code === "EEXIST" ? "already confirmed" : e.code === "ENOENT" ? "no staged lead with this id" : `failed: ${e.code}`);
    process.exit(e.code === "EEXIST" ? 0 : 1);
  }
  fs.rmSync(held, { force: true });
  console.log("confirmed; the site creates and sends its jobs on its next drain");
} else {
  console.error("usage: status <env> | requeue <env> <id> <hubspot|capi|receiver> | confirm <env> <id>");
  process.exit(1);
}
