export type PremiumAccess = {
  isPremium: boolean;
  source: "trial" | "subscription" | null;
  expiresAt: string | null;
  trialUsed: boolean;
  trialExpiresAt: string | null;
};

export async function getPremiumAccess(db: any, userId: string): Promise<PremiumAccess> {
  const now = new Date().toISOString();
  const [subscriptionResult, trialResult] = await Promise.all([
    db.from("platform_subscriptions")
      .select("id,expires_at,status")
      .eq("user_id", userId)
      .eq("status", "active")
      .gt("expires_at", now)
      .order("expires_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    db.from("student_premium_trials")
      .select("started_at,expires_at")
      .eq("user_id", userId)
      .maybeSingle(),
  ]);
  if (subscriptionResult.error) throw subscriptionResult.error;
  if (trialResult.error) throw trialResult.error;
  const subscription = subscriptionResult.data;
  const trial = trialResult.data;
  const trialActive = Boolean(trial && new Date(trial.expires_at).getTime() > Date.now());
  if (subscription) {
    return { isPremium: true, source: "subscription", expiresAt: subscription.expires_at, trialUsed: Boolean(trial), trialExpiresAt: trial?.expires_at || null };
  }
  if (trialActive) {
    return { isPremium: true, source: "trial", expiresAt: trial!.expires_at, trialUsed: true, trialExpiresAt: trial!.expires_at };
  }
  return { isPremium: false, source: null, expiresAt: null, trialUsed: Boolean(trial), trialExpiresAt: trial?.expires_at || null };
}
