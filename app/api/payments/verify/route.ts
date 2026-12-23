import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { logPurchase } from "@/lib/site/purchase-log";
import { readAttribution, utmFromAttribution } from "@/lib/site/attribution";

export async function POST(request: NextRequest) {
  const body = await request.json() as {
    razorpay_order_id?: string;
    razorpay_payment_id?: string;
    razorpay_signature?: string;
    slug?: string;
    name?: string;
    phone?: string;
    email?: string;
    amount?: number;
  };

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, slug, name, phone, email, amount } = body;

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return NextResponse.json({ ok: false, message: "Missing payment details." }, { status: 400 });
  }

  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret) {
    return NextResponse.json({ ok: false, message: "Payment service not configured." }, { status: 500 });
  }

  const expectedSignature = crypto
    .createHmac("sha256", keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");

  if (expectedSignature !== razorpay_signature) {
    return NextResponse.json({ ok: false, message: "Payment verification failed." }, { status: 400 });
  }

  // Purchase log (after verification; never changes the payment response). The log is signed for this
  // deployment's receiver and delivered through the durable outbox: retried after failures and restarts,
  // and keyed by the payment id, so a repeated verification or a re-send stores one row only.
  // The consented source is added to the same row; it cannot affect the payment.
  const attribution = readAttribution(request.cookies);
  logPurchase(request, {
    pagePath: /^[a-z0-9-]{1,80}$/.test(slug ?? "") ? `/courses/${slug}` : "/courses",
    utm: utmFromAttribution(attribution) ?? {},
    answers: { attribution: JSON.stringify(attribution) },
    type: "purchase",
    slug,
    name,
    phone,
    email,
    amount,
    razorpay_payment_id,
    razorpay_order_id,
    timestamp: new Date().toISOString(),
  });

  return NextResponse.json({ ok: true, paymentId: razorpay_payment_id });
}
