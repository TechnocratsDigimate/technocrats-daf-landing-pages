// Real filesystem failure tests for the lead outbox (no injected faults): permission denial for an
// unprivileged process, a read-only mount and a full filesystem that leaves a partial write behind.
// They need root (to mount tmpfs and to drop privileges with setpriv) and skip cleanly elsewhere.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, chmodSync, readdirSync, writeFileSync, rmSync, existsSync, readFileSync, cpSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, "..", "..");
const CHILD = join(HERE, "fixtures", "outbox-child.mjs");
const NODE_ARGS = ["--experimental-strip-types", "--no-warnings"];
const isRoot = typeof process.getuid === "function" && process.getuid() === 0;
const has = (cmd) => spawnSync("sh", ["-c", `command -v ${cmd}`]).status === 0;

function sandbox() {
  const dir = mkdtempSync(join(tmpdir(), "tdx-outbox-fs-"));
  chmodSync(dir, 0o755);
  return { dir, ledger: join(dir, "ledger"), log: join(dir, "providers.jsonl") };
}
function run(sb, action, id, prefix = [], child = CHILD) {
  const argv = [...prefix, process.execPath, ...NODE_ARGS, child, action, id];
  const r = spawnSync(argv[0], argv.slice(1), {
    env: { ...process.env, TDX_LEDGER_DIR: sb.ledger, PROVIDER_LOG: sb.log, META_CAPI_STAGING_ACCESS_TOKEN: "t" },
    encoding: "utf8",
  });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split("\n").pop()).out;
}
function mount(target, opts) {
  mkdirSync(target, { recursive: true });
  return spawnSync("mount", ["-t", "tmpfs", "-o", opts, "tmpfs", target]).status === 0;
}
const umount = (target) => spawnSync("umount", [target]);
const sends = (sb) => (existsSync(sb.log) ? readFileSync(sb.log, "utf8").trim().split("\n").filter(Boolean).length : 0);
const files = (d) => (existsSync(d) ? readdirSync(d) : []);

// The checkout may not be readable by an unprivileged user (CI runners keep it under a 0750 home), so the
// unprivileged child runs from a world-readable copy of the fixture and the outbox module.
function readableCopy(dir) {
  const code = join(dir, "code");
  cpSync(join(REPO, "lib", "site", "lead-outbox.ts"), join(code, "lib", "site", "lead-outbox.ts"));
  cpSync(CHILD, join(code, "scripts", "tests", "fixtures", "outbox-child.mjs"));
  spawnSync("chmod", ["-R", "a+rX", code]);
  return join(code, "scripts", "tests", "fixtures", "outbox-child.mjs");
}

test("permission denied for the server user: OutboxUnavailable EACCES, nothing published, recovers once fixed", { skip: !isRoot || !has("setpriv") }, () => {
  const sb = sandbox();
  mkdirSync(sb.ledger, { mode: 0o700 }); // owned by root; the unprivileged process cannot enter it
  const nobody = ["setpriv", "--reuid=65534", "--regid=65534", "--clear-groups"];
  assert.deepEqual(run(sb, "stage", "tdx-qa-fs-eacces", nobody, readableCopy(sb.dir)), { error: "OutboxUnavailable", code: "EACCES" });
  assert.deepEqual(files(sb.ledger), []);
  assert.equal(run(sb, "enqueue", "tdx-qa-fs-eacces"), true);
  assert.equal(run(sb, "drain", "x").sent, 2);
  assert.equal(sends(sb), 2);
  rmSync(sb.dir, { recursive: true, force: true });
});

test("read-only storage: OutboxUnavailable EROFS (not a misleading ENOENT)", { skip: !isRoot || !has("mount") }, (t) => {
  const sb = sandbox();
  if (!mount(sb.ledger, "ro,size=1m")) return t.skip("tmpfs mount not permitted here");
  try {
    assert.deepEqual(run(sb, "stage", "tdx-qa-fs-erofs"), { error: "OutboxUnavailable", code: "EROFS" });
    assert.equal(sends(sb), 0);
  } finally {
    umount(sb.ledger);
    rmSync(sb.dir, { recursive: true, force: true });
  }
});

test("full filesystem: partial write leaves no visible job, nothing is sent, the lead stages once space returns", { skip: !isRoot || !has("mount") }, (t) => {
  const sb = sandbox();
  if (!mount(sb.ledger, "size=64k")) return t.skip("tmpfs mount not permitted here");
  try {
    mkdirSync(join(sb.ledger, "staging", "held"), { recursive: true });
    mkdirSync(join(sb.ledger, "staging", "claims"));
    mkdirSync(join(sb.ledger, "staging", "jobs"));
    const filler = join(sb.ledger, "filler");
    try { writeFileSync(filler, Buffer.alloc(64 * 1024)); } catch (e) { assert.equal(e.code, "ENOSPC"); }
    assert.deepEqual(run(sb, "stage", "tdx-qa-fs-enospc"), { error: "OutboxUnavailable", code: "ENOSPC" });
    const held = files(join(sb.ledger, "staging", "held"));
    assert.equal(held.filter((f) => f.endsWith(".json")).length, 0, `no published held file: ${held}`);
    assert.equal(run(sb, "drain", "x").sent, 0);
    rmSync(filler);
    assert.equal(run(sb, "enqueue", "tdx-qa-fs-enospc"), true);
    assert.equal(run(sb, "drain", "x").sent, 2);
    assert.equal(sends(sb), 2);
  } finally {
    umount(sb.ledger);
    rmSync(sb.dir, { recursive: true, force: true });
  }
});
