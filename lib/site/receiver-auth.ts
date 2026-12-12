import { createHmac, randomUUID } from "crypto";
import type { DeployEnv } from "./deploy-env";

// Server-to-server authentication for website → Apps Script receiver (v4) requests.
//
// Apps Script web apps cannot read request headers, so the proof travels in the JSON body:
//   { ...payload, tdxAuth: { v: 1, ts, nonce, payload: "<exact JSON string>", sig } }
//   sig = hex HMAC-SHA256(secret, "tdx-receiver-v1\n" + env + "\n" + ts + "\n" + nonce + "\n" + payload)
// The receiver verifies sig with its own secret and its own RECEIVER_ENV, checks the timestamp window and
// the nonce, then processes ONLY the signed payload string. The top-level copy of the payload is ignored by
// v4 and exists so a receiver that predates v4 (production Version 2) keeps storing the lead during cutover.
//
// The secret is server-only (LEAD_WEBHOOK_SECRET / LEAD_WEBHOOK_SECRET_STAGING), never NEXT_PUBLIC_, never logged.
// A fresh ts and nonce are used for every send, so a legitimate retry is a new signed request; the receiver's
// request-id de-duplication keeps it idempotent. A captured request cannot be replayed: same nonce → refused,
// older than the window → refused.
export const RECEIVER_AUTH_VERSION = 1;
export const RECEIVER_AUTH_WINDOW_SECONDS = 300;
export const MIN_SECRET_LENGTH = 32;

export function receiverAuthMessage(env: DeployEnv, ts: number, nonce: string, payload: string) {
  return `tdx-receiver-v1\n${env}\n${ts}\n${nonce}\n${payload}`;
}

export function receiverSignature(secret: string, env: DeployEnv, ts: number, nonce: string, payload: string) {
  return createHmac("sha256", secret).update(receiverAuthMessage(env, ts, nonce, payload), "utf8").digest("hex");
}

export function usableSecret(value: string | undefined): string | undefined {
  const v = (value || "").trim();
  return v.length >= MIN_SECRET_LENGTH && v.length <= 512 ? v : undefined;
}

/**
 * The JSON body to POST to the receiver. Without a secret it is the unchanged legacy body (unsigned), which a
 * v4 receiver accepts only in "compat" mode and then never treats as QA.
 */
export function receiverBody(
  payload: Record<string, unknown>,
  opts: { env: DeployEnv; secret?: string; now?: number; nonce?: string }
): string {
  const { tdxAuth: _ignored, ...clean } = payload; // a caller-supplied tdxAuth is never forwarded
  void _ignored;
  const secret = usableSecret(opts.secret);
  if (!secret) return JSON.stringify(clean);
  const signed = JSON.stringify(clean);
  const ts = Math.floor((opts.now ?? Date.now()) / 1000);
  const nonce = opts.nonce ?? randomUUID();
  const sig = receiverSignature(secret, opts.env, ts, nonce, signed);
  return JSON.stringify({ ...clean, tdxAuth: { v: RECEIVER_AUTH_VERSION, ts, nonce, payload: signed, sig } });
}
