// Per-process idempotency ledger for TDX enquiries, keyed by the client's eventId.
// - Concurrent requests with the same id share one webhook delivery (coalesced).
// - A retry after an acknowledged delivery is answered from the ledger without re-sending.
// - "integrated" records that HubSpot/CAPI were dispatched for the id, so a retry that the
//   receiver reports as a duplicate (stored, but our acknowledgement was lost) dispatches them once.
// Durable de-duplication of the stored row across restarts is the receiver's job (receiver-v4: Request ID column).
// The "integrated" claim is also written to a small append-only file before HubSpot/CAPI are dispatched, so a
// retry that crosses a server restart does not dispatch them a second time (HubSpot Forms has no idempotency key).
// The claim is written first: a crash between claim and dispatch drops that one dispatch (the stored row remains),
// which is preferred over a duplicate HubSpot submission. Location: TDX_LEDGER_DIR, else <os tmpdir>/tdx-lead-ledger.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export type LedgerResult = { status: number; body: Record<string, unknown> };

const TTL_MS = 24 * 60 * 60 * 1000;
const MAX = 2000;

const done = new Map<string, number>();
const integrated = new Map<string, number>();
const inflight = new Map<string, Promise<LedgerResult>>();

function prune(map: Map<string, number>, now: number) {
  for (const [k, at] of map) {
    if (now - at > TTL_MS || map.size > MAX) map.delete(k);
    else break; // insertion order = age order
  }
}

const SAFE_ID = /^[A-Za-z0-9_-]{1,80}$/;
let loaded = false;
let fileLines = 0;

function ledgerFile() {
  return path.join(process.env.TDX_LEDGER_DIR || path.join(os.tmpdir(), "tdx-lead-ledger"), "integrated.log");
}

function loadClaims(now: number) {
  if (loaded) return;
  loaded = true;
  let text = "";
  try {
    text = fs.readFileSync(ledgerFile(), "utf8");
  } catch {
    return; // no file yet
  }
  for (const line of text.split("\n")) {
    const [at, id] = line.split(" ");
    const t = Number(at);
    if (!id || !SAFE_ID.test(id) || !Number.isFinite(t)) continue;
    fileLines++;
    if (now - t <= TTL_MS) integrated.set(id, t);
  }
}

function persistClaim(id: string, at: number) {
  const file = ledgerFile();
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
    if (fileLines >= MAX * 2) {
      // Compact: rewrite only live claims, atomically.
      const tmp = `${file}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, [...integrated].map(([k, t]) => `${t} ${k}\n`).join(""), { mode: 0o600 });
      fs.renameSync(tmp, file);
      fileLines = integrated.size;
    }
    fs.appendFileSync(file, `${at} ${id}\n`, { mode: 0o600 });
    fileLines++;
  } catch (err) {
    console.error("[lead-ledger] could not persist integration claim; falling back to in-process only.", err);
  }
}

/** True exactly once per id (across restarts while the ledger file survives): the caller may dispatch HubSpot/CAPI. */
export function markIntegrated(id: string): boolean {
  const now = Date.now();
  loadClaims(now);
  prune(integrated, now);
  if (integrated.has(id)) return false;
  integrated.set(id, now);
  if (SAFE_ID.test(id)) persistClaim(id, now);
  return true;
}

export async function deliverOnce(id: string, deliver: () => Promise<LedgerResult>): Promise<LedgerResult> {
  const now = Date.now();
  prune(done, now);
  if (done.has(id)) return { status: 200, body: { ok: true, duplicate: false, replayed: true } };
  const pending = inflight.get(id);
  if (pending) {
    const r = await pending;
    return r.body.ok === true ? { status: 200, body: { ...r.body, replayed: true } } : r;
  }
  const p = deliver();
  inflight.set(id, p);
  try {
    const r = await p;
    if (r.body.ok === true) done.set(id, Date.now());
    return r;
  } finally {
    inflight.delete(id);
  }
}

/** Test hook: forget everything, including the claim file. */
export function __resetLeadLedger() {
  __simulateRestart();
  fs.rmSync(ledgerFile(), { force: true });
}

/** Test hook: drop in-process state only, as a server restart would. */
export function __simulateRestart() {
  done.clear();
  integrated.clear();
  inflight.clear();
  loaded = false;
  fileLines = 0;
}
