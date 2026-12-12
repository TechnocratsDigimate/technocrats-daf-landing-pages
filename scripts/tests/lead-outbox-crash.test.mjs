// Real process-termination tests for the lead outbox: a child process SIGKILLs itself at each persistence
// boundary, then fresh processes recover. Provider calls are recorded in a log file shared by all processes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync, spawn } from "node:child_process";
import { mkdtempSync, readFileSync, existsSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const CHILD = join(dirname(fileURLToPath(import.meta.url)), "fixtures", "outbox-child.mjs");
const NODE_ARGS = ["--experimental-strip-types", "--no-warnings"];
const LEASE_PLUS = String(2 * 60_000 + 1_000);

function sandbox() {
  const dir = mkdtempSync(join(tmpdir(), "tdx-outbox-crash-"));
  return { ledger: join(dir, "ledger"), log: join(dir, "providers.jsonl") };
}
function run(sb, action, id, env = {}) {
  const r = spawnSync(process.execPath, [...NODE_ARGS, CHILD, action, id], {
    env: { ...process.env, TDX_LEDGER_DIR: sb.ledger, PROVIDER_LOG: sb.log, META_CAPI_STAGING_ACCESS_TOKEN: "t", ...env },
    encoding: "utf8",
  });
  return { killed: r.signal === "SIGKILL", status: r.status, out: r.stdout.trim(), err: r.stderr };
}
function calls(sb) {
  if (!existsSync(sb.log)) return { hubspot: 0, capi: 0 };
  const lines = readFileSync(sb.log, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));
  const out = { hubspot: lines.filter((l) => l.provider === "hubspot").length, capi: lines.filter((l) => l.provider === "capi").length };
  const receiver = lines.filter((l) => l.provider === "receiver").length;
  return receiver ? { ...out, receiver } : out;
}
const ID = (n) => `tdx-qa-crash-${n}-0000`;

// Kill points during stage + confirm + expansion. In every case the lead is delivered once per provider.
const ENQUEUE_POINTS = [
  { at: "tmp:held", retryStage: true },              // temp written, held intent not yet published
  { at: "stage:published", retryStage: false },      // held intent published, receiver not yet called
  { at: "confirm:claim-published" },                 // claim published, held copy not yet removed
  { at: "confirm:held-removed" },                    // before any job file exists
  { at: "tmp:jobs", underLease: true },                                // job temp written, job not yet linked
  { at: "expand:job-written:hubspot", underLease: true },              // one of two jobs written, claim not marked expanded
  { at: "expand:job-written:capi", underLease: true },                 // both jobs written, claim not marked expanded
  { at: "tmp:claims", underLease: true },                              // expanded-marker temp written, not yet renamed
  { at: "expand:marked" },                           // expansion complete, nothing sent
];

for (const [i, p] of ENQUEUE_POINTS.entries()) {
  test(`crash at ${p.at}: lead still delivered exactly once per provider`, () => {
    const sb = sandbox();
    const id = ID(i);
    const stageOnly = p.at === "tmp:held" || p.at === "stage:published";
    const first = run(sb, stageOnly ? "stage" : "enqueue", id, { KILL_AT: p.at });
    assert.equal(first.killed, true, `child was killed at ${p.at}: ${first.err}`);
    if (stageOnly) {
      // The client retries the same id: the stage is repeated (or found), then confirmed after the receiver ack.
      const again = run(sb, "stage", id);
      assert.match(again.out, p.retryStage ? /"staged"|"already_staged"/ : /"already_staged"/);
      assert.match(run(sb, "confirm", id).out, /true/);
    } else {
      // A retry after the claim exists must not confirm again.
      assert.match(run(sb, "confirm", id).out, /false/);
    }
    const d = run(sb, "drain", id);
    assert.equal(d.status, 0, d.err);
    if (p.underLease) {
      // The dead process still holds the claim's lease: nothing is sent until it expires, then recovery runs.
      assert.deepEqual(calls(sb), { hubspot: 0, capi: 0 });
      run(sb, "drain", id, { NOW_OFFSET: LEASE_PLUS });
    }
    assert.deepEqual(calls(sb), { hubspot: 1, capi: 1 });
    run(sb, "drain", id, { NOW_OFFSET: String(25 * 3_600_000 + 2 * 60_000) });
    assert.deepEqual(calls(sb), { hubspot: 1, capi: 1 }, "nothing re-sent later");
  });
}

test("crash while holding a job lease: another worker takes over only after the lease expires", () => {
  const sb = sandbox();
  const id = ID("lease");
  assert.match(run(sb, "enqueue", id).out, /true/);
  assert.equal(run(sb, "drain", id, { KILL_AT: "drain:lease-acquired" }).killed, true);
  run(sb, "drain", id);
  const afterFresh = calls(sb);
  assert.ok(afterFresh.hubspot + afterFresh.capi <= 1, "the job held by the dead worker is not sent while its lease is fresh");
  run(sb, "drain", id, { NOW_OFFSET: LEASE_PLUS });
  assert.deepEqual(calls(sb), { hubspot: 1, capi: 1 });
});

test("crash after a 2xx but before recording it: resent once (documented at-least-once residual)", () => {
  const sb = sandbox();
  const id = ID("sent");
  run(sb, "enqueue", id);
  assert.equal(run(sb, "drain", id, { KILL_AT: "drain:sent" }).killed, true);
  run(sb, "drain", id, { NOW_OFFSET: LEASE_PLUS });
  run(sb, "drain", id, { NOW_OFFSET: String(2 * Number(LEASE_PLUS)) });
  const c = calls(sb);
  assert.equal(c.hubspot + c.capi, 3, "exactly one provider request was repeated, never more");
  assert.equal(Math.max(c.hubspot, c.capi), 2);
});

test("crash after recording the result: nothing is resent", () => {
  const sb = sandbox();
  const id = ID("recorded");
  run(sb, "enqueue", id);
  assert.equal(run(sb, "drain", id, { KILL_AT: "drain:result-recorded" }).killed, true);
  run(sb, "drain", id, { NOW_OFFSET: LEASE_PLUS });
  assert.deepEqual(calls(sb), { hubspot: 1, capi: 1 });
});

function spawnDrain(sb, id, env) {
  return new Promise((resolve) => {
    const c = spawn(process.execPath, [...NODE_ARGS, CHILD, "drain", id], {
      env: { ...process.env, TDX_LEDGER_DIR: sb.ledger, PROVIDER_LOG: sb.log, META_CAPI_STAGING_ACCESS_TOKEN: "t", ...env },
    });
    c.on("exit", resolve);
  });
}

test("concurrent workers in separate processes send each job once", async () => {
  const sb = sandbox();
  for (let n = 0; n < 5; n++) run(sb, "enqueue", ID(`conc-${n}`));
  await Promise.all(Array.from({ length: 4 }, () => spawnDrain(sb, ID("conc"), { PROVIDER_DELAY_MS: "150" })));
  assert.deepEqual(calls(sb), { hubspot: 5, capi: 5 });
});

test("expired lease taken over by several workers at once: exactly one sends", async () => {
  const sb = sandbox();
  const id = ID("stale");
  run(sb, "enqueue", id);
  // A dead worker's stale lease on each job.
  const jobs = join(sb.ledger, "staging", "jobs");
  for (const f of readdirSync(jobs).filter((x) => x.endsWith(".json"))) writeFileSync(join(jobs, `${f}.lease.1`), String(Date.now() - 10 * 60_000));
  await Promise.all(Array.from({ length: 5 }, () => spawnDrain(sb, id, { PROVIDER_DELAY_MS: "100" })));
  assert.deepEqual(calls(sb), { hubspot: 1, capi: 1 });
});

test("a production worker in another process never sends staging jobs", () => {
  const sb = sandbox();
  run(sb, "enqueue", ID("env"));
  // Plant a staging job inside the production directory: it must be refused as foreign.
  mkdirSync(join(sb.ledger, "production", "jobs"), { recursive: true });
  const stagingJobs = join(sb.ledger, "staging", "jobs");
  const f = readdirSync(stagingJobs).find((x) => x.endsWith("~hubspot.json"));
  writeFileSync(join(sb.ledger, "production", "jobs", f), readFileSync(join(stagingJobs, f)));
  const r = spawnSync(process.execPath, [...NODE_ARGS, "--input-type=module", "-e", `
    const o = await import(${JSON.stringify(join(dirname(CHILD), "..", "..", "..", "lib", "site", "lead-outbox.ts"))});
    let sent = 0; o.__configureOutbox({ fetch: async () => { sent++; return new Response("{}", { status: 200 }); } });
    const rep = await o.drainOutbox("production");
    console.log(JSON.stringify({ sent, foreign: rep.foreign }));
  `], { env: { ...process.env, TDX_LEDGER_DIR: sb.ledger }, encoding: "utf8" });
  assert.deepEqual(JSON.parse(r.stdout.trim()), { sent: 0, foreign: 1 }, r.stderr);
  assert.deepEqual(calls(sb), { hubspot: 0, capi: 0 });
});

// Purchase log (receiver provider): process restarts never lose or duplicate the queued delivery.
const R = { JOBSET: "receiver" };
test("receiver job: process killed after enqueue, before any send; a fresh process delivers it once", () => {
  const sb = sandbox();
  const id = "purchase-pay-crash1";
  assert.equal(run(sb, "enqueue", id, { ...R, KILL_AT: "expand:marked" }).killed, true);
  run(sb, "drain", id, R);
  assert.deepEqual(calls(sb), { hubspot: 0, capi: 0, receiver: 1 });
  run(sb, "drain", id, { ...R, NOW_OFFSET: String(25 * 3_600_000) });
  assert.deepEqual(calls(sb), { hubspot: 0, capi: 0, receiver: 1 }, "nothing re-sent");
});
test("receiver job: killed after the receiver acked but before recording it; resent once after the lease (receiver dedupes by requestId)", () => {
  const sb = sandbox();
  const id = "purchase-pay-crash2";
  run(sb, "enqueue", id, R);
  assert.equal(run(sb, "drain", id, { ...R, KILL_AT: "drain:sent" }).killed, true);
  run(sb, "drain", id, R);
  assert.equal(calls(sb).receiver, 1, "lease still held by the dead process");
  run(sb, "drain", id, { ...R, NOW_OFFSET: LEASE_PLUS });
  assert.equal(calls(sb).receiver, 2, "at-least-once: the receiver stores one row for the repeated requestId");
  run(sb, "drain", id, { ...R, NOW_OFFSET: String(25 * 3_600_000) });
  assert.equal(calls(sb).receiver, 2);
});
test("receiver job: a refusal body (HTTP 200, success:false) is retried after restart, never recorded as delivered", () => {
  const sb = sandbox();
  const id = "purchase-pay-crash3";
  run(sb, "enqueue", id, R);
  run(sb, "drain", id, { ...R, RECEIVER_ACK: "false" });
  run(sb, "drain", id, { ...R, NOW_OFFSET: "61000" });
  assert.equal(calls(sb).receiver, 2);
  run(sb, "drain", id, { ...R, NOW_OFFSET: String(25 * 3_600_000) });
  assert.equal(calls(sb).receiver, 2, "delivered on the second attempt, then never again");
});
test("receiver jobs: concurrent workers in separate processes send each purchase once", async () => {
  const sb = sandbox();
  for (let n = 0; n < 5; n++) run(sb, "enqueue", `purchase-pay-conc${n}`, R);
  await Promise.all(Array.from({ length: 4 }, () => spawnDrain(sb, "x", { ...R, PROVIDER_DELAY_MS: "150" })));
  assert.deepEqual(calls(sb), { hubspot: 0, capi: 0, receiver: 5 });
});
