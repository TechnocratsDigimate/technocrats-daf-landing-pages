// Server side of public/assets/td-attribution.js: re-validates the visitor-supplied cookie and shapes it for the
// lead sheet and HubSpot. Used only when optional tracking was accepted.
export const ATTRIBUTION_COOKIE = "td_attribution";
export const CONSENT_COOKIE = "td_tracking_consent";

const TRAFFIC_TYPES = new Set(["organic", "paid", "referral", "direct", "unknown"]);
const CHANNELS = new Set(["organic_search", "organic_social", "organic_video", "community", "newsletter", "messaging",
  "email", "paid", "partner_referral", "ai_referral", "referral", "direct", "unknown"]);

export type Touch = {
  trafficType: string; channel: string; source: string; medium: string; campaign: string; content: string;
  term: string; landingPage: string; referringDomain: string; recordedAt: string;
};
export type Attribution =
  | { status: "recorded"; firstTouch: Touch; lastTouch: Touch }
  | { status: "no_consent" | "not_recorded" };

type CookieReader = { get(name: string): { value: string } | undefined };

function label(v: unknown) {
  // Same rule as the browser script: no email address, phone number or spreadsheet formula can pass.
  if (typeof v !== "string" || !/^[A-Za-z0-9([][A-Za-z0-9 _.|:~()[\]&,/+-]{0,79}$/.test(v)) return "";
  const phone = (v.match(/\d(?:[ .()-]?\d)+/g) ?? []).some((run) => /^\d{10,13}$/.test(run.replace(/\D/g, "")));
  return phone ? "" : v;
}

function touch(raw: unknown): Touch | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (!TRAFFIC_TYPES.has(String(r.t)) || !CHANNELS.has(String(r.c))) return null;
  const match = (v: unknown, re: RegExp) => (typeof v === "string" && re.test(v) ? v : "");
  return {
    trafficType: String(r.t), channel: String(r.c),
    source: label(r.s), medium: label(r.m), campaign: label(r.n), content: label(r.o), term: label(r.k),
    landingPage: match(r.l, /^\/[A-Za-z0-9/_.-]{0,119}$/),
    referringDomain: match(r.r, /^[a-z0-9][a-z0-9.-]{0,79}$/),
    recordedAt: match(r.a, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}Z$/),
  };
}

export function readAttribution(cookies: CookieReader): Attribution {
  if (cookies.get(CONSENT_COOKIE)?.value !== "accepted") return { status: "no_consent" };
  const raw = cookies.get(ATTRIBUTION_COOKIE)?.value;
  if (!raw || raw.length > 4000) return { status: "not_recorded" };
  let data: { f?: unknown; l?: unknown } | null = null;
  for (const candidate of [raw, safeDecode(raw)]) {
    try { data = JSON.parse(candidate); break; } catch { /* try the decoded form */ }
  }
  const firstTouch = touch(data?.f), lastTouch = touch(data?.l);
  return firstTouch && lastTouch ? { status: "recorded", firstTouch, lastTouch } : { status: "not_recorded" };
}

function safeDecode(v: string) {
  try { return decodeURIComponent(v); } catch { return ""; }
}

/** UTM columns of the lead sheet = last touch. Undefined when nothing was recorded: keep what the form sent. */
export function utmFromAttribution(a: Attribution): Record<string, string> | undefined {
  if (a.status !== "recorded" || a.lastTouch.trafficType === "unknown" && !a.lastTouch.source) return undefined;
  const t = a.lastTouch;
  if (t.trafficType === "direct") return { utm_source: "(direct)", utm_medium: "(none)" };
  return { utm_source: t.source, utm_medium: t.medium, utm_campaign: t.campaign, utm_content: t.content, utm_term: t.term };
}

/** Our own contact properties. HubSpot's system-managed source properties are never written. */
export function hubspotAttributionFields(a: Attribution) {
  if (a.status !== "recorded") return [];
  const fields = (which: "first" | "last", t: Touch) => {
    const details = [["medium", t.medium], ["content", t.content], ["term", t.term], ["landing page", t.landingPage],
      ["referring domain", t.referringDomain], ["recorded", t.recordedAt]]
      .filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join("; ");
    return [
      { name: `td_${which}_touch_type`, value: t.trafficType === t.channel ? t.trafficType : `${t.trafficType} / ${t.channel}` },
      { name: `td_${which}_touch_source`, value: t.source },
      { name: `td_${which}_touch_campaign`, value: t.campaign },
      { name: `td_${which}_touch_details`, value: details },
    ];
  };
  return [...fields("first", a.firstTouch), ...fields("last", a.lastTouch)].filter((f) => f.value);
}

/** Page context for the HubSpot submission. The visitor cookie (hutk) is deliberately not sent: HubSpot
 *  de-duplicates by it, so a second email from the same browser could overwrite an existing contact. */
export function hubspotContext(pagePath: string, a: Attribution) {
  const path = /^\/(?!\/)[A-Za-z0-9/_.-]{0,199}$/.test(pagePath) ? pagePath : "/";
  const url = new URL(path, "https://technocratsdigimate.com");
  if (a.status === "recorded" && a.lastTouch.trafficType !== "direct") {
    for (const [k, v] of Object.entries(utmFromAttribution(a) ?? {})) if (v) url.searchParams.set(k, v);
  }
  return { pageUri: url.toString() };
}

/** One line for sheets with a single source column (SCALE Leads). */
export function attributionSummary(a: Attribution) {
  if (a.status !== "recorded") return `source ${a.status === "no_consent" ? "not recorded (no consent)" : "not recorded"}`;
  const brief = (t: Touch) => [t.trafficType, t.source, t.campaign].filter(Boolean).join(" / ");
  return `last: ${brief(a.lastTouch)} | first: ${brief(a.firstTouch)}`.slice(0, 400);
}
