import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getServiceSupabase } from "@/lib/server-supabase";
import { isRegisteredStudentDevice } from "@/lib/verify-student-device";

export const runtime = "nodejs";
export async function POST(req: NextRequest) {
  try {
    const token = req.headers.get("authorization")?.replace(/^Bearer\\s+/i, "");
    if (!token) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
    const db = getServiceSupabase();
    const { data, error } = await db.auth.getUser(token);
    if (error || !data.user) return NextResponse.json({ error: "Session expired." }, { status: 401 });
    if (!(await isRegisteredStudentDevice(req, data.user.id))) return NextResponse.json({ error: "This account is not active on this registered device." }, { status: 403 });
    const body = await req.json();
    const orderId = String(body?.razorpay_order_id || "");
    const paymentId = String(body?.razorpay_payment_id || "");
    const signature = String(body?.razorpay_signature || "");
    if (!orderId || !paymentId || !signature) return NextResponse.json({ error: "Payment verification details are incomplete." }, { status: 400 });
    const keyId = process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !secret) return NextResponse.json({ error: "Payment verification is not configured." }, { status: 503 });
    const expected = createHmac("sha256", secret).update(orderId + "|" + paymentId).digest("hex");
    const received = Buffer.from(signature, "hex");
    const expectedBuffer = Buffer.from(expected, "hex");
    if (received.length !== expectedBuffer.length || !timingSafeEqual(received, expectedBuffer)) return NextResponse.json({ error: "Payment signature verification failed." }, { status: 400 });
    const { data: order, error: orderError } = await db.from("platform_payments").select("id,user_id,amount_paise,currency,status").eq("razorpay_order_id", orderId).eq("user_id", data.user.id).maybeSingle();
    if (orderError || !order || order.amount_paise !== 2900 || order.currency !== "INR") return NextResponse.json({ error: "Premium payment order not found." }, { status: 404 });
    const authHeader = "Basic " + Buffer.from(keyId + ":" + secret).toString("base64");
    const paymentResponse = await fetch("https://api.razorpay.com/v1/payments/" + encodeURIComponent(paymentId), { headers: { Authorization: authHeader }, cache: "no-store" });
    let payment = await paymentResponse.json();
    if (paymentResponse.ok && payment.order_id === orderId && Number(payment.amount) === 2900 && payment.currency === "INR" && payment.status === "authorized") {
      const captureResponse = await fetch("https://api.razorpay.com/v1/payments/" + encodeURIComponent(paymentId) + "/capture", {
        method: "POST", headers: { Authorization: authHeader, "Content-Type": "application/json" },
        body: JSON.stringify({ amount: 2900, currency: "INR" }), cache: "no-store",
      });
      payment = await captureResponse.json();
    }
    if (!paymentResponse.ok || payment.order_id !== orderId || Number(payment.amount) !== 2900 || payment.currency !== "INR" || payment.status !== "captured") {
      return NextResponse.json({ error: "Payment is not captured yet. If money was deducted, please wait and contact support." }, { status: 402 });
    }
    const { error: signatureError } = await db.from("platform_payments").update({ payment_signature: signature }).eq("id", order.id);
    if (signatureError) throw signatureError;
    const { data: activation, error: activationError } = await db.rpc("activate_platform_subscription_from_payment", { p_order_id: orderId, p_payment_id: paymentId });
    if (activationError) throw activationError;
    return NextResponse.json({ success: true, subscription: activation.subscription, already_activated: activation.already_activated || false }, { headers: { "Cache-Control": "no-store" } });
  } catch (e: any) {
    console.error("PREMIUM_PAYMENT_VERIFY_ERROR", e);
    return NextResponse.json({ error: e.message || "Payment verification failed." }, { status: 500 });
  }
}
