import "server-only";
import { createHash } from "node:crypto";

export const emailEnabled = () => process.env.CALCULATOR_EMAIL_ENABLED === "true";

function wati() {
  const endpoint = process.env.WATI_API_ENDPOINT?.trim().replace(/\/$/, "");
  const token = process.env.WATI_API_TOKEN?.trim().replace(/^Bearer\s+/i, "");
  const template = process.env.WATI_CALCULATOR_TEMPLATE?.trim();
  if (!endpoint || !/^https:\/\/[a-z0-9-]+\.wati\.io\/\d+$/.test(endpoint)
      || !template || !/^[a-z0-9_]+$/.test(template) || !token) return null;
  return { endpoint, token, template };
}

export const whatsappEnabled = () => Boolean(wati());

// Extra per-process throttling across distinct requests. Retries of the same
// request are already deduplicated by the Sheets receiver and lead ledger.
const recent = new Map<string, number>();
export async function sendCalculatorLink(phone: string) {
  const config = wati();
  if (!config || !/^\+[1-9]\d{7,14}$/.test(phone)) return false;
  const key = createHash("sha256").update(phone).digest("hex");
  const now = Date.now();
  for (const [k, expiry] of recent) if (expiry < now) recent.delete(k);
  if (recent.has(key) || recent.size >= 2000) return false;
  recent.set(key, now + 86400000);
  // A static approved template contains the calculator link. No visitor text
  // can be sent as a message. Do not auto-retry an ambiguous response.
  try {
    const url = new URL(config.endpoint + "/api/v1/sendTemplateMessage");
    url.searchParams.set("whatsappNumber", phone.slice(1));
    const res = await fetch(url, {
      method: "POST", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(5000),
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + config.token },
      body: JSON.stringify({ template_name: config.template, broadcast_name: "calculator_link", parameters: [] }),
    });
    return res.ok && (await res.json())?.result === true;
  } catch {
    return false;
  }
}
