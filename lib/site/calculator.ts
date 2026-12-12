export type CalcInput = { spend: number; cpl: number; closeRate: number; dealValue: number };
export type CalcOutput = { leads: number; customers: number; revenue: number; roas: number; cac: number };

/** Plain funnel arithmetic on the visitor's own inputs. closeRate is a percentage (0–100). */
export function calculate({ spend, cpl, closeRate, dealValue }: CalcInput): CalcOutput {
  const safe = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);
  const s = safe(spend), c = safe(cpl), r = Math.min(safe(closeRate), 100) / 100, d = safe(dealValue);
  const leads = c ? s / c : 0;
  const customers = leads * r;
  const revenue = customers * d;
  return { leads, customers, revenue, roas: s ? revenue / s : 0, cac: customers ? s / customers : 0 };
}

/** Currencies offered in the calculator. No exchange rates: each currency has its own round starting values. */
export const CURRENCIES = ["USD", "INR", "GBP", "EUR", "AED", "AUD", "CAD", "SGD"] as const;
export type Currency = (typeof CURRENCIES)[number];

const LOCALE: Record<Currency, string> = {
  USD: "en-US", INR: "en-IN", GBP: "en-GB", EUR: "en-IE", AED: "en-AE", AUD: "en-AU", CAD: "en-CA", SGD: "en-SG",
};

export function formatMoney(n: number, currency: Currency) {
  if (!Number.isFinite(n)) return "–";
  return new Intl.NumberFormat(LOCALE[currency], {
    style: "currency",
    currency,
    maximumFractionDigits: n >= 100 ? 0 : 2,
    notation: n >= 10_000_000 ? "compact" : "standard",
  }).format(n);
}

export type Preset = { spend: number; cpl: number; closeRate: number; dealValue: number; spendMax: number; cplMax: number; dealMax: number };

// Round starting values for the visitor to replace. They are not benchmarks, quotes or conversions.
const ROUND: Preset = { spend: 5000, cpl: 45, closeRate: 5, dealValue: 2500, spendMax: 100000, cplMax: 500, dealMax: 50000 };
export const PRESETS: Record<Currency, Preset> = {
  USD: ROUND,
  INR: { spend: 150000, cpl: 450, closeRate: 4, dealValue: 90000, spendMax: 2000000, cplMax: 5000, dealMax: 2000000 },
  GBP: ROUND,
  EUR: ROUND,
  AED: { spend: 20000, cpl: 150, closeRate: 5, dealValue: 10000, spendMax: 400000, cplMax: 2000, dealMax: 200000 },
  AUD: ROUND,
  CAD: ROUND,
  SGD: ROUND,
};
