# MISSION UNIFORM — Phase 6 Mock Test Access & Daily Quota
Date: 2026-12-06
Branch: `feature/mission-uniform-platform-upgrade`

## Delivered
- Added a server-side pre-check in the mock-test start endpoint using `Asia/Kolkata` day boundaries.
- Added an atomic finalization RPC that serializes submissions per user/India date with an advisory transaction lock.
- Free users can successfully submit at most two mock-test attempts per India calendar day.
- Quota counts only attempts whose `is_submitted=true` and `submitted_at` falls within the current India day.
- Incomplete attempts do not consume a submission.
- Duplicate submissions of the same attempt return the already-saved result and do not consume another submission.
- The submit endpoint uses the service-role-only finalization RPC after authenticating the student and checking the registered device.
- The daily limit is enforced at both test start (friendly pre-check) and final submission (authoritative atomic check).
- Daily limit errors return HTTP 429 with `daily_limit_reached`, limit and timezone metadata.
- The student dashboard displays the remaining free mock-test submissions for today.
- Removed the hard-coded 0.25 negative-marking rule. Start and submit APIs now use each test paper's configured `negative_marking` value.
- Existing admin test manager already exposes a negative-marking setting; the value is stored on `test_papers` and used for scoring.

## Additive Supabase migration applied
- `20261206183436_mock_test_daily_quota_20261206`
- Added `public.finalize_mock_test_attempt(...)`.
- Function is SECURITY DEFINER with a fixed search path.
- Execution is revoked from PUBLIC/anon/authenticated and granted only to service_role.
- The function validates result totals, locks the India-day quota, locks the attempt row, returns prior submissions idempotently, enforces the two-submission cap and writes the final result using the database clock.

## Live verification
- Supabase migration is present in migration history.
- Transactional RPC test successfully finalized two distinct attempts.
- A third attempt on the same user/India day was rejected with `DAILY_LIMIT_REACHED`.
- Re-submitting the first attempt returned `already_submitted=true` without consuming another slot.
- All temporary test attempts were deleted; zero test attempts remained.
- Existing test papers include both 0.00 and 0.25 negative-marking configurations; the APIs now respect the configured value.

## Files changed
- `app/api/tests/[id]/start/route.ts`
- `app/api/tests/[id]/submit/route.ts`
- `app/api/student/dashboard/route.ts`
- `app/dashboard/page.tsx`
- `supabase/migrations/20261206183436_mock_test_daily_quota_20261206.sql`

## Important remaining work
- Premium bypass is intentionally not enabled yet; Phase 7 will connect the atomic quota RPC to verified 90-day subscriptions and the one-time 180-minute trial.
- Existing 24-hour account-created trial and legacy subject-access checks remain until Phase 7 replaces them safely.
- Build/typecheck and browser testing have not been run. Render deployment has not been attempted.
