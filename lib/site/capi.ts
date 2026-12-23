import { createHash } from "node:crypto";

const EVENT_ID = /^tdx-[A-Za-z0-9-]{8,64}$/;

function sha256(value: string) {
  return createHash("sha256").update(value.trim().toLowerCase()).digest("hex");
}

/** Digits with country code, as Meta matches them. The Indian forms collect ten digits without the 91. */
export function metaPhone(raw: string) {
  const digits = raw.replace(/\D/g, "").replace(/^00/, "");
  return /^[6-9]\d{9}$/.test(digits) && !raw.trim().startsWith("+") ? `91${digits}` : digits;
}

type LeadEventInput = {
  /** The visitor accepted optional tracking (td_tracking_consent=accepted), whatever the funnel. */
  consent: boolean;
  /** The id the browser Pixel sends for the same lead. */
  eventId: string;
  email?: string;
  phone?: string;
  pagePath?: string;
  niche?: string;
  funnelType?: string;
  userAgent?: string | null;
  fbp?: string;
  fbc?: string;
};

/**
 * The server copy of a Lead event, or null when it must not be sent: without consent nothing goes to Meta,
 * and without an id shared with the browser Pixel Meta would count the same lead twice.
 */
export function capiLeadBody(v: LeadEventInput): Record<string, unknown> | null {
  if (!v.consent || !EVENT_ID.test(v.eventId)) return null;
  const userData: Record<string, string> = {};
  if (v.email) userData.em = sha256(v.email);
  if (v.phone) userData.ph = sha256(metaPhone(v.phone));
  if (v.userAgent) userData.client_user_agent = v.userAgent.slice(0, 512);
  if (v.fbp && /^fb\.\d\.\d{8,16}\.\d{4,24}(\.[\w-]{1,40})?$/.test(v.fbp)) userData.fbp = v.fbp;
  if (v.fbc && /^fb\.\d\.\d{8,16}\.[\w.-]{4,400}$/.test(v.fbc)) userData.fbc = v.fbc;
  const path = /^\/[A-Za-z0-9/_.-]{0,160}$/.test(v.pagePath || "") ? v.pagePath : "/";
  return {
    data: [{
      event_name: "Lead",
      event_id: v.eventId,
      event_time: Math.floor(Date.now() / 1000),
      action_source: "website",
      event_source_url: `https://technocratsdigimate.com${path}`,
      user_data: userData,
      custom_data: { niche: v.niche, funnel_type: v.funnelType },
    }],
  };
}
