import { isIP } from "node:net";

// This API-only clone uses "Automatically create new contacts from unknown email addresses".
// Never pass a visitor cookie to the shared contact form or the staging portal.
export const agencyForm = { portalId: "246581458", formGuid: "46db4050-a9b8-409f-acf0-f12032d205df" };

export function agencyBrief(answers: Record<string, string | string[]>, requestId: string) {
  const value = (key: string) => {
    const raw = answers[key];
    return typeof raw === "string" ? raw.replace(/[\r\n\t<>]+/g, " ").trim().slice(0, 160) : "";
  };
  const offer = value("offer");
  const extra = offer === "white-label" ? "Client accounts in first handoff"
    : offer === "growth-audit" ? "Main client source" : "Deepest verified stage";
  return [
    "US agency / " + offer,
    "Agency or website: " + value("businessName"),
    "Role: " + value("role"),
    "Agency location: " + value("location"),
    "Service: " + value("businessType"),
    "Priority: " + value("need"),
    extra + ": " + value("context"),
    "Timing: " + value("timeline"),
    "Contact permission: reply to this request only",
    "Request ID: " + requestId,
  ].join("\n");
}

// The closest proxy appends the peer address. Ignore user-supplied earlier hops,
// malformed values, local addresses and private network addresses.
export function agencyVisitor(headers: Headers, hutk: string | undefined, consent: boolean) {
  if (!consent) return {};
  const ip = headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "";
  const family = isIP(ip);
  const usable = family === 4
    ? !/^(?:0|10|127|169\.254|172\.(?:1[6-9]|2\d|3[01])|192\.168|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])|22[4-9]|23\d|24\d|25\d)\./.test(ip)
    : family === 6 && /^[23]/.test(ip);
  return {
    ...(hutk && /^[a-f0-9]{32}$/i.test(hutk) ? { hutk } : {}),
    ...(usable ? { ipAddress: ip } : {}),
  };
}
