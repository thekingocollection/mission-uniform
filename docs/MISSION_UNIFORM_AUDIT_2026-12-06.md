# MISSION UNIFORM OP — Repository & Supabase Audit
Audit date: 2026-12-06
Scope: Read-only inspection of GitHub `main` and the connected Supabase project. No production database changes or deployments were made.

## Repository baseline
- Repository: `thekingocollection/mission-uniform` (public)
- Default branch: `main`
- Audited HEAD: `9035d199f2d152ee7dc8218d304905a3cf6003fb`
- Framework: Next.js 15 App Router, React 19, TypeScript
- Supabase libraries: `@supabase/ssr`, `@supabase/supabase-js`
- Repository inventory: 332 tree entries; 205 files; 58 page components; 47 API route files; 45 SQL files.
- Existing backup branch: `backup/pre-cream-theme-upgrade-20261206`
- Created isolated working branch: `feature/mission-uniform-platform-upgrade` from `main`.
- Root includes `vercel.json`, but no `render.yaml`. Render service settings/build/start command must be verified in Render dashboard; the repository alone does not prove the current Render deployment configuration.
- `public/manifest.webmanifest` and `public/sw.js` exist, so a PWA foundation is present.

## Existing application capabilities found
- Email/password signup and login are implemented in `components/auth-form.tsx`, with student device claiming and optional email verification.
- Student dashboard, profile, test history, bookmarks, performance, job alerts, previous papers, notifications and many admin pages exist.
- Admin layout wraps routes in `AdminGate`; an admin session API checks authenticated user, profile role, blocked status and staff permissions.
- Mock test APIs exist for listing, starting, retrieving questions and submitting attempts. Start/submit use server-side Supabase access and saved attempt question snapshots. Submission includes an idempotent conditional update pattern.
- Government job listing and admin job-management UI/API foundations exist.
- Existing Razorpay endpoints found include extra-device payment order/verification and subject-access purchase order/verification. The inspected device-payment flow verifies HMAC and checks Razorpay payment state server-side.
- Existing PWA manifest and service worker are present.

## Live Supabase project snapshot
- Connected project: `Mission Uniform`; status `ACTIVE_HEALTHY`; PostgreSQL 17.
- Live public schema contains 46 tables; all listed tables have RLS enabled.
- Existing records include 59 profiles and 13,679 questions. Existing subjects, question pools, test papers, attempts, device bindings, subject access and payment records are present.
- Existing schema is materially richer than the initial `supabase/schema.sql`; migrations and live schema must be treated as authoritative. Do not replay the starter schema over the live database.
- Live schema has no dedicated study-task/session, fitness-log, running-session, general 90-day membership subscription or general premium-payment ledger tables. Existing subject/device purchase tables are not equivalent to the requested whole-platform membership.
- Live job-alert columns include `is_verified` and `is_published`; the inspected public API currently filters/selects `published`. This is a likely schema/API mismatch and must be resolved after reviewing all job-alert consumers.
- Existing trial migration grants a 24-hour trial based on `auth.users.created_at`, not an explicitly activated one-time 180-minute trial.
- Existing mock-test start logic currently checks subject access/trial and does not implement the requested two successful submissions per India calendar day. Submission has an idempotent attempt update but no demonstrated per-day server quota.
- Submit route hardcodes 0.25 negative marking for every test rather than reading an exam-specific configurable marking rule.

## Security / reliability findings
- Supabase security advisor reports one **critical** finding: `public.public_questions` is a SECURITY DEFINER view. Live catalog inspection shows no `security_invoker=true` reloption. Review view grants and policies, then correct safely so it does not bypass underlying RLS.
- Advisor also reports RLS-enabled tables with no policies (some may intentionally be server-only and service-role accessed); each must be classified before any policy is added.
- Advisor reports multiple permissive policies and unindexed foreign keys. Avoid broad policy rewrites; review affected tables individually.
- `middleware.ts` protects non-public page routes but explicitly bypasses `/admin` and `/api/*`; API handlers and AdminGate therefore remain essential independent authorization boundaries.
- Service-role access is server-side in `lib/server-supabase.ts`; `.env.example` warns against exposing the service role key. No secret values were copied into this report.

## Gaps against requested specification
1. No dedicated Study Planner/session persistence module found.
2. No fitness/running/step persistence module found.
3. Existing job portal is a starting point but does not yet prove the full verified-vacancy schema, filters, bookmarks, eligibility checker, results/admit-card feed and verification history.
4. Mock test system exists, but free two-submission daily limit, Premium entitlements and per-exam marking configuration need implementation/verification.
5. Existing trial is 24 hours and account-created-time based; requested rule is one-time explicit 180-minute activation.
6. Existing payment flows are for device and subject access; requested ₹29 / 90-day platform subscription, payment history, webhook verification, refunds and expiry fallback are not demonstrated.
7. Admin has substantial modules, but requested full CRUD coverage and analytics must be mapped module-by-module.
8. PWA foundation exists; offline timetable/drafts and privacy-safe sync need verification and extension.
9. Render deployment configuration is not represented by a Render manifest in the repository.

## Recommended additive delivery sequence
A. Resolve the critical view security issue and record a schema/API compatibility map.
B. Implement Study Planner using new additive tables and user-owned RLS.
C. Implement Fitness/Running with explicit manual fallbacks and permission-aware GPS/sensor support.
D. Upgrade job-vacancy metadata and public filters/bookmarks while retaining existing job data.
E. Implement server-enforced two-successful-submission daily quota in Asia/Kolkata, with attempt-level idempotency and exam-specific marking configuration.
F. Add separate whole-platform trial/subscription/payment entities; preserve existing subject/device payment flows. Verify Razorpay orders, signatures and webhooks server-side; no auto-renewal.
G. Complete admin management, reports, translations and PWA offline sync.
H. Run build, route/API, RLS, quota, payment, mobile and Render deployment checks before release.

## Verification limits
- Repository source and live schema were inspected through connected GitHub and Supabase read tools.
- No local package install/build/test was run in this audit.
- No live student login, Razorpay transaction, GPS session, or Render deployment was exercised.
- No production SQL migration, secret change, payment, or deployment was performed.


## Audit correction — existing study and fitness tables
A follow-up live-schema query confirmed five existing tables that were not included in the first table-name summary:
- `study_tasks` (14 columns)
- `study_sessions` (11 columns)
- `study_notes` (8 columns)
- `fitness_logs` (11 columns)
- `running_sessions` (9 columns)

All five have RLS enabled and four owner-scoped policies each (SELECT, INSERT, UPDATE, DELETE). Current row counts are zero. No migration is required to recreate these entities. The dashboard API now reads these records using the authenticated student ID and India-time date boundaries. The Study Planner route is a Phase 3 UI placeholder; the working-branch Fitness route needs build/runtime validation before being marked complete.


## Working-branch reconciliation
The active working branch contains substantial pre-existing implementation beyond the default-branch snapshot:
- Study Planner UI at `/study` and its two additive migrations are present.
- Fitness & Running UI at `/fitness` and its additive migration are present.
- Government Job Portal and daily mock quota migrations/docs are present.
- Premium membership/trial/payment endpoints, Razorpay webhook handler and admin subscription view are present.
- These branch changes are not all present on `main`; the branch comparison reports the feature branch ahead by 124 commits and behind by 4 commits at the time of the comparison. Do not merge or deploy this branch without reconciling those diverged changes with current `main`.
- The branch's existing `GET /api/student/dashboard` originally queried study and fitness tables with the service-role client without filtering those four queries by `auth.user.id`. This was a cross-student data-isolation defect. The queries have now been amended to filter `user_id = auth.user.id` for study sessions, study tasks, running sessions and fitness logs. A separate duplicate dashboard endpoint created during Phase 2 was removed; the dashboard now uses the existing endpoint.
- The GitHub commit status reported a Vercel failure URL containing `build-rate-limit`; this is a deployment/build quota limitation, not a confirmed source build result. No successful Next.js build or Render deployment has been verified.
