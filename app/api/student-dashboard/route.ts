import { NextRequest, NextResponse } from "next/server";
import { getServiceSupabase } from "@/lib/server-supabase";
import { isRegisteredStudentDevice } from "@/lib/verify-student-device";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function indiaDayStartUtc(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => parts.find(part => part.type === type)?.value || "";
  return new Date(Date.UTC(Number(get("year")), Number(get("month")) - 1, Number(get("day"))) - 330 * 60 * 1000);
}

export async function GET(req: NextRequest) {
  try {
    const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
    if (!token) return NextResponse.json({ error: "Please sign in to view your dashboard." }, { status: 401 });

    const db = getServiceSupabase();
    const { data: auth, error: authError } = await db.auth.getUser(token);
    if (authError || !auth.user) return NextResponse.json({ error: "Your session has expired. Please sign in again." }, { status: 401 });
    if (!(await isRegisteredStudentDevice(req, auth.user.id))) {
      return NextResponse.json({ error: "This account is not active on this registered device." }, { status: 403 });
    }

    const now = new Date();
    const todayStart = indiaDayStartUtc(now);
    const tomorrowStart = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);
    const dayOfWeek = (new Date(todayStart.getTime() + 330 * 60 * 1000).getUTCDay() + 6) % 7;
    const weekStart = new Date(todayStart.getTime() - dayOfWeek * 24 * 60 * 60 * 1000);
    const indiaDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);
    const weekStartDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(weekStart.getTime() + 330 * 60 * 1000));

    const [
      profileResult,
      allAttemptsResult,
      weeklyAttemptsResult,
      jobsResult,
      jobsCountResult,
      studyTasksResult,
      studySessionsResult,
      fitnessLogsResult,
      runningSessionsResult,
    ] = await Promise.all([
      db.from("profiles").select("full_name,preferred_language,student_code").eq("id", auth.user.id).maybeSingle(),
      db.from("test_attempts").select("id", { count: "exact", head: true }).eq("user_id", auth.user.id).eq("is_submitted", true),
      db.from("test_attempts")
        .select("id,score,correct_count,wrong_count,skipped_count,total_questions,submitted_at,test_id")
        .eq("user_id", auth.user.id).eq("is_submitted", true)
        .gte("submitted_at", weekStart.toISOString()).lt("submitted_at", tomorrowStart.toISOString())
        .order("submitted_at", { ascending: false }).limit(500),
      db.from("job_alerts")
        .select("id,title,organization,department,location,state,qualification,last_date,official_url,notification_pdf_url,official_source_url,is_verified,last_verified_at")
        .or("published.eq.true,is_published.eq.true")
        .order("created_at", { ascending: false }).limit(5),
      db.from("job_alerts").select("id", { count: "exact", head: true }).or("published.eq.true,is_published.eq.true"),
      db.from("study_tasks").select("id,status,task_date,target_minutes").eq("user_id", auth.user.id).eq("task_date", indiaDate),
      db.from("study_sessions").select("id,started_at,accumulated_seconds,status").eq("user_id", auth.user.id).gte("started_at", weekStart.toISOString()).lt("started_at", tomorrowStart.toISOString()).limit(500),
      db.from("fitness_logs").select("id,log_date,log_type,quantity,unit,duration_seconds").eq("user_id", auth.user.id).gte("log_date", weekStartDate).lte("log_date", indiaDate).limit(500),
      db.from("running_sessions").select("id,started_at,distance_meters,duration_seconds").eq("user_id", auth.user.id).gte("started_at", weekStart.toISOString()).lt("started_at", tomorrowStart.toISOString()).limit(500),
    ]);

    if (profileResult.error) throw profileResult.error;
    if (allAttemptsResult.error) throw allAttemptsResult.error;
    if (weeklyAttemptsResult.error) throw weeklyAttemptsResult.error;
    if (jobsResult.error) throw jobsResult.error;
    if (jobsCountResult.error) throw jobsCountResult.error;
    if (studyTasksResult.error) throw studyTasksResult.error;
    if (studySessionsResult.error) throw studySessionsResult.error;
    if (fitnessLogsResult.error) throw fitnessLogsResult.error;
    if (runningSessionsResult.error) throw runningSessionsResult.error;

    const attempts = weeklyAttemptsResult.data || [];
    const studyTasks = studyTasksResult.data || [];
    const studySessions = studySessionsResult.data || [];
    const fitnessLogs = fitnessLogsResult.data || [];
    const runningSessions = runningSessionsResult.data || [];
    const todayAttempts = attempts.filter(item => {
      const submitted = item.submitted_at ? new Date(item.submitted_at).getTime() : 0;
      return submitted >= todayStart.getTime() && submitted < tomorrowStart.getTime();
    });
    const correct = attempts.reduce((sum, item) => sum + Number(item.correct_count || 0), 0);
    const wrong = attempts.reduce((sum, item) => sum + Number(item.wrong_count || 0), 0);
    const total = attempts.reduce((sum, item) => sum + Number(item.total_questions || 0), 0);
    const studyToday = studySessions.filter(item => {
      const started = item.started_at ? new Date(item.started_at).getTime() : 0;
      return started >= todayStart.getTime() && started < tomorrowStart.getTime();
    });
    const studySecondsToday = studyToday.reduce((sum, item) => sum + Number(item.accumulated_seconds || 0), 0);
    const studySecondsWeek = studySessions.reduce((sum, item) => sum + Number(item.accumulated_seconds || 0), 0);
    const stepsToday = fitnessLogs.filter(item => item.log_type === "steps" && item.log_date === indiaDate).reduce((sum, item) => sum + Number(item.quantity || 0), 0);
    const workoutsThisWeek = fitnessLogs.filter(item => item.log_type === "workout").length;
    const runningMetersWeek = runningSessions.reduce((sum, item) => sum + Number(item.distance_meters || 0), 0);
    const runningDurationWeek = runningSessions.reduce((sum, item) => sum + Number(item.duration_seconds || 0), 0);
    const completedTasksToday = studyTasks.filter(item => item.status === "completed").length;
    const targetMinutesToday = studyTasks.reduce((sum, item) => sum + Number(item.target_minutes || 0), 0);

    return NextResponse.json({
      student: {
        name: profileResult.data?.full_name || auth.user.user_metadata?.full_name || "Student",
        email: auth.user.email || "",
        emailVerified: Boolean(auth.user.email_confirmed_at),
        preferredLanguage: profileResult.data?.preferred_language || "hi",
        studentCode: profileResult.data?.student_code || null,
      },
      stats: {
        completedTests: allAttemptsResult.count || 0,
        testsToday: todayAttempts.length,
        testsThisWeek: attempts.length,
        weeklyAccuracy: total ? Math.round(correct / total * 100) : null,
        weeklyCorrect: correct,
        weeklyWrong: wrong,
        weeklyQuestions: total,
        studySecondsToday,
        studySecondsWeek,
        studyTasksToday: studyTasks.length,
        completedStudyTasksToday: completedTasksToday,
        studyTargetMinutesToday: targetMinutesToday,
        stepsToday,
        workoutsThisWeek,
        runningMetersWeek,
        runningDurationWeek,
        runningSessionsThisWeek: runningSessions.length,
      },
      latestJobs: jobsResult.data || [],
      publishedJobCount: jobsCountResult.count || 0,
      generatedAt: now.toISOString(),
      timezone: "Asia/Kolkata",
      trackingAvailability: {
        study: "database_available",
        fitness: "database_available",
      },
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error: any) {
    console.error("STUDENT_DASHBOARD_ERROR", error);
    return NextResponse.json({ error: error?.message || "Unable to load your dashboard." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
