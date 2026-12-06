import { NextRequest, NextResponse } from "next/server";
import { getServiceSupabase } from "@/lib/server-supabase";
import { getPremiumAccess } from "@/lib/premium-access";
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
    const access = await getPremiumAccess(db, data.user.id);
    if (access.source === "subscription") return NextResponse.json({ error: "You already have an active Premium subscription.", premium_expires_at: access.expiresAt }, { status: 409 });
    const keyId = process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) return NextResponse.json({ error: "Online payment is not configured. Please contact Admin." }, { status: 503 });
    const receipt = ("mu_premium_" + data.user.id.replace(/-/g, "").slice(0, 10) + "_" + Date.now()).slice(0, 40);
    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: { Authorization: "Basic " + Buffer.from(keyId + ":" + keySecret).toString("base64"), "Content-Type": "application/json" },
      body: JSON.stringify({ amount: 2900, currency: "INR", receipt, notes: { user_id: data.user.id, plan_code: "premium_90d", purpose: "MISSION_UNIFORM_PREMIUM" } }),
      cache: "no-store",
    });
    const order = await response.json();
    if (!response.ok || !order.id) {
      console.error("PREMIUM_RAZORPAY_ORDER_ERROR", order);
      return NextResponse.json({ error: "Could not create payment order. Please try again." }, { status: 502 });
    }
    const { error: insertError } = await db.from("platform_payments").insert({
      user_id: data.user.id, razorpay_order_id: order.id, amount_paise: 2900, currency: "INR", status: "created",
    });
    if (insertError) throw insertError;
    return NextResponse.json({ key_id: keyId, order_id: order.id, amount: 2900, currency: "INR", name: "MISSION UNIFORM OP", description: "Premium membership · 90 days" }, { headers: { "Cache-Control": "no-store" } });
  } catch (e: any) {
    console.error("PREMIUM_ORDER_ERROR", e);
    return NextResponse.json({ error: "Unable to create Premium payment order." }, { status: 500 });
  }
}
