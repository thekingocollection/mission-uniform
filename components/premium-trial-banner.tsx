"use client";

import Link from "next/link";

export default function PremiumTrialBanner({ compact = false }: { compact?: boolean }) {
  return (
    <section className={compact ? "mu-trial-banner mu-trial-banner--compact" : "mu-trial-banner"} aria-label="Premium membership">
      <div className="mu-trial-copy">
        <span className="mu-trial-kicker"><i /> STUDENT MEMBERSHIP</span>
        <h2>ACTIVATE YOUR ONE-TIME 3-HOUR FREE TRIAL</h2>
        <p>Your trial starts only when you explicitly activate it. It cannot be restarted. Premium is also available for ₹29 for 90 days.</p>
        <div className="mu-trial-perks"><span>✦ Full question bank</span><span>✦ Advanced test series</span><span>✦ No auto-renewal</span></div>
      </div>
      <div className="mu-trial-actions"><Link href="/premium">View Premium Plans →</Link><small>Government job updates remain free for every student.</small></div>
    </section>
  );
}
