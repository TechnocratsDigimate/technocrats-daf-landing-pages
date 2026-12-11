// Per-process idempotency ledger for TDX enquiries, keyed by the client's eventId.
// - Concurrent requests with the same id share one webhook delivery (coalesced).
// - A retry after an acknowledged delivery is answered from the ledger without re-sending.
// - "integrated" records that HubSpot/CAPI were dispatched for the id, so a retry that the
//   receiver reports as a duplicate (stored, but our acknowledgement was lost) dispatches them once.
// Durable de-duplication across restarts is the receiver's job (receiver-v4: Request ID column).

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

export function markIntegrated(id: string): boolean {
  const now = Date.now();
  prune(integrated, now);
  if (integrated.has(id)) return false;
  integrated.set(id, now);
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

/** Test hook. */
export function __resetLeadLedger() {
  done.clear();
  integrated.clear();
  inflight.clear();
}
