import Link from "next/link";

export default function StudyPlannerPage() {
  return (
    <main className="mu-home-v2">
      <section className="mu-home-hero">
        <div className="mu-home-hero-copy">
          <span className="mu-home-kicker"><i /> MISSION UNIFORM · STUDY MANAGEMENT</span>
          <p className="mu-home-overline">PHASE 3 · NEXT DEVELOPMENT MODULE</p>
          <h1>Your Study Planner is next.</h1>
          <p className="mu-home-lead">The Study Planner will add daily and weekly timetables, subject-wise sessions, a pause/resume study timer, revision reminders and saved progress reports.</p>
          <div className="mu-home-hero-actions"><Link href="/dashboard" className="mu-home-btn-gold">Back to Dashboard <span>→</span></Link><Link href="/subject-mock-test" className="mu-home-btn-outline">Practice Mock Tests <span>↗</span></Link></div>
        </div>
      </section>
      <section className="mu-home-panel" style={{ marginTop: 24 }}>
        <div className="mu-home-panel-heading"><div><span className="mu-home-section-kicker">CURRENT STATUS</span><h2>Study data is not being tracked yet</h2></div></div>
        <p className="mu-home-muted">No study hours, study streaks or target-completion figures are shown until the study-session database and timer are implemented. Your existing mock-test history remains available.</p>
      </section>
    </main>
  );
}
