import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getServiceSupabase } from "@/lib/server-supabase";

export const runtime = "nodejs";
export async function POST(req: NextRequest) {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook is not configured." }, { status: 503 });
  const raw = await req.text();
  const signature = req.headers.get("x-razorpay-signature") || "";
  const eventId = req.headers.get("x-razorpay-event-id") || "";
  if (!signature || !eventId) return NextResponse.json({ error: "Missing webhook signature or event ID." }, { status: 400 });
  const expected = createHmac("sha256", secret).update(raw).digest("hex");
  const receivedBuffer = Buffer.from(signature, "hex");
  const expectedBuffer = Buffer.from(expected, "hex");
  if (receivedBuffer.length !== expectedBuffer.length || !timingSafeEqual(receivedBuffer, expectedBuffer)) return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
  const db = getServiceSupabase();
  let payload: any;
  try { payload = JSON.parse(raw); } catch { return NextResponse.json({ error: "Invalid webhook JSON." }, { status: 400 }); }
  const eventType = String(payload.event || "unknown");
  const payment = payload.payload?.payment?.entity || null;
  const refund = payload.payload?.refund?.entity || null;
  const orderId = payment?.order_id || null;
  const paymentId = payment?.id || refund?.payment_id || null;
  const { error: insertError } = await db.from("razorpay_webhook_events").insert({
    event_id: eventId, event_type: eventType, order_id: orderId, payment_id: paymentId, payload, status: "received",
  });
  if (insertError) {
    if (insertError.code === "23505") {
      const { data: existingEvent } = await db.from("razorpay_webhook_events").select("status").eq("event_id", eventId).maybeSingle();
      if (existingEvent?.status === "processed" || existingEvent?.status === "ignored") return NextResponse.json({ success: true, duplicate: true });
      const { error: retryError } = await db.from("razorpay_webhook_events").update({ status: "received", payload, error_message: null }).eq("event_id", eventId);
      if (retryError) return NextResponse.json({ error: "Could not resume webhook processing." }, { status: 500 });
    } else {
      console.error("RAZORPAY_WEBHOOK_EVENT_INSERT_ERROR", insertError);
      return NextResponse.json({ error: "Could not record webhook event." }, { status: 500 });
    }
  }
  try {
    if (eventType === "payment.captured") {
      if (!payment || payment.status !== "captured" || Number(payment.amount) !== 2900 || payment.currency !== "INR" || !orderId || !paymentId) {
        throw new Error("Captured payment did not match the Premium order amount/currency.");
      }
      const { error } = await db.rpc("activate_platform_subscription_from_payment", { p_order_id: orderId, p_payment_id: paymentId });
      if (error) throw error;
    } else if (eventType === "payment.failed") {
      if (orderId) {
        await db.from("platform_payments").update({ status: "failed", razorpay_payment_id: paymentId, failure_reason: payment?.error_description || payment?.error_reason || "Payment failed." }).eq("razorpay_order_id", orderId).eq("status", "created");
      }
    } else if (eventType === "refund.processed") {
      if (paymentId) {
        const { data: paid } = await db.from("platform_payments").select("id").eq("razorpay_payment_id", paymentId).maybeSingle();
        if (paid) {
          await db.from("platform_payments").update({ status: "refunded", refunded_at: new Date().toISOString() }).eq("id", paid.id);
          await db.from("platform_subscriptions").update({ status: "refunded", updated_at: new Date().toISOString() }).eq("payment_id", paid.id);
        }
      }
    } else {
      await db.from("razorpay_webhook_events").update({ status: "ignored", processed_at: new Date().toISOString() }).eq("event_id", eventId);
      return NextResponse.json({ success: true, ignored: true });
    }
    await db.from("razorpay_webhook_events").update({ status: "processed", processed_at: new Date().toISOString() }).eq("event_id", eventId);
    return NextResponse.json({ success: true });
  } catch (e: any) {
    console.error("RAZORPAY_WEBHOOK_PROCESS_ERROR", e);
    await db.from("razorpay_webhook_events").update({ status: "failed", error_message: e.message || "Processing failed." }).eq("event_id", eventId);
    return NextResponse.json({ error: "Webhook processing failed; Razorpay may retry." }, { status: 500 });
  }
}
