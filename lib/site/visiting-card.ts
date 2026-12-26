import { createHash } from "node:crypto";
import { interests } from "./contact-options";
import { validateEmail } from "./enquiry";

export const CARD_FORM = "tdx_visiting_card";
export const CARD_SOURCE = "Digital Visiting Card QR";
export const CARD_PATH = "/contact";
const attempts = new Map<string, { until: number; count: number }>();
export function cardLimited(headers: Headers, now = Date.now()) {
  // Bounded per-worker burst guard. Use the nearest proxy hop, never a client-supplied first hop.
  const ip = headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local";
  const entry = attempts.get(ip);
  if (entry && now < entry.until) return ++entry.count > 10;
  if (attempts.size >= 4096) attempts.delete(attempts.keys().next().value!);
  attempts.set(ip, { until: now + 60000, count: 1 });
  return false;
}

export function cardLead(raw: Record<string, unknown> | undefined, now = new Date()) {
  if (!raw || raw.consent !== true || raw.website) return null;
  const { name, mobile, company = "", email = "", interest = "" } = raw;
  if (typeof name !== "string" || typeof mobile !== "string" || typeof company !== "string" ||
      typeof email !== "string" || typeof interest !== "string") return null;
  const phone = mobile.replace(/[ ()-]/g, "");
  const address = email.trim().toLowerCase();
  if (!/\p{L}/u.test(name) || name.length > 80 || company.length > 100 ||
      [name, company, email].some(s => /[\p{Cc}<>]|^\s*[=+@-]|https?:\/\//iu.test(s)) ||
      mobile.length > 30 || !/^\+[1-9]\d{7,14}$/.test(phone) || /^(\d)\1+$/.test(phone.slice(1)) ||
      (phone.startsWith("+91") && !/^\+91[6-9]\d{9}$/.test(phone)) ||
      email.length > 254 || (address && validateEmail(address)) ||
      (interest && !interests.includes(interest))) return null;

  const answers = {
    name: name.trim(), whatsapp: phone, email: address, businessName: company.trim(),
    businessType: interest, leadSource: CARD_SOURCE, marketingConsent: "not_given",
  };
  // Identical submissions share the receiver's durable request ID for the UTC day.
  const id = createHash("sha256").update(JSON.stringify([now.toISOString().slice(0, 10), answers])).digest("hex");
  return {
    formType: CARD_FORM, eventId: "tdx-card-" + id.slice(0, 40), answers,
    consentStatus: "contact_consent_accepted", niche: CARD_SOURCE, page: CARD_PATH.slice(1),
  };
}
