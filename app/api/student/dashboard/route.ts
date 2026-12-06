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

function indiaDateOffset(value: string, offset: number) {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + offset));
  return [date.getUTCFullYear(), String(date.getUTCMonth() + 1).padStart(2, "0"), String(date.getUTCDate()).padStart(2, "0")].join("-");
}

function currentStreak(days: Set<string>, today: string) {
  let offset = days.has(today) ? 0 : -1;
  if (!days.has(indiaDateOffset(today, offset))) return 0;
  let count = 0;
  while (days.has(indiaDateOffset(today, offset))) { count++; offset--; }
  return count;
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
    const ninetyDaysStart = new Date(new Date(dayStart).getTime() - 90 * 24 * 60 * 60 * 1000).toISOString();
    const ninetyDaysDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(new Date(dayStart).getTime() - 90 * 24 * 60 * 60 * 1000));
    const weekStartDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(new Date(weekStart).getTime() + 330 * 60 * 1000));

    const [profileResult, attemptsResult, testCountResult, jobsResult, studySessionsResult, studyTasksResult, runningResult, fitnessResult, allAttemptsCountResult, jobsCountResult] = await Promise.all([
      db.from("profiles").select("full_name,preferred_language,role,student_code").eq("id", auth.user.id).maybeSingle(),
      db.from("test_attempts")
        .select("id,score,correct_count,wrong_count,total_questions,submitted_at")
        .eq("user_id", auth.user.id).eq("is_submitted", true)
        .gte("submitted_at", weekStart).lt("submitted_at", new Date(new Date(dayStart).getTime() + 24 * 60 * 60 * 1000).toISOString()).order("submitted_at", { ascending: false }).limit(500),
      db.from("test_papers").select("id", { count: "exact", head: true }).eq("status", "published"),
      db.from("job_alerts").select("id,title,organization,department,location,state,qualification,last_date,official_url,notification_pdf_url,official_source_url,is_verified,last_verified_at")
        .eq("is_published", true).eq("is_verified", true)
        .or("last_date.is.null,last_date.gte." + today)
        .order("last_date", { ascending: true, nullsFirst: false }).limit(5),
      db.from("study_sessions").select("started_at,last_resumed_at,accumulated_seconds,status")
        .eq("user_id", auth.user.id).gte("started_at", ninetyDaysStart).lt("started_at", new Date(new Date(dayStart).getTime() + 24 * 60 * 60 * 1000).toISOString()).order("started_at", { ascending: false }).limit(1000),
      db.from("study_tasks").select("id,target_minutes,status").eq("user_id", auth.user.id).eq("task_date", today).limit(200),
      db.from("running_sessions").select("distance_meters,duration_seconds,started_at").eq("user_id", auth.user.id).gte("started_at", ninetyDaysStart).limit(1000),
      db.from("fitness_logs").select("log_date,log_type,quantity").eq("user_id", auth.user.id).gte("log_date", ninetyDaysDate).lte("log_date", today).limit(1000),
      db.from("test_attempts").select("id", { count: "exact", head: true }).eq("user_id", auth.user.id).eq("is_submitted", true),
      db.from("job_alerts").select("id", { count: "exact", head: true }).eq("is_published", true).eq("is_verified", true).or("last_date.is.null,last_date.gte." + today),
    ]);
    if (profileResult.error) throw profileResult.error;
    if (attemptsResult.error) throw attemptsResult.error;
    if (testCountResult.error) throw testCountResult.error;
    if (jobsResult.error) throw jobsResult.error;
    if (studySessionsResult.error) throw studySessionsResult.error;
    if (studyTasksResult.error) throw studyTasksResult.error;
    if (runningResult.error) throw runningResult.error;
    if (fitnessResult.error) throw fitnessResult.error;
    if (allAttemptsCountResult.error) throw allAttemptsCountResult.error;
    if (jobsCountResult.error) throw jobsCountResult.error;

    const attempts = attemptsResult.data || [];
    const todaysAttempts = attempts.filter(item => item.submitted_at && item.submitted_at >= dayStart);
    const weekCorrect = attempts.reduce((sum, item) => sum + Number(item.correct_count || 0), 0);
    const weekQuestions = attempts.reduce((sum, item) => sum + Number(item.total_questions || 0), 0);
    const bestScore = attempts.reduce((best, item) => Math.max(best, Number(item.score || 0)), 0);
    const studySeconds = (studySessionsResult.data || []).map(session => {
      const running = session.status === "active"
        ? Math.max(0, Math.floor((now.getTime() - new Date(session.last_resumed_at).getTime()) / 1000))
        : 0;
      return { startedAt: new Date(session.started_at).getTime(), seconds: Number(session.accumulated_seconds || 0) + running };
    });
    const studySecondsToday = studySeconds.filter(session => session.startedAt >= new Date(dayStart).getTime()).reduce((sum, session) => sum + session.seconds, 0);
    const studySecondsWeek = studySeconds.filter(session => session.startedAt >= new Date(weekStart).getTime()).reduce((sum, session) => sum + session.seconds, 0);
    const studyDays = new Set<string>();
    for (const session of studySeconds) {
      if (session.seconds > 0) studyDays.add(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(session.startedAt)));
    }
    const studyStreakDays = currentStreak(studyDays, today);
    const todayTasks = studyTasksResult.data || [];
    const plannedStudyMinutes = todayTasks.reduce((sum, task) => sum + Number(task.target_minutes || 0), 0);
    const completedStudyTasks = todayTasks.filter(task => task.status === "completed").length;
    const runningRows = runningResult.data || [];
    const fitnessRows = fitnessResult.data || [];
    const stepsToday = fitnessRows.find(row => row.log_type === "steps" && row.log_date === today)?.quantity || 0;
    const fitnessRowsThisWeek = fitnessRows.filter(row => row.log_date >= weekStartDate);
    const workoutsThisWeek = fitnessRowsThisWeek.filter(row => row.log_type === "workout").length;
    const runningRowsThisWeek = runningRows.filter(row => new Date(row.started_at).getTime() >= new Date(weekStart).getTime());
    const runningMetersThisWeek = runningRowsThisWeek.reduce((sum, row) => sum + Number(row.distance_meters || 0), 0);
    const fitnessDays = new Set<string>();
    for (const run of runningRows) if (Number(run.distance_meters || 0) > 0) fitnessDays.add(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(run.started_at)));
    for (const log of fitnessRows) if (Number(log.quantity || 0) > 0) fitnessDays.add(log.log_date);
    const fitnessStreakDays = currentStreak(fitnessDays, today);
    const weeklyWrong = attempts.reduce((sum, item) => sum + Number(item.wrong_count || 0), 0);
    const completedTests = allAttemptsCountResult.count || 0;
    const latestJobs = jobsResult.data || [];
    const publishedJobCount = jobsCountResult.count || 0;

    return NextResponse.json({
      student: {
        name: profileResult.data?.full_name || auth.user.user_metadata?.full_name || "Student",
        language: profileResult.data?.preferred_language || "hi",
        email: auth.user.email || "",
        emailVerified: Boolean(auth.user.email_confirmed_at),
        studentCode: profileResult.data?.student_code || null,
      },
      stats: {
        completedTests,
        testsToday: todaysAttempts.length,
        testsThisWeek: attempts.length,
        weeklyAccuracy: weekQuestions ? Math.round((weekCorrect / weekQuestions) * 100) : null,
        weeklyCorrect: weekCorrect,
        weeklyWrong,
        weeklyQuestions: weekQuestions,
        studySecondsToday,
        studySecondsWeek,
        studyTasksToday: todayTasks.length,
        completedStudyTasksToday: completedStudyTasks,
        studyTargetMinutesToday: plannedStudyMinutes,
        completedStudyMinutesToday: todayTasks.filter(task => task.status === "completed").reduce((sum, task) => sum + Number(task.target_minutes || 0), 0),
        studyTargetCompletionPercent: plannedStudyMinutes ? Math.round(todayTasks.filter(task => task.status === "completed").reduce((sum, task) => sum + Number(task.target_minutes || 0), 0) / plannedStudyMinutes * 100) : null,
        studyStreakDays,
        stepsToday: Number(stepsToday || 0),
        workoutsThisWeek,
        runningMetersWeek: runningMetersThisWeek,
        runningDurationWeek: runningRowsThisWeek.reduce((sum, row) => sum + Number(row.duration_seconds || 0), 0),
        runningSessionsThisWeek: runningRowsThisWeek.length,
        fitnessStreakDays,
      },
      latestJobs,
      publishedJobCount,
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
      verifiedJobs: latestJobs,
      generatedAt: now.toISOString(),
      timezone: "Asia/Kolkata",
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error: any) {
    console.error("STUDENT_DASHBOARD_ERROR", error);
    return NextResponse.json({ error: "Unable to load your dashboard right now." }, { status: 500 });
  }
}
