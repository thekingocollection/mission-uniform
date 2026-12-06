import { NextRequest, NextResponse } from "next/server";
import { getServiceSupabase } from "@/lib/server-supabase";
import { isRegisteredStudentDevice } from "@/lib/verify-student-device";
import { getPremiumAccess } from "@/lib/premium-access";

export const runtime = "nodejs";
export async function POST(req: NextRequest) {
  try {
    const token = req.headers.get("authorization")?.replace(/^Bearer\\s+/i, "");
    if (!token) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
    const db = getServiceSupabase();
    const { data, error } = await db.auth.getUser(token);
    if (error || !data.user) return NextResponse.json({ error: "Session expired." }, { status: 401 });
    if (!(await isRegisteredStudentDevice(req, data.user.id))) return NextResponse.json({ error: "This account is not active on this registered device." }, { status: 403 });
    const currentAccess = await getPremiumAccess(db, data.user.id);
    if (currentAccess.source === "subscription") return NextResponse.json({ error: "Your paid Premium membership is already active. The trial can be used only once and should be activated when you are on the Free plan." }, { status: 409 });
    const { data: trial, error: trialError } = await db.rpc("activate_student_premium_trial", { p_user_id: data.user.id });
    if (trialError) throw trialError;
    const access = await getPremiumAccess(db, data.user.id);
    return NextResponse.json({ ...trial, is_premium: access.isPremium, premium_expires_at: access.expiresAt }, { headers: { "Cache-Control": "no-store" } });
  } catch (e: any) {
    console.error("PREMIUM_TRIAL_ACTIVATE_ERROR", e);
    return NextResponse.json({ error: e.message || "Unable to activate the free trial." }, { status: 500 });
  }
}
