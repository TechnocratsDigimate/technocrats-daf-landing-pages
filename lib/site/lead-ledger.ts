// Per-process request coalescing for TDX enquiries, keyed by the client's eventId.
// - Concurrent requests with the same id share one webhook delivery.
// - A retry after an acknowledged delivery is answered from memory without re-sending.
// Durable guarantees live elsewhere: the receiver stores one row per requestId (receiver-v4, Request ID
// column), and HubSpot/CAPI dispatch is claimed once per id and retried by lib/site/lead-outbox.ts.

export type LedgerResult = { status: number; body: Record<string, unknown> };

const TTL_MS = 24 * 60 * 60 * 1000;
const MAX = 2000;

const done = new Map<string, number>();
const inflight = new Map<string, Promise<LedgerResult>>();

function prune(now: number) {
  for (const [k, at] of done) {
    if (now - at > TTL_MS || done.size > MAX) done.delete(k);
    else break; // insertion order = age order
  }
}

export async function deliverOnce(id: string, deliver: () => Promise<LedgerResult>): Promise<LedgerResult> {
  prune(Date.now());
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

/** Test hook: drop in-process state, as a server restart would. */
export function __simulateRestart() {
  done.clear();
  inflight.clear();
}
