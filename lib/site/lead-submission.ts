import { eventIdFor, leadFingerprint, settleLead } from "@/lib/site/enquiry";

/**
 * Adds the id shared by the browser Pixel and the server event. The same answers keep the same id until the
 * server confirms them, so a retry neither stores a second lead nor counts a second conversion.
 */
export function withLeadEventId<T extends object>(draft: T) {
  const store = (() => { try { return window.sessionStorage; } catch { return null; } })();
  const eventId = eventIdFor(leadFingerprint(draft as never), store);
  return { eventId, body: { ...draft, eventId }, firstConfirmation: () => settleLead(eventId, store) };
}
