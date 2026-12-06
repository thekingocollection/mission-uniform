"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase-browser";
import PremiumTrialBanner from "@/components/premium-trial-banner";

type DashboardData = {
  student: { name: string; email: string; emailVerified: boolean; preferredLanguage: string; studentCode: string | null };
  stats: { completedTests: number; testsToday: number; testsThisWeek: number; weeklyAccuracy: number | null; weeklyCorrect: number; weeklyWrong: number; weeklyQuestions: number; studySecondsToday: number; studySecondsWeek: number; studyTasksToday: number; completedStudyTasksToday: number; studyTargetMinutesToday: number; studyTargetCompletionPercent: number | null; studyStreakDays: number; fitnessStreakDays: number; stepsToday: number; workoutsThisWeek: number; runningMetersWeek: number; runningDurationWeek: number; runningSessionsThisWeek: number };
  latestJobs: Array<{ id: string; title: string; organization: string | null; department: string | null; location: string | null; state: string | null; last_date: string | null; official_url: string | null; notification_pdf_url: string | null; official_source_url: string | null; is_verified: boolean; last_verified_at: string | null }>;
  publishedJobCount: number;
};

const sections = [
  { href: "/dashboard", label: "Home", icon: "⌂", description: "Your daily mission" },
  { href: "/job-alerts", label: "Jobs", icon: "▣", description: "Free government vacancy updates" },
  { href: "/study", label: "Study", icon: "▤", description: "Timetable and study sessions" },
  { href: "/fitness", label: "Fitness", icon: "⌁", description: "Running, steps and workouts" },
  { href: "/subject-mock-test", label: "Mock Tests", icon: "✦", description: "Practice and test series" },
  { href: "/profile", label: "Profile", icon: "◎", description: "Your account and progress" },
];

function formatDate(value: string | null) {
  if (!value) return "Deadline not listed";
  const parsed = new Date(value + (value.length === 10 ? "T00:00:00" : ""));
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyMessage, setVerifyMessage] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const sb = supabaseBrowser();
      if (!sb) throw new Error("Student portal is temporarily unavailable.");
      const { data: { session } } = await sb.auth.getSession();
      if (!session) throw new Error("Please sign in again to view your dashboard.");
      const response = await fetch("/api/student/dashboard", {
        headers: { Authorization: "Bearer " + session.access_token },
        cache: "no-store",
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Unable to load your dashboard.");
      setData(result as DashboardData);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load your dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadDashboard(); }, [loadDashboard]);

  const sendVerification = async () => {
    setVerifyBusy(true);
    setVerifyMessage("");
    try {
      const sb = supabaseBrowser();
      if (!sb) throw new Error("Student portal is temporarily unavailable.");
      const { data: { session } } = await sb.auth.getSession();
      if (!session) throw new Error("Please sign in again to verify your email.");
      const response = await fetch("/api/email-verification/send", {
        method: "POST",
        headers: { Authorization: "Bearer " + session.access_token },
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Could not send the verification email.");
      setVerifyMessage("Verification link sent. Please check your inbox.");
    } catch (e) {
      setVerifyMessage(e instanceof Error ? e.message : "Could not send the verification email.");
    } finally {
      setVerifyBusy(false);
    }
  };

  const stats = data?.stats;
  return (
    <main className="mu-home-v2">
      <section className="mu-home-hero">
        <div className="mu-home-hero-copy">
          <span className="mu-home-kicker"><i /> MISSION UNIFORM · STUDENT COMMAND CENTRE</span>
          <p className="mu-home-overline">YOUR MISSION. YOUR FUTURE.</p>
          <h1>{loading ? "Welcome back, Cadet" : "Welcome back, " + (data?.student.name || "Cadet")}</h1>
          <p className="mu-home-lead">आपकी वर्दी, आपका सपना। Build your preparation one focused day at a time.</p>
          <div className="mu-home-hero-actions">
            <Link href="/subject-mock-test" className="mu-home-btn-gold">Start Mock Test <span>↗</span></Link>
            <Link href="/job-alerts" className="mu-home-btn-outline">Explore Government Jobs <span>→</span></Link>
          </div>
          {data?.student.studentCode && <span className="mu-home-student-code">STUDENT ID · {data.student.studentCode}</span>}
        </div>
        <div className="mu-home-crest" aria-hidden="true">
          <div><span>★</span><b>MU</b><small>MISSION UNIFORM</small></div>
          <p>DISCIPLINE · COURAGE · SERVICE</p>
        </div>
        <div className="mu-home-hero-foot"><span>01 / PREPARE</span><span>02 / PRACTICE</span><span>03 / SUCCEED</span></div>
      </section>

      <PremiumTrialBanner />

      {data && !data.student.emailVerified && (
        <section className="mu-home-alert" role="status">
          <div><b>Email verification pending</b><p>Verify {data.student.email || "your email address"} to keep your account details up to date. You can continue practising.</p>{verifyMessage && <small>{verifyMessage}</small>}</div>
          <button type="button" onClick={sendVerification} disabled={verifyBusy}>{verifyBusy ? "Sending…" : "Verify Email"}</button>
        </section>
      )}

      {error && <section className="mu-home-error" role="alert"><span>{error}</span><button type="button" onClick={() => void loadDashboard()}>Retry</button></section>}

      <section className="mu-home-section">
        <div className="mu-home-section-heading"><div><span className="mu-home-section-kicker">YOUR PREPARATION</span><h2>Today at a glance</h2><p>Numbers below come from your saved student records.</p></div><span className="mu-home-live-label"><i /> LIVE RECORDS</span></div>
        <div className="mu-home-stat-grid">
          <article className="mu-home-stat-card"><span className="mu-home-stat-icon">✦</span><small>Tests completed</small><b>{loading ? "—" : stats?.completedTests ?? 0}</b><em>All-time submitted attempts</em></article>
          <article className="mu-home-stat-card"><span className="mu-home-stat-icon">◷</span><small>Tests today</small><b>{loading ? "—" : stats?.testsToday ?? 0}</b><em>India time · Asia/Kolkata</em></article>
          <article className="mu-home-stat-card"><span className="mu-home-stat-icon">◴</span><small>Study time today</small><b>{loading ? "—" : (((stats?.studySecondsToday || 0) / 3600).toFixed(1) + "h")}</b><em>Saved study-session time</em></article>
          <article className="mu-home-stat-card"><span className="mu-home-stat-icon">▤</span><small>Study this week</small><b>{loading ? "—" : (((stats?.studySecondsWeek || 0) / 3600).toFixed(1) + "h")}</b><em>{stats?.studyTasksToday ? stats.completedStudyTasksToday + " of " + stats.studyTasksToday + " tasks · " + (stats.studyTargetCompletionPercent ?? 0) + "% target complete" : "No study tasks saved today"}</em></article>
          <article className="mu-home-stat-card"><span className="mu-home-stat-icon">⌁</span><small>Running this week</small><b>{loading ? "—" : (((stats?.runningMetersWeek || 0) / 1000).toFixed(2) + " km")}</b><em>{stats?.runningSessionsThisWeek || 0} saved running sessions</em></article>
          <article className="mu-home-stat-card"><span className="mu-home-stat-icon">⇧</span><small>Steps today</small><b>{loading ? "—" : (stats?.stepsToday || 0).toLocaleString("en-IN")}</b><em>Saved device or manual total</em></article>
          <article className="mu-home-stat-card"><span className="mu-home-stat-icon">✚</span><small>Workouts this week</small><b>{loading ? "—" : stats?.workoutsThisWeek ?? 0}</b><em>Saved exercise entries</em></article>
          <article className="mu-home-stat-card"><span className="mu-home-stat-icon">◉</span><small>Study streak</small><b>{loading ? "—" : (stats?.studyStreakDays ?? 0) + " days"}</b><em>Consecutive saved study days</em></article>
          <article className="mu-home-stat-card"><span className="mu-home-stat-icon">⌁</span><small>Fitness streak</small><b>{loading ? "—" : (stats?.fitnessStreakDays ?? 0) + " days"}</b><em>Consecutive activity days</em></article>
          <article className="mu-home-stat-card"><span className="mu-home-stat-icon">◎</span><small>Weekly test accuracy</small><b>{loading ? "—" : stats?.weeklyAccuracy == null ? "—" : stats.weeklyAccuracy + "%"}</b><em>{stats?.weeklyQuestions ? stats.weeklyCorrect + " correct · " + stats.weeklyWrong + " wrong" : "No submitted answers this week"}</em></article>
        </div>
      </section>

      <section className="mu-home-section">
        <div className="mu-home-section-heading"><div><span className="mu-home-section-kicker">SIX CORE SECTIONS</span><h2>Your Mission Uniform workspace</h2><p>Open a section to continue your preparation.</p></div></div>
        <div className="mu-home-section-grid">
          {sections.map(section => (
            <Link href={section.href} key={section.href} className={"mu-home-section-card" + (section.upcoming ? " is-roadmap" : "")} aria-label={section.label + (section.upcoming ? ", feature planned for next phase" : "")}>
              <span className="mu-home-section-icon">{section.icon}</span>
              <span className="mu-home-section-title">{section.label}</span>
              <span className="mu-home-section-description">{section.description}</span>
              <span className="mu-home-section-open">{section.upcoming ? "COMING IN NEXT PHASE" : "OPEN SECTION"} <b>↗</b></span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mu-home-two-column">
        <div className="mu-home-panel">
          <div className="mu-home-panel-heading"><div><span className="mu-home-section-kicker">RECRUITMENT DESK</span><h2>Latest government jobs</h2></div><Link href="/job-alerts">View all ↗</Link></div>
          <div className="mu-home-jobs-count"><b>{loading ? "—" : data?.publishedJobCount ?? 0}</b><span>Published job notices</span><small>Job updates are free for every student.</small></div>
          {loading ? <p className="mu-home-muted">Loading published vacancies…</p> : data?.latestJobs.length ? <div className="mu-home-job-list">
            {data.latestJobs.map(job => <article key={job.id}>
              <div><b>{job.title}</b><span>{job.organization || job.department || job.state || "Government recruitment"}</span><small>Last date: {formatDate(job.last_date)}</small></div>
              <span className={job.is_verified ? "mu-home-verified" : "mu-home-unverified"}>{job.is_verified ? "Verified" : "Check notice"}</span>
              {job.official_url && /^https?:\/\//i.test(job.official_url) && <a href={job.official_url} target="_blank" rel="noopener noreferrer" aria-label={"Open official link for " + job.title}>↗</a>}
            </article>)}
          </div> : <p className="mu-home-muted">No published job notices are available right now. Please check the Jobs section again later.</p>}
        </div>

        <div className="mu-home-panel mu-home-progress-panel">
          <div className="mu-home-panel-heading"><div><span className="mu-home-section-kicker">YOUR NEXT STEPS</span><h2>Build your daily routine</h2></div></div>
          <div className="mu-home-roadmap-item"><span>01</span><div><b>Study Planner</b><p>Study tables and private RLS policies are already present. The complete timetable and timer UI is the next build step.</p></div><em>PHASE 3</em></div>
          <div className="mu-home-roadmap-item"><span>02</span><div><b>Fitness Tracker</b><p>Running and fitness records are stored in dedicated private tables. We are validating the full tracking interface.</p></div><em>IN BUILD</em></div>
          <div className="mu-home-roadmap-item"><span>03</span><div><b>Mock Test Practice</b><p>Your existing test library and submitted attempts remain available.</p></div><Link href="/subject-mock-test">OPEN ↗</Link></div>
          <div className="mu-home-exam-note"><b>Exam countdown</b><span>No examination date is configured yet, so a countdown is not shown.</span></div>
        </div>
      </section>

      <section className="mu-home-motivation"><span>YOUR DAILY MISSION</span><h2>Practise every day. Get closer to your uniform.</h2><p>MISSION UNIFORM OP · आपकी वर्दी, आपका सपना।</p></section>
      <p className="mu-home-data-note">Dashboard data last refreshed: {data?.generatedAt ? new Date(data.generatedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }) : "—"} · All times follow India Standard Time.</p>
    </main>
  );
}
