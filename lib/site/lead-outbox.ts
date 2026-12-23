// Durable delivery outbox for lead integrations (HubSpot Forms, Meta CAPI) and for receiver deliveries
// that must not depend on the request that produced them (the course purchase log, provider "receiver").
//
// Layout: <TDX_LEDGER_DIR or os tmpdir/tdx-lead-ledger>/<production|staging>/{held,claims,jobs}.
// Each environment has its own directory. Every operation takes the environment of the request that
// triggered it (resolved by lib/site/deploy-env.ts): a worker draining one environment reads only that
// directory, refuses any job recorded for the other environment, and reads that environment's credentials.
// No process-wide environment state exists, so one request with an unexpected Host cannot redirect others.
//
// Lifecycle of one lead event id (every step is crash-recoverable):
//   1. stage (before the receiver is called): held/<id>.json is written to a temp file, fsynced, then
//      published with link() (exclusive, all-or-nothing). It holds every provider job for the lead.
//   2. confirm (after the receiver acknowledged the stored lead): link(held/<id>.json, claims/<id>.json).
//      link() fails if the claim exists, so exactly one request confirms an id, across retries, restarts
//      and processes. The claim already contains all jobs, so a crash after this point loses nothing.
//   3. expand (under the claim's lease): each job file is created if absent, then the claim is marked
//      expanded. Jobs are not sent until their claim is expanded, so re-running an interrupted expansion
//      can never re-create a job that was already delivered and removed.
//   4. drain (under each job's lease): send; 2xx removes the job; 408/429/5xx/network/timeout retries with
//      backoff; other 4xx or MAX_ATTEMPTS marks it dead for reconciliation. Every drain first re-expands
//      claims left unexpanded by a crash.
// Leases are generation files (<file>.lease.<n>, created exclusively). A lease older than LEASE_MS can be
// taken over by creating generation n+1; only one taker can create it. A holder re-checks that no newer
// generation exists before sending and before recording the result.
//
// Guarantees, stated precisely: at-least-once delivery to each provider for every confirmed lead, while
// the outbox directory is usable. Meta de-duplicates repeated events by event_id. HubSpot Forms has no
// idempotency key: a resend after an ambiguous outcome (timeout, crash between a 2xx and recording it, or a
// worker paused longer than LEASE_MS) can add a second submission to the same contact. Not exactly-once.
//
// Receiver jobs: the payload is stored unsigned; it is signed at every send attempt (fresh timestamp and
// nonce) by the target registered with setReceiverTarget(), so no signing key or receiver URL is ever
// written to disk. Success requires an explicit {success|ok: true} body, because Apps Script answers HTTP 200
// even when it refuses. The payload carries a stable requestId, so the receiver stores one row however
// often the job is re-sent.
//
// Storage: directories 0700, files 0600. HubSpot jobs hold name, phone, email and city until sent or
// RETENTION_MS; then the body is removed. CAPI jobs hold hashed identifiers. No access token is stored.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { DeployEnv } from "./deploy-env";

export type Provider = "hubspot" | "capi" | "receiver";
export type JobState = "pending" | "dead";
export type Job = {
  v: 1;
  id: string;
  provider: Provider;
  env: DeployEnv;
  target: { portalId?: string; formGuid?: string; pixelId?: string; testEventCode?: string };
  body: Record<string, unknown> | null;
  state: JobState;
  attempts: number;
  createdAt: number;
  nextAt: number;
  lastStatus?: number;
  lastError?: string;
};
type Intent = { v: 2; id: string; env: DeployEnv; createdAt: number; expanded: boolean; jobs: NewJob[] };
export type NewJob = { provider: Provider; env: DeployEnv; target: Job["target"]; body: Record<string, unknown> };

const SAFE_ID = /^[A-Za-z0-9_-]{1,80}$/;
export const BACKOFF_MS = [60_000, 5 * 60_000, 30 * 60_000, 2 * 3_600_000, 6 * 3_600_000, 24 * 3_600_000];
export const MAX_ATTEMPTS = BACKOFF_MS.length + 1;
const RETENTION_MS = 7 * 24 * 3_600_000;
export const LEASE_MS = 2 * 60_000;
const REQUEST_TIMEOUT_MS = 10_000;
const TMP_MAX_AGE_MS = 3_600_000;

/** Thrown when the outbox directory cannot be used (read-only, permission, disk full, ...). */
export class OutboxUnavailable extends Error {
  code: string;
  constructor(code: string, cause?: unknown) {
    super(`outbox unavailable: ${code}`);
    this.name = "OutboxUnavailable";
    this.code = code;
    if (cause) (this as { cause?: unknown }).cause = cause;
  }
}

type Fault = (op: string, file: string) => void | "partial";
type Deps = { fetch: typeof fetch; now: () => number; boundary: (name: string) => void; fault: Fault };
let deps: Deps = { fetch: (...a) => fetch(...a), now: () => Date.now(), boundary: () => {}, fault: () => {} };

const base = () => process.env.TDX_LEDGER_DIR || path.join(os.tmpdir(), "tdx-lead-ledger");
const root = (env: DeployEnv) => path.join(base(), env);
const heldDir = (env: DeployEnv) => path.join(root(env), "held");
const claimsDir = (env: DeployEnv) => path.join(root(env), "claims");
const jobsDir = (env: DeployEnv) => path.join(root(env), "jobs");
const jobFile = (env: DeployEnv, id: string, p: Provider) => path.join(jobsDir(env), `${id}~${p}.json`);
const tmpName = (file: string) => `${file}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`;

// ─── file primitives (fault-injectable for tests) ─────────────────────────────
function ensureDirs(env: DeployEnv) {
  for (const d of [root(env), heldDir(env), claimsDir(env), jobsDir(env)]) {
    deps.fault("mkdir", d);
    try {
      fs.mkdirSync(d, { recursive: true, mode: 0o700 });
    } catch (e) {
      // Recursive mkdir reports a read-only parent as ENOENT; surface the real cause.
      if ((e as NodeJS.ErrnoException).code === "ENOENT") fs.mkdirSync(firstMissing(d), { mode: 0o700 });
      throw e;
    }
  }
}

function firstMissing(d: string): string {
  let p = d;
  while (!fs.existsSync(path.dirname(p)) && path.dirname(p) !== p) p = path.dirname(p);
  return p;
}

function writeTmp(file: string, data: string): string {
  const tmp = tmpName(file);
  const mode = deps.fault("write", tmp);
  if (mode === "partial") {
    fs.writeFileSync(tmp, data.slice(0, Math.floor(data.length / 2)), { mode: 0o600 });
    const e = new Error("ENOSPC: no space left on device (injected)") as NodeJS.ErrnoException;
    e.code = "ENOSPC";
    throw e;
  }
  const fd = fs.openSync(tmp, "wx", 0o600);
  try {
    fs.writeFileSync(fd, data);
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  deps.boundary(`tmp:${path.basename(path.dirname(file))}`);
  return tmp;
}

/** Atomic replace. */
function writeAtomic(file: string, data: string) {
  const tmp = writeTmp(file, data);
  try {
    deps.fault("rename", file);
    fs.renameSync(tmp, file);
  } catch (e) {
    fs.rmSync(tmp, { force: true });
    throw e;
  }
}

/** Atomic create: false if the file already exists. */
function createExclusive(file: string, data: string): boolean {
  const tmp = writeTmp(file, data);
  try {
    deps.fault("link", file);
    fs.linkSync(tmp, file);
    return true;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "EEXIST") return false;
    throw e;
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

function readJson<T>(file: string): T | null {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as T;
  } catch {
    return null;
  }
}
const readJob = (file: string): Job | null => {
  const j = readJson<Job>(file);
  return j && j.v === 1 && SAFE_ID.test(j.id) && (j.provider === "hubspot" || j.provider === "capi" || j.provider === "receiver") ? j : null;
};
const readIntent = (file: string): Intent | null => {
  const j = readJson<Intent>(file);
  return j && j.v === 2 && SAFE_ID.test(j.id) && Array.isArray(j.jobs) ? j : null;
};
const exists = (f: string) => fs.existsSync(f);

function wrapUnavailable(err: unknown): never {
  if (err instanceof OutboxUnavailable) throw err;
  const code = (err as NodeJS.ErrnoException)?.code || "EIO";
  throw new OutboxUnavailable(code, err);
}

// ─── leases ───────────────────────────────────────────────────────────────────
type Lease = { target: string; gen: number };

function leaseFiles(target: string) {
  const dir = path.dirname(target);
  const prefix = `${path.basename(target)}.lease.`;
  let names: string[] = [];
  try { names = fs.readdirSync(dir); } catch { return []; }
  return names
    .filter((f) => f.startsWith(prefix))
    .map((f) => ({ gen: Number(f.slice(prefix.length)), file: path.join(dir, f) }))
    .filter((x) => Number.isInteger(x.gen) && x.gen > 0)
    .sort((a, b) => a.gen - b.gen);
}

function acquireLease(target: string): Lease | null {
  const all = leaseFiles(target);
  const top = all[all.length - 1];
  if (top) {
    let at = NaN;
    try { at = Number(fs.readFileSync(top.file, "utf8").trim() || "NaN"); } catch { /* released meanwhile */ }
    // A fresh lease means another worker is busy. An unreadable timestamp is a crash mid-write: stale.
    if (Number.isFinite(at) && deps.now() - at <= LEASE_MS) return null;
  }
  const gen = (top?.gen ?? 0) + 1;
  try {
    fs.writeFileSync(`${target}.lease.${gen}`, String(deps.now()), { flag: "wx", mode: 0o600 });
  } catch {
    return null; // another worker created this generation first
  }
  const lease = { target, gen };
  return leaseHeld(lease) ? lease : null;
}

function leaseHeld(l: Lease) {
  return exists(`${l.target}.lease.${l.gen}`) && !leaseFiles(l.target).some((x) => x.gen > l.gen);
}

function releaseLease(l: Lease) {
  for (const x of leaseFiles(l.target)) if (x.gen <= l.gen) fs.rmSync(x.file, { force: true });
}

// ─── active environments (for timers and housekeeping only) ───────────────────
const active = new Set<DeployEnv>();

/** Marks an environment as served by this process, so its timer and housekeeping run. */
export function activateOutbox(env: DeployEnv) {
  if (active.has(env)) return;
  active.add(env);
  try { housekeeping(env); } catch { /* reported by outboxHealth */ }
}

// ─── staging, confirmation, expansion ─────────────────────────────────────────
export type StageResult = "staged" | "already_staged" | "already_confirmed" | "refused";

/** Persists every provider job for a lead before the receiver is called. Throws OutboxUnavailable. */
export function stageIntegrations(env: DeployEnv, id: string, jobs: NewJob[]): StageResult {
  if (!SAFE_ID.test(id) || jobs.some((j) => j.env !== env)) return "refused";
  try {
    ensureDirs(env);
    if (exists(path.join(claimsDir(env), `${id}.json`))) return "already_confirmed";
    const intent: Intent = { v: 2, id, env, createdAt: deps.now(), expanded: false, jobs };
    const created = createExclusive(path.join(heldDir(env), `${id}.json`), JSON.stringify(intent));
    deps.boundary("stage:published");
    return created ? "staged" : "already_staged";
  } catch (err) {
    wrapUnavailable(err);
  }
}

/**
 * Confirms a staged lead after the receiver stored it. True only for the one call that confirms the id;
 * false if it was confirmed before. Throws OutboxUnavailable, or Error("not staged").
 * Jobs for the providers in `skip` are dropped before anything can send them.
 */
export function confirmIntegrations(env: DeployEnv, id: string, skip: Provider[] = []): boolean {
  if (!SAFE_ID.test(id)) return false;
  const held = path.join(heldDir(env), `${id}.json`);
  const claim = path.join(claimsDir(env), `${id}.json`);
  try {
    const intent = skip.length ? readIntent(held) : null;
    if (intent) writeAtomic(held, JSON.stringify({ ...intent, jobs: intent.jobs.filter((j) => !skip.includes(j.provider)) }));
    try {
      deps.fault("link", claim);
      fs.linkSync(held, claim);
    } catch (e) {
      const code = (e as NodeJS.ErrnoException).code;
      if (code === "EEXIST") { fs.rmSync(held, { force: true }); return false; }
      if (code === "ENOENT") { if (exists(claim)) return false; throw new Error("not staged"); }
      throw e;
    }
    deps.boundary("confirm:claim-published");
    fs.rmSync(held, { force: true });
    deps.boundary("confirm:held-removed");
    try {
      expandClaim(env, id);
    } catch (err) {
      // The claim holds every job; the next drain finishes the expansion.
      console.error("[lead-outbox] expansion interrupted; the next drain recovers it", { id, error: (err as Error).message });
    }
    return true;
  } catch (err) {
    if (err instanceof Error && err.message === "not staged") throw err;
    wrapUnavailable(err);
  }
}

/** Creates any missing job files for a confirmed claim, then marks it expanded. Idempotent. */
function expandClaim(env: DeployEnv, id: string): boolean {
  const claim = path.join(claimsDir(env), `${id}.json`);
  const lease = acquireLease(claim);
  if (!lease) return false;
  try {
    const intent = readIntent(claim);
    if (!intent || intent.expanded) return true;
    if (intent.env !== env) { console.error("[lead-outbox] claim from another environment ignored", { id }); return false; }
    for (const j of intent.jobs) {
      const job: Job = { v: 1, id, provider: j.provider, env: j.env, target: j.target, body: j.body, state: "pending", attempts: 0, createdAt: intent.createdAt, nextAt: deps.now() };
      createExclusive(jobFile(env, id, j.provider), JSON.stringify(job));
      deps.boundary(`expand:job-written:${j.provider}`);
    }
    if (!leaseHeld(lease)) return false;
    writeAtomic(claim, JSON.stringify({ ...intent, expanded: true, jobs: [] }));
    deps.boundary("expand:marked");
    return true;
  } finally {
    releaseLease(lease);
  }
}

/** Stage + confirm in one call (tests and tools). */
export function enqueueIntegrations(env: DeployEnv, id: string, jobs: NewJob[]): boolean {
  const s = stageIntegrations(env, id, jobs);
  if (s === "refused" || s === "already_confirmed") return false;
  return confirmIntegrations(env, id);
}

// ─── delivery ─────────────────────────────────────────────────────────────────
/** Where receiver jobs of one environment go, and how a payload is signed. Null: not configured. */
export type ReceiverTarget = { url: string; body: (payload: Record<string, unknown>) => string };
let receiverTarget: ((env: DeployEnv) => ReceiverTarget | null) | null = null;
/** Registered by lib/site/receiver-delivery.ts (kept separate so this module has no runtime imports). */
export function setReceiverTarget(fn: ((env: DeployEnv) => ReceiverTarget | null) | null) {
  receiverTarget = fn;
}

async function sendToReceiver(job: Job & { body: Record<string, unknown> }): Promise<SendResult> {
  // Not configured in this process or environment: retried with backoff, never dropped.
  const target = receiverTarget?.(job.env) ?? null;
  if (!target) return { ok: false, permanent: false, error: "receiver not configured" };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await deps.fetch(target.url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: target.body(job.body),
      cache: "no-store",
      signal: controller.signal,
    });
    const ack = (await res.json().catch(() => null)) as { ok?: boolean; success?: boolean } | null;
    if (res.ok && (ack?.success === true || ack?.ok === true)) return { ok: true, permanent: false, status: res.status };
    // A refusal (for example a key mismatch during rotation) is fixable by configuration: keep retrying.
    return { ok: false, permanent: false, status: res.status, error: res.ok ? "receiver refused" : `http ${res.status}` };
  } catch (err) {
    return { ok: false, permanent: false, error: err instanceof Error ? err.name : "network error" };
  } finally {
    clearTimeout(timer);
  }
}

/** v19.0 expired on 21 May 2026. v25.0 is supported until 29 July 2028. */
export const META_GRAPH_VERSION = "v25.0";

/** The HubSpot form body without our td_ attribution fields. */
export function withoutAttributionFields(body: Record<string, unknown>): Record<string, unknown> {
  const fields = Array.isArray(body.fields) ? (body.fields as { name?: string }[]) : [];
  return { ...body, fields: fields.filter((f) => !String(f?.name).startsWith("td_")) };
}

type SendResult = { ok: boolean; permanent: boolean; status?: number; error?: string };

async function send(job: Job): Promise<SendResult> {
  if (!job.body) return { ok: false, permanent: true, error: "body purged" };
  if (job.provider === "receiver") return sendToReceiver(job as Job & { body: Record<string, unknown> });
  let url: string;
  let body: Record<string, unknown> = job.body;
  if (job.provider === "hubspot") {
    const { portalId, formGuid } = job.target;
    if (!portalId || !formGuid) return { ok: false, permanent: true, error: "no HubSpot target" };
    url = `https://api.hsforms.com/submissions/v3/integration/submit/${portalId}/${formGuid}`;
  } else {
    // The token is read at send time from the job's environment and is never stored.
    const token = (job.env === "production" ? process.env.META_CAPI_ACCESS_TOKEN : process.env.META_CAPI_STAGING_ACCESS_TOKEN)?.trim();
    const pixelId = job.target.pixelId;
    if (!token || !pixelId) return { ok: false, permanent: true, error: "CAPI destination no longer configured" };
    url = `https://graph.facebook.com/${META_GRAPH_VERSION}/${pixelId}/events?access_token=${encodeURIComponent(token)}`;
    if (job.target.testEventCode) body = { ...body, test_event_code: job.target.testEventCode };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const post = (payload: Record<string, unknown>) => deps.fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: controller.signal,
    });
    let res = await post(body);
    // HubSpot refuses the whole submission (400, nothing stored) while a field is missing from the form. The
    // lead matters more than its source: send it again without the attribution fields.
    if (job.provider === "hubspot" && res.status === 400) {
      const plain = withoutAttributionFields(body);
      if ((plain.fields as unknown[]).length < (body.fields as unknown[]).length) {
        console.warn("[lead-outbox] HubSpot refused the attribution fields; add the td_ fields to the form", { id: job.id });
        res = await post(plain);
      }
    }
    if (res.ok) return { ok: true, permanent: false, status: res.status };
    const permanent = res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429;
    const text = await res.text().catch(() => "");
    return { ok: false, permanent, status: res.status, error: text.slice(0, 300) };
  } catch (err) {
    return { ok: false, permanent: false, error: err instanceof Error ? err.name : "network error" };
  } finally {
    clearTimeout(timer);
  }
}

export type DrainReport = { sent: number; retried: number; dead: number; skipped: number; recovered: number; foreign: number };
const draining = new Map<DeployEnv, Promise<DrainReport>>();
const lastHousekeeping = new Map<DeployEnv, number>();

function listJson(dir: string) {
  try { return fs.readdirSync(dir).filter((f) => f.endsWith(".json")); } catch { return []; }
}

/** Recovers interrupted expansions, then attempts every due job of one environment once. */
export function drainOutbox(env: DeployEnv): Promise<DrainReport> {
  const running = draining.get(env);
  if (running) return running;
  activateOutbox(env);
  const run = (async () => {
    const report: DrainReport = { sent: 0, retried: 0, dead: 0, skipped: 0, recovered: 0, foreign: 0 };
    for (const f of listJson(claimsDir(env))) {
      const intent = readIntent(path.join(claimsDir(env), f));
      if (intent && !intent.expanded && expandClaim(env, intent.id)) report.recovered++;
    }
    for (const f of listJson(jobsDir(env))) {
      const file = path.join(jobsDir(env), f);
      const job = readJob(file);
      if (!job || job.state !== "pending" || job.nextAt > deps.now()) continue;
      if (job.env !== env) { report.foreign++; continue; }
      const claim = readIntent(path.join(claimsDir(env), `${job.id}.json`));
      if (claim && !claim.expanded) continue; // expansion not finished: never send yet
      const lease = acquireLease(file);
      if (!lease) { report.skipped++; continue; }
      try {
        deps.boundary("drain:lease-acquired");
        const fresh = readJob(file); // re-read under the lease
        if (!fresh || fresh.state !== "pending" || fresh.env !== env || !leaseHeld(lease)) continue;
        const r = await send(fresh);
        deps.boundary(r.ok ? "drain:sent" : "drain:failed");
        if (!leaseHeld(lease)) {
          console.error("[lead-outbox] lease lost during send; result not recorded, job stays pending", { id: fresh.id, provider: fresh.provider });
          continue;
        }
        fresh.attempts++;
        fresh.lastStatus = r.status;
        fresh.lastError = r.error;
        if (r.ok) {
          fs.rmSync(file, { force: true });
          report.sent++;
        } else if (r.permanent || fresh.attempts >= MAX_ATTEMPTS) {
          fresh.state = "dead";
          writeAtomic(file, JSON.stringify(fresh));
          report.dead++;
          console.error("[lead-outbox] delivery needs manual reconciliation", { id: fresh.id, provider: fresh.provider, attempts: fresh.attempts, status: r.status, error: r.error });
        } else {
          fresh.nextAt = deps.now() + BACKOFF_MS[Math.min(fresh.attempts - 1, BACKOFF_MS.length - 1)];
          writeAtomic(file, JSON.stringify(fresh));
          report.retried++;
          console.warn("[lead-outbox] delivery failed, will retry", { id: fresh.id, provider: fresh.provider, attempts: fresh.attempts, status: r.status, error: r.error });
        }
        deps.boundary("drain:result-recorded");
      } catch (err) {
        console.error("[lead-outbox] could not record a delivery result; job stays pending", { file: f, error: (err as Error).message });
      } finally {
        releaseLease(lease);
      }
    }
    if (deps.now() - (lastHousekeeping.get(env) ?? 0) > 3_600_000) housekeeping(env);
    return report;
  })().finally(() => {
    draining.delete(env);
    schedule(env);
  });
  draining.set(env, run);
  return run;
}

/** Retention and cleanup for one environment. */
export function housekeeping(env: DeployEnv) {
  lastHousekeeping.set(env, deps.now());
  const cutoff = deps.now() - RETENTION_MS;
  for (const dir of [heldDir(env), claimsDir(env), jobsDir(env)]) {
    let names: string[] = [];
    try { names = fs.readdirSync(dir); } catch { continue; }
    for (const f of names) {
      const file = path.join(dir, f);
      try {
        if (f.endsWith(".tmp")) {
          if (deps.now() - fs.statSync(file).mtimeMs > TMP_MAX_AGE_MS) fs.rmSync(file, { force: true });
        } else if (dir === heldDir(env)) {
          const i = readIntent(file);
          // A confirmed id leaves a held copy only after a crash between link and unlink.
          if (exists(path.join(claimsDir(env), f))) fs.rmSync(file, { force: true });
          else if (i && i.createdAt < cutoff) fs.rmSync(file, { force: true }); // never confirmed: personal data removed
        } else if (dir === claimsDir(env) && f.endsWith(".json")) {
          const i = readIntent(file);
          if (i && i.expanded && i.createdAt < cutoff) fs.rmSync(file, { force: true });
        } else if (f.endsWith(".json")) {
          const job = readJob(file);
          if (job && job.createdAt < cutoff && job.body) {
            job.body = null;
            if (job.state === "pending") job.state = "dead";
            writeAtomic(file, JSON.stringify(job));
          }
        }
      } catch {
        /* best effort; status reports what is left */
      }
    }
  }
}

/** Counts for operators. No personal data. */
export function outboxStatus(env: DeployEnv) {
  const out = {
    env, pending: 0, dead: 0, unexpanded: 0, corrupt: 0,
    unconfirmed: [] as { id: string; ageMinutes: number }[],
    deadJobs: [] as { id: string; provider: Provider; attempts: number; lastStatus?: number }[],
  };
  for (const f of listJson(jobsDir(env))) {
    const j = readJob(path.join(jobsDir(env), f));
    if (!j) { out.corrupt++; continue; }
    if (j.state === "pending") out.pending++;
    else { out.dead++; out.deadJobs.push({ id: j.id, provider: j.provider, attempts: j.attempts, lastStatus: j.lastStatus }); }
  }
  for (const f of listJson(claimsDir(env))) {
    const i = readIntent(path.join(claimsDir(env), f));
    if (!i) out.corrupt++;
    else if (!i.expanded) out.unexpanded++;
  }
  for (const f of listJson(heldDir(env))) {
    const i = readIntent(path.join(heldDir(env), f));
    if (!i) { out.corrupt++; continue; }
    // Staged but never confirmed: the receiver call failed, or its acknowledgement was lost. Check the
    // sheet's Request ID column; if the row exists, confirm it (scripts/ops/lead-outbox.mjs confirm <id>).
    if (deps.now() - i.createdAt > 10 * 60_000) out.unconfirmed.push({ id: i.id, ageMinutes: Math.round((deps.now() - i.createdAt) / 60_000) });
  }
  return out;
}

/** Writability probe for health checks. */
export function outboxHealth(env: DeployEnv): { ok: true } | { ok: false; code: string } {
  try {
    ensureDirs(env);
    // Exercises every primitive the outbox needs: temp write + fsync, hard link (exclusive create), rename.
    const probe = path.join(root(env), `.probe-${process.pid}`);
    fs.rmSync(probe, { force: true });
    createExclusive(probe, String(deps.now()));
    writeAtomic(probe, String(deps.now()));
    fs.rmSync(probe, { force: true });
    return { ok: true };
  } catch (err) {
    return { ok: false, code: (err as NodeJS.ErrnoException)?.code || "EIO" };
  }
}

/** Moves a dead job back to pending (operator reconciliation). */
export function requeueDead(env: DeployEnv, id: string, provider: Provider): boolean {
  if (!SAFE_ID.test(id)) return false;
  const file = jobFile(env, id, provider);
  const job = readJob(file);
  if (!job || job.env !== env || job.state !== "dead" || !job.body) return false;
  job.state = "pending";
  job.attempts = 0;
  job.nextAt = deps.now();
  writeAtomic(file, JSON.stringify(job));
  return true;
}

const timers = new Map<DeployEnv, ReturnType<typeof setTimeout>>();

/** Arms one timer per environment for its next due job. */
export function schedule(env: DeployEnv) {
  const old = timers.get(env);
  if (old) { clearTimeout(old); timers.delete(env); }
  let next = Infinity;
  for (const f of listJson(jobsDir(env))) {
    const j = readJob(path.join(jobsDir(env), f));
    if (j && j.state === "pending") next = Math.min(next, j.nextAt);
  }
  if (next === Infinity) return;
  const delay = Math.min(Math.max(next - deps.now(), 1_000), 3_600_000);
  const t = setTimeout(() => { timers.delete(env); void drainOutbox(env); }, delay);
  t.unref?.();
  timers.set(env, t);
}

/** Test hooks. */
export function __configureOutbox(d: Partial<Deps>) {
  deps = { ...deps, ...d };
}
export function __resetOutbox(opts: { keepFiles?: boolean } = {}) {
  for (const t of timers.values()) clearTimeout(t);
  timers.clear();
  draining.clear();
  lastHousekeeping.clear();
  active.clear();
  deps = { ...deps, boundary: () => {}, fault: () => {} };
  if (!opts.keepFiles) fs.rmSync(base(), { recursive: true, force: true });
}
