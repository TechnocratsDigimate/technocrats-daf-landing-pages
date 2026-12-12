import { createHash, timingSafeEqual } from "crypto";
import type { DeployEnv } from "./deploy-env";

// QA classification for website enquiries. It never depends on marketing consent, UTM parameters or the
// email address, which anyone can set; a genuine enquiry is never suppressed by them.
//   staging     every submission is QA (the deployment itself is the proof).
//   production  QA only when the request presents the operator's QA key (header x-tdx-qa-key or cookie
//               tdx_qa_key) and its SHA-256 equals TDX_QA_KEY_SHA256. The key itself is never stored on the
//               server. Without a valid hash configured, production has no QA path at all (fail-safe: genuine).
export type QaClass = "staging" | "verified" | "";
export const QA_KEY_HEADER = "x-tdx-qa-key";
export const QA_KEY_COOKIE = "tdx_qa_key";

export function qaClassFor(env: DeployEnv, presentedKey: string | null | undefined, expectedSha256 = process.env.TDX_QA_KEY_SHA256): QaClass {
  if (env === "staging") return "staging";
  const expected = (expectedSha256 || "").trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(expected)) return "";
  const key = presentedKey || "";
  if (key.length < 32 || key.length > 256) return "";
  const presented = createHash("sha256").update(key, "utf8").digest();
  return timingSafeEqual(presented, Buffer.from(expected, "hex")) ? "verified" : "";
}
