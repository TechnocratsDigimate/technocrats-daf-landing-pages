// Workshop waitlist: rebuilt from an allowlist, so nothing the page did not ask for reaches the sheet or the CRM.
export const WAITLIST_FORM = "workshop_waitlist";
export const WAITLIST_CONSENT = "workshop_waitlist_consent_v1";
export const WAITLIST_ROLES = ["Agency Owner / Freelancer", "Marketing Manager / Head", "Digital Marketing Executive",
  "Real Estate Marketer", "Business Owner", "Other"];
export const WAITLIST_INDUSTRIES = ["Real Estate", "Study Abroad / Education", "Agency (Multiple Clients)",
  "Healthcare / Clinic", "E-commerce", "Other"];

type Input = { eventId?: unknown; consentStatus?: unknown; answers?: Record<string, unknown>; utm?: Record<string, string> };

export function waitlistRequest(body: Input) {
  const a = body.answers && typeof body.answers === "object" ? body.answers : {};
  const text = (k: string) => (typeof a[k] === "string" ? (a[k] as string).trim() : "");
  const name = text("name").replace(/\s+/g, " ");
  const email = text("email").toLowerCase();
  const raw = text("whatsapp");
  const digits = raw.replace(/\D/g, "");
  const phone = raw.startsWith("+") ? `+${digits}` : /^[6-9]\d{9}$/.test(digits) ? `+91${digits}`
    : /^91[6-9]\d{9}$/.test(digits) ? `+${digits}` : "";
  // A letter first: a name can never be read as a spreadsheet formula.
  if (!/^\p{L}[\p{L}\p{M} .'’-]{1,79}$/u.test(name)) return { error: "Enter your name." };
  if (!/^\+[1-9]\d{7,14}$/.test(phone)) return { error: "Enter your WhatsApp number with country code, e.g. +91 98765 43210." };
  if (email.length > 254 || !/^[a-z0-9_][a-z0-9._%+'-]*@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(email)) return { error: "Enter a valid email address." };
  if (!WAITLIST_ROLES.includes(text("role"))) return { error: "Select your role." };
  if (!WAITLIST_INDUSTRIES.includes(text("industry"))) return { error: "Select your industry." };
  if (body.consentStatus !== WAITLIST_CONSENT) return { error: "Please agree so we can contact you about the workshop." };
  if (typeof body.eventId !== "string" || !/^tdx-[A-Za-z0-9-]{8,64}$/.test(body.eventId)) return { error: "Please reload the page and try again." };
  return {
    body: {
      eventId: body.eventId, formType: WAITLIST_FORM, consentStatus: WAITLIST_CONSENT,
      niche: "AI Growth Operator Workshop Waitlist", page: "growth-ai-workshop", pagePath: "/growth-ai-workshop",
      ...(body.utm && typeof body.utm === "object" && !Array.isArray(body.utm) ? { utm: body.utm } : {}),
      answers: { name, email, whatsapp: phone, role: text("role"), businessType: text("industry"),
        source: "growth_ai_workshop_waitlist", marketingConsent: "not_given" },
    },
  };
}
