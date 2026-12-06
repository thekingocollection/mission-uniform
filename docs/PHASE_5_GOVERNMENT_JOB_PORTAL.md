# MISSION UNIFORM — Phase 5 Government Job Portal
Date: 2026-12-06
Branch: `feature/mission-uniform-platform-upgrade`

## Delivered
- Expanded the existing `job_alerts` table additively; no existing job rows were deleted or replaced.
- Added vacancy department, state, category, post count, application window, age range, category-specific eligibility JSON, age-relaxation notes, salary range, category fees, notification PDF URL, official source URL, verification actor/timestamps, verification notes and vacancy status.
- Added `job_bookmarks` with user-owned RLS and unique student/job bookmarks.
- Added `job_updates` for notifications, admit cards, results, corrections and exam-date updates.
- Added `job_verification_history` for create/verify/unverify/publish/unpublish/update audit entries.
- Student job portal now provides search, category/state/qualification filters, bookmarks, preliminary age/category eligibility screening, official PDF/source/apply links, last-verified date and admit-card/result updates.
- Admin job panel now supports full vacancy metadata, category eligibility JSON, source verification, publication workflow, verification history and recruitment update management.
- Added an admin policy for existing `staff_admin` and `super_admin` roles.
- Fixed legacy `published` and current `is_published` flags so old and new clients remain compatible.
- Public vacancy reads now require both `is_verified=true` and `is_published=true`. Unverified records are not shown to students.
- Home dashboard vacancy preview continues to show only verified, published records.

## Additive Supabase migrations applied
1. `20261206182359_job_portal_upgrade_20261206`
2. `20261206182432_job_publish_verification_rls_fix_20261206`
3. `20261206182636_job_admin_role_policy_20261206`
4. `20261206183001_job_category_eligibility_20261206`
5. `20261206183129_job_verification_audit_actor_20261206`

## Live database verification
- `job_alerts`: 37 columns; RLS enabled; four policies.
- `job_bookmarks`: RLS enabled; three owner policies.
- `job_updates`: RLS enabled; public verified/published read and admin management policies.
- `job_verification_history`: RLS enabled; admin read/insert policies.
- Tested insert and update synchronization of legacy `published` and current `is_published` flags; test row was deleted (zero leftovers).
- Tested structured category-eligibility JSON acceptance.
- Live job_alerts table currently has no verified published vacancy records, so the student portal will show an honest empty state until an admin adds and verifies official notices.

## Files changed
- `app/job-alerts/page.tsx`
- `app/admin/job-alerts/page.tsx`
- `app/api/job-alerts/route.ts`
- `app/api/student/dashboard/route.ts` (existing verified vacancy preview)
- `app/dashboard/page.tsx`
- `app/globals.css`
- `supabase/migrations/20261206182359_job_portal_upgrade_20261206.sql`
- `supabase/migrations/20261206182432_job_publish_verification_rls_fix_20261206.sql`
- `supabase/migrations/20261206182636_job_admin_role_policy_20261206.sql`
- `supabase/migrations/20261206183001_job_category_eligibility_20261206.sql`
- `supabase/migrations/20261206183129_job_verification_audit_actor_20261206.sql`

## Important limitations
- The admin form accepts official notification PDF URLs; it does not yet upload PDF files into a dedicated Storage bucket.
- Eligibility screening is preliminary. Qualification equivalence, reservation rules, age relaxations and application conditions must be confirmed against the official notification; the portal does not certify eligibility.
- No live vacancies were available to verify the end-to-end display with real recruitment content.
- Next.js build/typecheck and browser testing have not been run because this environment cannot resolve github.com to clone/install the repository. No Render deployment was attempted.
- Do not merge/deploy until build and browser tests pass.

## Next phase
Phase 6: implement Free/Premium mock-test entitlements, server-side two-submission daily limit using Asia/Kolkata, idempotent attempt submission and configurable exam-specific marking rules.
