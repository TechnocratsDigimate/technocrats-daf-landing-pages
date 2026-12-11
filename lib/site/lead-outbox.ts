// Durable delivery outbox for TDX enquiry integrations (HubSpot Forms, Meta CAPI).
//
// Guarantees, stated precisely:
// - Claim: one claim file per lead event id, created with O_EXCL ("wx"). Only the request that creates it
//   enqueues integrations, so a retry, a duplicate receiver acknowledgement, a restart or a second Node
//   process sharing the directory cannot enqueue the same lead twice.
// - Delivery: each provider job is a file. A failed request (network error, timeout, HTTP 408/429/5xx) is
//   retried with backoff, across restarts, until it succeeds or reaches MAX_ATTEMPTS. A permanent rejection
//   (other 4xx) or exhausted retries marks the job "dead": it is kept and logged for manual reconciliation,
//   never silently dropped. Successful jobs are removed.
// - Duplicates: Meta deduplicates by event_id, so CAPI retries are safe. HubSpot Forms has no idempotency
//   key: a retry after an ambiguous failure (timeout, or a response lost after HubSpot accepted it) can add a
//   second form submission to the same contact (HubSpot deduplicates contacts by email). This is
//   at-least-once delivery to HubSpot, not exactly-once.
// - Storage: TDX_LEDGER_DIR, else <os tmpdir>/tdx-lead-ledger. Directory 0700, files 0600. Pending and dead
//   HubSpot jobs hold the enquirer's name, phone, email and city until sent or until RETENTION_MS, after
//   which the body is removed and only the marker stays. CAPI jobs hold only hashed identifiers. No access
//   token is ever written to disk.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { DeployEnv } from "./deploy-env";

export type Provider = "hubspot" | "capi";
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

const SAFE_ID = /^[A-Za-z0-9_-]{1,80}$/;
export const BACKOFF_MS = [60_000, 5 * 60_000, 30 * 60_000, 2 * 3_600_000, 6 * 3_600_000, 24 * 3_600_000];
export const MAX_ATTEMPTS = BACKOFF_MS.length + 1;
const RETENTION_MS = 7 * 24 * 3_600_000;
const LEASE_MS = 2 * 60_000;
const REQUEST_TIMEOUT_MS = 10_000;

type Deps = { fetch: typeof fetch; now: () => number };
let deps: Deps = { fetch: (...a) => fetch(...a), now: () => Date.now() };

function root() {
  return process.env.TDX_LEDGER_DIR || path.join(os.tmpdir(), "tdx-lead-ledger");
}
const claimsDir = () => path.join(root(), "claims");
const jobsDir = () => path.join(root(), "jobs");
const jobFile = (id: string, p: Provider) => path.join(jobsDir(), `${id}~${p}.json`);

function ensureDirs() {
  for (const d of [root(), claimsDir(), jobsDir()]) fs.mkdirSync(d, { recursive: true, mode: 0o700 });
}

function writeJob(job: Job) {
  const file = jobFile(job.id, job.provider);
  const tmp = `${file}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(job), { mode: 0o600 });
  fs.renameSync(tmp, file); // atomic replace
}

function readJob(file: string): Job | null {
  try {
    const j = JSON.parse(fs.readFileSync(file, "utf8")) as Job;
    return j && j.v === 1 && SAFE_ID.test(j.id) ? j : null;
  } catch {
    return null;
  }
}

export type NewJob = { provider: Provider; env: DeployEnv; target: Job["target"]; body: Record<string, unknown> };

/**
 * Claims the lead id and stores its provider jobs. Returns false if the id was already claimed (by this or
 * any earlier request, process or run), in which case nothing is enqueued. Unsafe ids are refused.
 * Throws only if the outbox directory is unusable; the caller then falls back to a direct, unretried send.
 */
export function enqueueIntegrations(id: string, jobs: NewJob[]): boolean {
  if (!SAFE_ID.test(id)) return false;
  ensureDirs();
  try {
    fs.writeFileSync(path.join(claimsDir(), id), String(deps.now()), { flag: "wx", mode: 0o600 });
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "EEXIST") return false;
    throw err;
  }
  const now = deps.now();
  for (const j of jobs) {
    writeJob({ v: 1, id, provider: j.provider, env: j.env, target: j.target, body: j.body, state: "pending", attempts: 0, createdAt: now, nextAt: now });
  }
  return true;
}

type SendResult = { ok: boolean; permanent: boolean; status?: number; error?: string };

async function send(job: Job): Promise<SendResult> {
  if (!job.body) return { ok: false, permanent: true, error: "body purged" };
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
    url = `https://graph.facebook.com/v19.0/${pixelId}/events?access_token=${encodeURIComponent(token)}`;
    if (job.target.testEventCode) body = { ...body, test_event_code: job.target.testEventCode };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await deps.fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: controller.signal,
    });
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

function acquireLease(file: string): boolean {
  const lease = `${file}.lease`;
  try {
    fs.writeFileSync(lease, String(deps.now()), { flag: "wx", mode: 0o600 });
    return true;
  } catch {
    try {
      const at = Number(fs.readFileSync(lease, "utf8"));
      if (deps.now() - at > LEASE_MS) {
        fs.rmSync(lease, { force: true });
        fs.writeFileSync(lease, String(deps.now()), { flag: "wx", mode: 0o600 });
        return true;
      }
    } catch {
      /* another process took it */
    }
    return false;
  }
}

export type DrainReport = { sent: number; retried: number; dead: number; skipped: number };
let draining: Promise<DrainReport> | null = null;
let lastHousekeeping = 0;

/** Attempts every due pending job once. Safe to call concurrently and from several processes. */
export function drainOutbox(): Promise<DrainReport> {
  if (draining) return draining;
  draining = (async () => {
    const report: DrainReport = { sent: 0, retried: 0, dead: 0, skipped: 0 };
    let files: string[] = [];
    try {
      files = fs.readdirSync(jobsDir()).filter((f) => f.endsWith(".json"));
    } catch {
      return report;
    }
    for (const f of files) {
      const file = path.join(jobsDir(), f);
      const job = readJob(file);
      if (!job || job.state !== "pending" || job.nextAt > deps.now()) continue;
      if (!acquireLease(file)) { report.skipped++; continue; }
      try {
        const fresh = readJob(file); // re-read under the lease
        if (!fresh || fresh.state !== "pending") continue;
        const r = await send(fresh);
        fresh.attempts++;
        fresh.lastStatus = r.status;
        fresh.lastError = r.error;
        if (r.ok) {
          fs.rmSync(file, { force: true });
          report.sent++;
        } else if (r.permanent || fresh.attempts >= MAX_ATTEMPTS) {
          fresh.state = "dead";
          writeJob(fresh);
          report.dead++;
          console.error("[lead-outbox] delivery needs manual reconciliation", { id: fresh.id, provider: fresh.provider, attempts: fresh.attempts, status: r.status, error: r.error });
        } else {
          fresh.nextAt = deps.now() + BACKOFF_MS[Math.min(fresh.attempts - 1, BACKOFF_MS.length - 1)];
          writeJob(fresh);
          report.retried++;
          console.warn("[lead-outbox] delivery failed, will retry", { id: fresh.id, provider: fresh.provider, attempts: fresh.attempts, status: r.status, error: r.error });
        }
      } finally {
        fs.rmSync(`${file}.lease`, { force: true });
      }
    }
    if (deps.now() - lastHousekeeping > 3_600_000) housekeeping();
    return report;
  })().finally(() => {
    draining = null;
    schedule();
  });
  return draining;
}

/** Prunes old claims and removes personal data from dead jobs older than the retention period. */
export function housekeeping() {
  lastHousekeeping = deps.now();
  const cutoff = deps.now() - RETENTION_MS;
  try {
    for (const f of fs.readdirSync(claimsDir())) {
      const at = Number(fs.readFileSync(path.join(claimsDir(), f), "utf8"));
      if (Number.isFinite(at) && at < cutoff) fs.rmSync(path.join(claimsDir(), f), { force: true });
    }
    for (const f of fs.readdirSync(jobsDir()).filter((x) => x.endsWith(".json"))) {
      const file = path.join(jobsDir(), f);
      const job = readJob(file);
      if (job && job.createdAt < cutoff && job.body) {
        job.body = null;
        if (job.state === "pending") job.state = "dead";
        writeJob(job);
      }
    }
  } catch {
    /* directory not created yet */
  }
}

/** Counts for operators. Contains no personal data. */
export function outboxStatus() {
  const out = { pending: 0, dead: 0, deadJobs: [] as { id: string; provider: Provider; attempts: number; lastStatus?: number }[] };
  try {
    for (const f of fs.readdirSync(jobsDir()).filter((x) => x.endsWith(".json"))) {
      const j = readJob(path.join(jobsDir(), f));
      if (!j) continue;
      if (j.state === "pending") out.pending++;
      else { out.dead++; out.deadJobs.push({ id: j.id, provider: j.provider, attempts: j.attempts, lastStatus: j.lastStatus }); }
    }
  } catch {
    /* empty */
  }
  return out;
}

/** Moves a dead job back to pending (operator reconciliation). */
export function requeueDead(id: string, provider: Provider): boolean {
  const file = jobFile(id, provider);
  const job = readJob(file);
  if (!job || job.state !== "dead" || !job.body) return false;
  job.state = "pending";
  job.attempts = 0;
  job.nextAt = deps.now();
  writeJob(job);
  return true;
}

let timer: ReturnType<typeof setTimeout> | null = null;

/** Arms one timer for the next due pending job. */
export function schedule() {
  if (timer) { clearTimeout(timer); timer = null; }
  let next = Infinity;
  try {
    for (const f of fs.readdirSync(jobsDir()).filter((x) => x.endsWith(".json"))) {
      const j = readJob(path.join(jobsDir(), f));
      if (j && j.state === "pending") next = Math.min(next, j.nextAt);
    }
  } catch {
    return;
  }
  if (next === Infinity) return;
  const delay = Math.min(Math.max(next - deps.now(), 1_000), 3_600_000);
  timer = setTimeout(() => { timer = null; void drainOutbox(); }, delay);
  timer.unref?.();
}

/** Called once at server start (instrumentation.ts): resumes jobs left by a previous process. */
export function startOutbox() {
  housekeeping();
  void drainOutbox();
}

/** Test hooks. */
export function __configureOutbox(d: Partial<Deps>) {
  deps = { ...deps, ...d };
}
export function __resetOutbox() {
  if (timer) clearTimeout(timer);
  timer = null;
  draining = null;
  lastHousekeeping = 0;
  fs.rmSync(root(), { recursive: true, force: true });
}
