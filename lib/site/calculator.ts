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

export function formatMoney(n: number, currency: "INR" | "USD") {
  if (!Number.isFinite(n)) return "–";
  return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: n >= 100 ? 0 : 2,
    notation: n >= 10_000_000 ? "compact" : "standard",
  }).format(n);
}

export type Preset = { spend: number; cpl: number; closeRate: number; dealValue: number; spendMax: number; cplMax: number; dealMax: number };

export const PRESETS: Record<"INR" | "USD", Preset> = {
  INR: { spend: 150000, cpl: 450, closeRate: 4, dealValue: 90000, spendMax: 2000000, cplMax: 5000, dealMax: 2000000 },
  USD: { spend: 5000, cpl: 45, closeRate: 5, dealValue: 2500, spendMax: 100000, cplMax: 500, dealMax: 50000 },
};
