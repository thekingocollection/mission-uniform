import { NextRequest, NextResponse } from "next/server";
import { getServiceSupabase } from "@/lib/server-supabase";
import { isRegisteredStudentDevice } from "@/lib/verify-student-device";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function indiaDayStart(now: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(now);
  return new Date(parts + "T00:00:00+05:30").toISOString();
}

function indiaWeekStart(now: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(now);
  const [year, month, day] = parts.split("-").map(Number);
  const localDate = new Date(Date.UTC(year, month - 1, day));
  const mondayOffset = (localDate.getUTCDay() + 6) % 7;
  localDate.setUTCDate(localDate.getUTCDate() - mondayOffset);
  const monday = [
    localDate.getUTCFullYear(),
    String(localDate.getUTCMonth() + 1).padStart(2, "0"),
    String(localDate.getUTCDate()).padStart(2, "0"),
  ].join("-");
  return new Date(monday + "T00:00:00+05:30").toISOString();
}

export async function GET(req: NextRequest) {
  try {
    const token = req.headers.get("authorization")?.replace(/^Bearer\\s+/i, "");
    if (!token) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
    const db = getServiceSupabase();
    const { data: auth, error: authError } = await db.auth.getUser(token);
    if (authError || !auth.user) return NextResponse.json({ error: "Your session has expired." }, { status: 401 });
    if (!(await isRegisteredStudentDevice(req, auth.user.id))) {
      return NextResponse.json({ error: "This account is not active on this registered device." }, { status: 403 });
    }

    const now = new Date();
    const dayStart = indiaDayStart(now);
    const weekStart = indiaWeekStart(now);
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);

    const [profileResult, attemptsResult, testCountResult, jobsResult, studySessionsResult, studyTasksResult, runningResult, fitnessResult] = await Promise.all([
      db.from("profiles").select("full_name,preferred_language,role").eq("id", auth.user.id).maybeSingle(),
      db.from("test_attempts")
        .select("id,score,correct_count,wrong_count,total_questions,submitted_at")
        .eq("user_id", auth.user.id).eq("is_submitted", true)
        .gte("submitted_at", weekStart).order("submitted_at", { ascending: false }).limit(500),
      db.from("test_papers").select("id", { count: "exact", head: true }).eq("status", "published"),
      db.from("job_alerts").select("id,title,organization,last_date,official_url")
        .eq("is_published", true).eq("is_verified", true)
        .or("last_date.is.null,last_date.gte." + today)
        .order("last_date", { ascending: true, nullsFirst: false }).limit(4),
      db.from("study_sessions").select("started_at,last_resumed_at,accumulated_seconds,status")
        .eq("user_id", auth.user.id).gte("started_at", dayStart).order("started_at", { ascending: false }).limit(200),
      db.from("study_tasks").select("id,target_minutes,status").eq("user_id", auth.user.id).eq("task_date", today).limit(200),
      db.from("running_sessions").select("distance_meters,started_at").eq("user_id", auth.user.id).gte("started_at", weekStart).limit(300),
      db.from("fitness_logs").select("log_date,log_type,quantity").eq("user_id", auth.user.id).gte("log_date", weekStart).lte("log_date", today).limit(200),
    ]);
    if (profileResult.error) throw profileResult.error;
    if (attemptsResult.error) throw attemptsResult.error;
    if (testCountResult.error) throw testCountResult.error;
    if (jobsResult.error) throw jobsResult.error;
    if (studySessionsResult.error) throw studySessionsResult.error;
    if (studyTasksResult.error) throw studyTasksResult.error;
    if (runningResult.error) throw runningResult.error;
    if (fitnessResult.error) throw fitnessResult.error;

    const attempts = attemptsResult.data || [];
    const todaysAttempts = attempts.filter(item => item.submitted_at && item.submitted_at >= dayStart);
    const weekCorrect = attempts.reduce((sum, item) => sum + Number(item.correct_count || 0), 0);
    const weekQuestions = attempts.reduce((sum, item) => sum + Number(item.total_questions || 0), 0);
    const bestScore = attempts.reduce((best, item) => Math.max(best, Number(item.score || 0)), 0);
    const studySecondsToday = (studySessionsResult.data || []).reduce((sum, session) => {
      const running = session.status === "active"
        ? Math.max(0, Math.floor((now.getTime() - new Date(session.last_resumed_at).getTime()) / 1000))
        : 0;
      return sum + Number(session.accumulated_seconds || 0) + running;
    }, 0);
    const todayTasks = studyTasksResult.data || [];
    const plannedStudyMinutes = todayTasks.reduce((sum, task) => sum + Number(task.target_minutes || 0), 0);
    const completedStudyTasks = todayTasks.filter(task => task.status === "completed").length;
    const runningRows = runningResult.data || [];
    const fitnessRows = fitnessResult.data || [];
    const stepsToday = fitnessRows.find(row => row.log_type === "steps" && row.log_date === today)?.quantity || 0;
    const workoutsThisWeek = fitnessRows.filter(row => row.log_type === "workout").length;
    const runningMetersThisWeek = runningRows.reduce((sum, row) => sum + Number(row.distance_meters || 0), 0);

    return NextResponse.json({
      student: {
        name: profileResult.data?.full_name || auth.user.user_metadata?.full_name || "Student",
        language: profileResult.data?.preferred_language || "hi",
      },
      tests: {
        completedToday: todaysAttempts.length,
        freeSubmissionsRemainingToday: Math.max(0, 2 - todaysAttempts.length),
        completedThisWeek: attempts.length,
        publishedAvailable: testCountResult.count || 0,
        bestScore,
        weeklyAccuracy: weekQuestions ? Math.round((weekCorrect / weekQuestions) * 100) : null,
      },
      study: {
        tracked: true,
        secondsToday: studySecondsToday,
        minutesToday: Math.floor(studySecondsToday / 60),
        plannedMinutesToday: plannedStudyMinutes,
        completedTasksToday: completedStudyTasks,
        totalTasksToday: todayTasks.length,
      },
      fitness: { tracked: true, stepsToday, runningMetersThisWeek, runningSessionsThisWeek: runningRows.length, workoutsThisWeek },
      upcomingExam: null,
      verifiedJobs: jobsResult.data || [],
      generatedAt: now.toISOString(),
      timezone: "Asia/Kolkata",
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error: any) {
    console.error("STUDENT_DASHBOARD_ERROR", error);
    return NextResponse.json({ error: "Unable to load your dashboard right now." }, { status: 500 });
  }
}
