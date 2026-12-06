import { NextRequest, NextResponse } from "next/server";
import { getServiceSupabase } from "@/lib/server-supabase";
import { getPremiumAccess } from "@/lib/premium-access";
import { isRegisteredStudentDevice } from "@/lib/verify-student-device";

export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  try {
    const token = req.headers.get("authorization")?.replace(/^Bearer\\s+/i, "");
    if (!token) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
    const db = getServiceSupabase();
    const { data, error } = await db.auth.getUser(token);
    if (error || !data.user) return NextResponse.json({ error: "Session expired." }, { status: 401 });
    if (!(await isRegisteredStudentDevice(req, data.user.id))) return NextResponse.json({ error: "This account is not active on this registered device." }, { status: 403 });
    const [access, trialResult, paymentResult] = await Promise.all([
      getPremiumAccess(db, data.user.id),
      db.from("student_premium_trials").select("started_at,expires_at").eq("user_id", data.user.id).maybeSingle(),
      db.from("platform_payments").select("id,razorpay_order_id,razorpay_payment_id,amount_paise,currency,status,paid_at,refunded_at,created_at,failure_reason").eq("user_id", data.user.id).order("created_at", { ascending: false }).limit(20),
    ]);
    if (trialResult.error) throw trialResult.error;
    if (paymentResult.error) throw paymentResult.error;
    return NextResponse.json({
      is_premium: access.isPremium,
      premium_source: access.source,
      premium_expires_at: access.expiresAt,
      trial_used: access.trialUsed,
      trial_available: !access.trialUsed,
      trial_started_at: trialResult.data?.started_at || null,
      trial_expires_at: trialResult.data?.expires_at || null,
      plan: { code: "premium_90d", price_paise: 2900, duration_days: 90 },
      payment_history: paymentResult.data || [],
      timezone: "Asia/Kolkata",
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (e: any) {
    console.error("PREMIUM_STATUS_ERROR", e);
    return NextResponse.json({ error: "Unable to load membership status." }, { status: 500 });
  }
}
