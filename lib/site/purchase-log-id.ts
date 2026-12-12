/** Receiver request id (and outbox id) for a course purchase: stable per Razorpay payment id. */
export function purchaseRequestId(paymentId: string): string {
  return ("purchase-" + paymentId.replace(/[^A-Za-z0-9-]/g, "-")).slice(0, 64);
}
