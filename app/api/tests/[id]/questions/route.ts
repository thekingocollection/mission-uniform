import { isRegisteredStudentDevice } from "@/lib/verify-student-device";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getServiceSupabase } from "@/lib/server-supabase";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authorization = req.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return NextResponse.json({ error: "Please login to access this test." }, { status: 401 });
  }
  const token = authorization.slice(7);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !anon) return NextResponse.json({ error: "Supabase public configuration is missing." }, { status: 500 });
  const authClient = createClient(url, anon, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: userData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !userData.user) return NextResponse.json({ error: "Please login to access this test." }, { status: 401 });
  if (!(await isRegisteredStudentDevice(req, userData.user.id))) return NextResponse.json({ error: "This account is not active on this registered device." }, { status: 403 });

  const { id } = await params;
  const db = getServiceSupabase();
  const { data: test, error } = await db.from("test_papers")
    .select("id,title,description,test_type,question_mode,subject_id,duration_minutes,total_questions,marks_per_question,negative_marking,status,is_previous_year,exam_year,exam_name,session_label,source_label")
    .eq("id", id).eq("status", "published").maybeSingle();
  if (error || !test) return NextResponse.json({ error: "Test not found or not published." }, { status: 404 });
  // Enforce the same subject entitlement on the questions endpoint as on test start.
  const trialEndsAt = new Date(new Date(userData.user.created_at).getTime() + 24 * 60 * 60 * 1000);
  const trialActive = Number.isFinite(trialEndsAt.getTime()) && trialEndsAt.getTime() > Date.now();
  const [{ data: subjectConfig }, { data: purchase }] = await Promise.all([
    db.from("subject_access_settings").select("price_paise").eq("subject_id", test.subject_id).maybeSingle(),
    db.from("student_subject_access").select("expires_at").eq("user_id", userData.user.id).eq("subject_id", test.subject_id).maybeSingle()
  ]);
  const paidAccessActive = Boolean(purchase && (!purchase.expires_at || new Date(purchase.expires_at).getTime() > Date.now()));
  const freeForever = Number(subjectConfig?.price_paise) === 0;
  if (!trialActive && !paidAccessActive && !freeForever) {
    return NextResponse.json({ error: "Your 24-hour free access has ended. Unlock this subject with Premium to continue.", premium_required: true, trial_expires_at: trialEndsAt.toISOString() }, { status: 402 });
  }
  const { data: subject } = await db.from("subjects").select("name_en,name_hi").eq("id", test.subject_id).maybeSingle();
  const testWithSubject = { ...test, negative_marking: 0.25, subject_name_en: subject?.name_en || "", subject_name_or: subject?.name_hi || "" };
  if (test.question_mode === "subject_random") {
    const [{ data: global }, { data: setting }] = await Promise.all([
      db.from("subject_access_global").select("all_subjects_enabled").eq("singleton", true).maybeSingle(),
      db.from("subject_access_settings").select("is_enabled").eq("subject_id", test.subject_id).maybeSingle()
    ]);
    if (global?.all_subjects_enabled === false || setting?.is_enabled === false)
      return NextResponse.json({ error: "This subject is currently unavailable. Please contact Admin." }, { status: 403 });
  }
  if (test.question_mode === "pool" || test.question_mode === "subject_random") return NextResponse.json({ test: testWithSubject, questions: [] }, { headers: { "Cache-Control": "no-store" } });
  const { data: links, error: linkError } = await db.from("test_paper_questions")
    .select("sort_order,questions(id,question_hi,question_or,question_en,options,chapter,difficulty)")
    .eq("test_id", id).order("sort_order");
  if (linkError) return NextResponse.json({ error: linkError.message }, { status: 500 });
  const questions = (links ?? []).map((x: any) => x.questions).filter(Boolean);
  return NextResponse.json({ test: testWithSubject, questions });
}
