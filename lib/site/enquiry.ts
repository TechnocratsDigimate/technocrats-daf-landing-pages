// Pure, testable enquiry logic shared by the form component and tests.

export type Journey = "business" | "agency" | "ai" | "strategic";

export const JOURNEYS: Record<Journey, { niche: string; title: string; services: string[]; budgetLabel: string; budgets?: string[] }> = {
  business: {
    niche: "TDX Business Enquiry",
    title: "Grow my business",
    services: ["Performance marketing (Meta / Google)", "Lead generation and funnels", "Social media marketing", "Creative and AI video", "AI search visibility", "Not sure yet: recommend"],
    budgetLabel: "Monthly marketing budget",
  },
  agency: {
    niche: "TDX Agency Partner",
    title: "Partner as an agency",
    services: ["White-label performance marketing", "White-label AEO / GEO", "White-label automation", "White-label creative production", "Overflow delivery capacity"],
    budgetLabel: "Client projects per month",
    budgets: ["1–2", "3–5", "6–10", "10+", "Exploring"],
  },
  ai: {
    niche: "TDX AI Demo Request",
    title: "See AI in my business",
    services: ["AI agents (pilot)", "Business automation (pilot)", "AI search visibility", "Not sure yet: show me options"],
    budgetLabel: "Budget for a first project",
  },
  strategic: {
    niche: "TDX Strategic Partnership",
    title: "Strategic or technology partnership",
    services: ["Technology partnership", "Investment conversation", "Integration or reseller", "Media or speaking"],
    budgetLabel: "Stage",
    budgets: ["Exploring", "Defined opportunity", "Ready to meet"],
  },
};

export const COUNTRIES = [
  "India", "United States", "Canada", "United Kingdom", "Australia", "United Arab Emirates", "Saudi Arabia", "Qatar",
  "Singapore", "Ireland", "Germany", "France", "Netherlands", "New Zealand", "Other",
];

export function budgetsFor(journey: Journey, country: string): string[] {
  const fixed = JOURNEYS[journey].budgets;
  if (fixed) return fixed;
  if (country === "India") return ["Under ₹50,000", "₹50,000 – ₹2,00,000", "₹2,00,000 – ₹10,00,000", "Above ₹10,00,000", "Not decided"];
  return ["Under US$1,000", "US$1,000 – 5,000", "US$5,000 – 20,000", "Above US$20,000", "Not decided"];
}

const FREE_OR_FAKE = new Set(["test.com", "example.com", "mailinator.com", "10minutemail.com", "tempmail.com", "guerrillamail.com"]);

export function validateEmail(raw: string): string | null {
  const v = raw.trim().toLowerCase();
  if (!v) return "Enter your email.";
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v)) return "Enter a valid email address.";
  if (FREE_OR_FAKE.has(v.split("@")[1])) return "Use a real email address.";
  return null;
}

/** Optional international phone. Accepts +<country code> and 7–15 digits (E.164 length), spaces/dashes allowed. */
export function normalisePhone(raw: string): string {
  const t = raw.trim();
  if (!t) return "";
  const plus = t.startsWith("+");
  const digits = t.replace(/\D/g, "");
  return plus ? `+${digits}` : digits;
}

export function validatePhone(raw: string, country: string): string | null {
  const n = normalisePhone(raw);
  if (!n) return null; // optional
  const digits = n.replace(/\D/g, "");
  if (n.startsWith("+")) return digits.length >= 8 && digits.length <= 15 ? null : "Enter the number with country code, e.g. +1 415 555 0134.";
  if (country === "India" && /^[6-9]\d{9}$/.test(digits)) return null;
  return "Start with + and your country code, e.g. +44 20 7946 0958.";
}

export type EnquiryInput = {
  journey: Journey;
  name: string;
  email: string;
  company: string;
  service: string;
  country: string;
  budget?: string;
  timeline?: string;
  phone?: string;
  message?: string;
  source: string;
  pagePath: string;
};

export function validateStepOne(v: Pick<EnquiryInput, "name" | "email" | "company" | "service" | "country"> & { consent: boolean }) {
  const e: Record<string, string> = {};
  if (v.name.trim().length < 2) e.name = "Enter your name.";
  const em = validateEmail(v.email);
  if (em) e.email = em;
  if (v.company.trim().length < 2) e.company = "Enter your company or website.";
  if (!v.service) e.service = "Choose what you need.";
  if (!v.country) e.country = "Choose your country.";
  if (!v.consent) e.consent = "Please agree so we can reply.";
  return e;
}

/** Builds the body for the existing /api/leads pipeline (legacy handler shape: niche + page + answers). */
/** One id per enquiry, shared by the browser Pixel and the server CAPI event so Meta can deduplicate them. */
export function newLeadEventId() {
  const c = typeof globalThis.crypto !== "undefined" ? globalThis.crypto : undefined;
  if (c && typeof c.randomUUID === "function") return `tdx-${c.randomUUID()}`;
  return `tdx-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export function buildLeadBody(v: EnquiryInput, utm: Record<string, string>, eventId?: string) {
  const j = JOURNEYS[v.journey];
  const website = /\.[a-z]{2,}/i.test(v.company) && !/\s/.test(v.company.trim()) ? v.company.trim() : "";
  return {
    niche: j.niche,
    page: v.source,
    pagePath: v.pagePath,
    formType: `tdx_${v.journey}_enquiry`,
    consentStatus: "contact_consent_accepted",
    ...(eventId ? { eventId } : {}),
    answers: {
      name: v.name.trim(),
      email: v.email.trim().toLowerCase(),
      businessName: v.company.trim(),
      website,
      whatsapp: normalisePhone(v.phone || ""),
      location: v.country,
      businessType: v.service,
      helpNeeded: v.service,
      monthlyBudget: v.budget || "",
      timeline: v.timeline || "",
      biggestProblem: (v.message || "").trim().slice(0, 1200),
      journey: v.journey,
      source: v.source,
    },
    utm,
  };
}
