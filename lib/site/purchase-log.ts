// Course purchase log: one signed receiver row per Razorpay payment, delivered durably.
// Called only after the payment signature is verified; it never affects the payment response.
import type { NextRequest } from "next/server";
import { destinations, resolveDeployment } from "./deploy-env";
import { OutboxUnavailable, drainOutbox, enqueueIntegrations } from "./lead-outbox";
import { receiverBody } from "./receiver-auth";
import { installReceiverDelivery } from "./receiver-delivery";
import { purchaseRequestId } from "./purchase-log-id";

installReceiverDelivery();


export function logPurchase(request: NextRequest, purchase: Record<string, unknown> & { razorpay_payment_id: string }) {
  try {
    // The deployment's own receiver: production logs to production, a preview to staging, never across.
    const resolved = resolveDeployment(request.headers);
    if (!resolved.ok) {
      console.error("[purchase-log] skipped: deployment could not be resolved safely.", { reason: resolved.reason });
      return;
    }
    const dest = destinations(resolved.env);
    if (!dest.webhookUrl) return;
    const requestId = purchaseRequestId(purchase.razorpay_payment_id);
    const payload = { ...purchase, requestId };
    try {
      // false: this payment id was already queued or logged; nothing more is sent.
      if (enqueueIntegrations(dest.env, requestId, [{ provider: "receiver", env: dest.env, target: {}, body: payload }])) {
        void drainOutbox(dest.env);
      }
    } catch (err) {
      if (!(err instanceof OutboxUnavailable)) throw err;
      // Degraded storage: one direct signed attempt; the receiver still stores one row per requestId.
      console.error("[purchase-log] RECONCILE: outbox unavailable; purchase log sent once directly.", { requestId, code: err.code });
      void fetch(dest.webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: receiverBody(payload, { env: dest.env, secret: dest.receiverSecret }),
        signal: AbortSignal.timeout(5000),
      }).catch(() => console.error("[purchase-log] RECONCILE: direct purchase log failed.", { requestId }));
    }
  } catch (err) {
    // Non-fatal — payment already verified.
    console.error("[purchase-log] failed.", { error: (err as Error).message });
  }
}
