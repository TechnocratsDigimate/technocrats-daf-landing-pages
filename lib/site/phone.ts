/**
 * E.164 (+<country code><number>) when the country is certain; otherwise the number as typed.
 * Ten digits starting 6-9 are Indian only for our Indian forms or when the visitor chose India: a wrong
 * country code would be worse than none.
 */
export function toE164(raw: string, country = "India"): string {
  const typed = raw.trim();
  const digits = typed.replace(/\D/g, "");
  if (typed.startsWith("+") || digits.startsWith("00")) {
    const full = digits.replace(/^00/, "");
    return /^[1-9]\d{7,14}$/.test(full) ? `+${full}` : typed;
  }
  if (country === "India") {
    const local = digits.replace(/^(?:91|0)(?=[6-9]\d{9}$)/, "");
    if (/^[6-9]\d{9}$/.test(local)) return `+91${local}`;
  }
  return typed;
}
