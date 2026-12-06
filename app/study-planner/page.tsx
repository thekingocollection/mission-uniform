import Link from "next/link";

export default function StudyPlannerPage() {
  return (
    <main className="mu-home-v2">
      <section className="mu-home-hero">
        <div className="mu-home-hero-copy">
          <span className="mu-home-kicker"><i /> MISSION UNIFORM · STUDY MANAGEMENT</span>
          <p className="mu-home-overline">PHASE 3 · NEXT DEVELOPMENT MODULE</p>
          <h1>Your Study Planner is in the next build step.</h1>
          <p className="mu-home-lead">The existing Supabase database already has private study_tasks, study_sessions and study_notes tables. The next step is to connect them to a complete timetable, subject-wise session timer, revision reminders and saved progress reports.</p>
          <div className="mu-home-hero-actions"><Link href="/dashboard" className="mu-home-btn-gold">Back to Dashboard <span>→</span></Link><Link href="/subject-mock-test" className="mu-home-btn-outline">Practice Mock Tests <span>↗</span></Link></div>
        </div>
      </section>
      <section className="mu-home-panel" style={{ marginTop: 24 }}>
        <div className="mu-home-panel-heading"><div><span className="mu-home-section-kicker">CURRENT STATUS</span><h2>Study records are ready; the planner interface is not complete</h2></div></div>
        <p className="mu-home-muted">The study tables and owner-only Row Level Security policies exist, but currently contain no saved records. This page will become the full study workspace in Phase 3; no study hours or streaks are fabricated.</p>
      </section>
    </main>
  );
}
