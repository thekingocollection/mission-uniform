"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase-browser";

type DashboardData = {
  student: { name: string; language: string };
  tests: { completedToday: number; freeSubmissionsRemainingToday: number; completedThisWeek: number; publishedAvailable: number; bestScore: number; weeklyAccuracy: number | null };
  study: { tracked: boolean; secondsToday: number; minutesToday: number; plannedMinutesToday: number; completedTasksToday: number; totalTasksToday: number };
  fitness: { tracked: boolean; stepsToday: number; runningMetersThisWeek: number; runningSessionsThisWeek: number; workoutsThisWeek: number };
  upcomingExam: { name: string; date: string } | null;
  verifiedJobs: { id: string; title: string; organization: string | null; last_date: string | null; official_url: string | null }[];
  generatedAt: string;
};

const navigation = [
  { label: "Home", href: "/dashboard", icon: "⌂" },
  { label: "Jobs", href: "/job-alerts", icon: "▤" },
  { label: "Study", href: "/study", icon: "◷" },
  { label: "Fitness", href: "/fitness", icon: "⌁" },
  { label: "Mock Tests", href: "/subject-mock-test", icon: "✦" },
  { label: "Profile", href: "/profile", icon: "◎" },
];

function Metric({ label, value, detail }: { label: string; value: string | number; detail: string }) {
  return <article className="mu-v2-metric"><span>{label}</span><strong>{value}</strong><small>{detail}</small></article>;
}

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  async function loadDashboard() {
    setError("");
    const sb = supabaseBrowser();
    if (!sb) { setError("Student portal is unavailable. Please refresh the page."); setLoading(false); return; }
    const { data: sessionData } = await sb.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) { setError("Your session has expired. Please sign in again."); setLoading(false); return; }
    const response = await fetch("/api/student/dashboard", {
      headers: { Authorization: "Bearer " + token },
      cache: "no-store",
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Unable to load dashboard.");
    setData(result as DashboardData);
  }

  useEffect(() => {
    let active = true;
    (async () => {
      try { await loadDashboard(); }
      catch (e) { if (active) setError(e instanceof Error ? e.message : "Unable to load dashboard."); }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, []);

  async function refresh() {
    setRefreshing(true);
    try { await loadDashboard(); }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to refresh dashboard."); }
    finally { setRefreshing(false); }
  }

  return (
    <main className="mu-v2-dashboard">
      <aside className="mu-v2-sidebar" aria-label="Student navigation">
        <div className="mu-v2-brand"><span className="mu-v2-brand-mark">MU</span><span><b>MISSION UNIFORM</b><small>आपकी वर्दी, आपका सपना।</small></span></div>
        <p className="mu-v2-nav-caption">STUDENT MENU</p>
        <nav>{navigation.map(item => item.soon
          ? <span key={item.href} className="mu-v2-nav-item is-coming" aria-disabled="true" title="Coming in the next development phase"><i>{item.icon}</i>{item.label}<small>SOON</small></span>
          : <Link key={item.href} href={item.href} className={"mu-v2-nav-item" + (item.href === "/dashboard" ? " is-active" : "")}><i>{item.icon}</i>{item.label}</Link>)}</nav>
        <div className="mu-v2-sidebar-note"><b>YOUR MISSION</b><p>Discipline today. Pride in uniform tomorrow.</p></div>
      </aside>

      <div className="mu-v2-main">
        <header className="mu-v2-topbar">
          <div><span>STUDENT COMMAND CENTER</span><h1>My Dashboard</h1></div>
          <div className="mu-v2-top-actions"><span className="mu-v2-live"><i /> STUDENT PORTAL</span><button onClick={() => void refresh()} disabled={refreshing}>{refreshing ? "Refreshing…" : "↻ Refresh"}</button></div>
        </header>

        {error && <section className="mu-v2-error" role="alert"><span>{error}</span><button onClick={() => void refresh()}>Try again</button></section>}

        <section className="mu-v2-welcome">
          <div><span className="mu-v2-kicker">YOUR JOURNEY · YOUR DISCIPLINE · YOUR FUTURE</span><h2>{loading ? "Welcome back, Student" : "Welcome back, " + (data?.student.name || "Student")}!</h2><p>Every focused day brings you one step closer to your goal. Keep your preparation consistent.</p><div className="mu-v2-welcome-actions"><Link href="/subject-mock-test">Start practising <b>↗</b></Link><Link href="/job-alerts">Explore job updates <b>→</b></Link></div></div>
          <div className="mu-v2-crest" aria-hidden="true"><span>★</span><b>MU</b><small>DISCIPLINE · COURAGE · SERVICE</small></div>
        </section>

        <div className="mu-v2-section-heading"><div><span>YOUR PERFORMANCE</span><h2>Preparation overview</h2></div><small>Based on your saved test attempts · India time</small></div>
        <section className="mu-v2-metrics">
          <Metric label="Tests completed today" value={loading ? "—" : data?.tests.completedToday ?? 0} detail="Successfully submitted today" />
          <Metric label="Free tests remaining today" value={loading ? "—" : data?.tests.freeSubmissionsRemainingToday ?? 2} detail="Maximum 2 successful submissions per India day" />
          <Metric label="Available mock tests" value={loading ? "—" : data?.tests.publishedAvailable ?? 0} detail="Published test papers" />
          <Metric label="Weekly accuracy" value={loading ? "—" : data?.tests.weeklyAccuracy === null || data?.tests.weeklyAccuracy === undefined ? "—" : data.tests.weeklyAccuracy + "%"} detail="Correct answers ÷ total questions" />
        </section>

        <div className="mu-v2-section-heading"><div><span>YOUR DAILY ROUTINE</span><h2>Study & fitness</h2></div></div>
        <section className="mu-v2-feature-grid">
          <article className="mu-v2-feature-card"><div className="mu-v2-feature-icon">◷</div><span className="mu-v2-feature-status">LIVE</span><h3>Study Planner</h3><p>Today: {loading ? "—" : Math.floor((data?.study.secondsToday || 0) / 3600) + "h " + Math.floor(((data?.study.secondsToday || 0) % 3600) / 60) + "m"} focused · {loading ? "—" : (data?.study.completedTasksToday || 0) + "/" + (data?.study.totalTasksToday || 0) + " tasks complete"}.</p><small>{loading ? "Loading saved study records…" : (data?.study.plannedMinutesToday || 0) + " planned minutes today. Open Study Planner to manage your timetable and timer."}</small><Link href="/study">Open Study Planner ↗</Link></article>
          <article className="mu-v2-feature-card"><div className="mu-v2-feature-icon">⌁</div><span className="mu-v2-feature-status">LIVE</span><h3>Fitness Tracker</h3><p>{loading ? "Loading saved activity…" : (data?.fitness.stepsToday || 0).toLocaleString("en-IN") + " steps today · " + ((data?.fitness.runningMetersThisWeek || 0) / 1000).toFixed(2) + " km this week."}</p><small>{loading ? "Loading fitness records…" : (data?.fitness.workoutsThisWeek || 0) + " workout entries · " + (data?.fitness.runningSessionsThisWeek || 0) + " saved runs this week."}</small><Link href="/fitness">Open Fitness Tracker ↗</Link></article>
          <article className="mu-v2-feature-card"><div className="mu-v2-feature-icon">▣</div><span className="mu-v2-feature-status">LIVE</span><h3>Mock Test Practice</h3><p>Continue your exam preparation with published practice papers and subject tests.</p><Link href="/subject-mock-test">Open mock tests ↗</Link></article>
        </section>

        <div className="mu-v2-section-heading"><div><span>OFFICIAL OPPORTUNITIES</span><h2>Latest verified job updates</h2></div><Link href="/job-alerts">View all jobs →</Link></div>
        <section className="mu-v2-jobs">
          {loading ? <p className="mu-v2-empty">Loading verified vacancies…</p> : data?.verifiedJobs?.length ? data.verifiedJobs.map(job => <article key={job.id}><div><span className="mu-v2-verified">✓ VERIFIED</span><h3>{job.title}</h3><p>{job.organization || "Recruiting department not specified"}{job.last_date ? " · Last date: " + new Date(job.last_date + "T00:00:00").toLocaleDateString("en-IN") : ""}</p></div>{job.official_url ? <a href={job.official_url} target="_blank" rel="noopener noreferrer">Official notice ↗</a> : <Link href="/job-alerts">View details →</Link>}</article>) : <p className="mu-v2-empty">No currently published verified vacancies are available. Check the Job Portal for updates.</p>}
        </section>

        <section className="mu-v2-bottom-note"><span>MISSION UNIFORM</span><b>आपकी वर्दी, आपका सपना।</b><p>Prepare with purpose. Practise with discipline. Serve with pride.</p></section>
      </div>

      <nav className="mu-v2-mobile-nav" aria-label="Mobile student navigation">
        {navigation.map(item => item.soon ? <span key={item.href} className="is-coming" aria-disabled="true"><i>{item.icon}</i><span>{item.label}</span></span> : <Link key={item.href} href={item.href} className={item.href === "/dashboard" ? "active" : ""}><i>{item.icon}</i><span>{item.label}</span></Link>)}
      </nav>
    </main>
  );
}
