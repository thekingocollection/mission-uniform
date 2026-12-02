# MISSION UNIFORM Security Hardening

## Scope and safety

This branch is for security remediation only. Do not merge to `main`, apply Supabase
migrations, change Render/Vercel settings, or deploy without explicit owner approval.

## Confirmed database finding

Production query results supplied during the audit showed:

- RLS enabled on `public.test_attempt_questions`.
- `anon` and `authenticated` have table-level SELECT grants.
- Both roles also have SELECT on `question_snapshot`.
- The `attempt_questions_owner_read` policy permits authenticated users to read
  their own attempt rows (and super admins' rows).
- A real row's `question_snapshot` contained `correct_option` and `explanation`.

RLS is row-level; it does not hide JSON keys within a permitted row. A student who
can read their own attempt row can therefore receive the answer key before submission.

## Initial remediation prepared

Migration `20261202120000_revoke_student_attempt_snapshot_select.sql` revokes
table-level SELECT and explicit column-level SELECT on `question_snapshot` from
`anon` and `authenticated`. It preserves `service_role` and does not change
the owner-read policy. Server-side routes/RPCs must be used to serve safe question
payloads and grade attempts.

This migration is prepared only. It has NOT been applied to Supabase.

## Required verification before merge/deploy

1. Confirm every student-facing attempt/question/result flow uses server-side
   service-role access or SECURITY DEFINER functions with strict auth/ownership checks.
2. Confirm no student client directly selects `test_attempt_questions`.
3. Confirm start RPC returns question text/options only, never
   `correct_option` or `explanation`.
4. Confirm submit/result routes return answer keys only after a valid submission
   and verify attempt ownership.
5. Test as an ordinary student: direct table SELECT must fail; starting a test
   must still return safe questions; submitting must still grade correctly.
6. Test as super admin through the supported admin interface.
7. Inspect effective grants, including inherited/PUBLIC grants, after applying
   the migration in a controlled test project.

## Additional branch changes prepared

- Test start API now calls a new service-role-only RPC wrapper after the API verifies
  the user's bearer session, registered device, trial and paid/free subject access.
- The wrapper migration grants the new wrapper only to `service_role`.
  A separate follow-up migration revokes direct execution of existing
  `start_mock_test_attempt` overloads from `PUBLIC`, `anon` and
  `authenticated`.
- The wrapper supports either the two-argument or legacy one-argument RPC signature.
- The questions API now applies the same 24-hour trial / paid access / free-subject
  gate as test start.
- Razorpay order and verification routes now read the server-only
  `RAZORPAY_KEY_ID` variable, matching the Render variable name reported during audit.
- Test submission now checks the server-side deadline using the saved attempt start
  time and test duration, with a 60-second network grace period.

These changes are code/migration files on this branch only. They have not been built,
automated-tested, run against a staging Supabase project, or deployed. The RPC wrapper
migration must be tested against the exact production function signature before any
database rollout.

## Other open findings

- `start_mock_test_attempt` is SECURITY DEFINER and is granted to authenticated;
  ensure premium/trial/device entitlement checks cannot be bypassed by direct RPC.
- The questions API needs consistent premium entitlement checks.
- Razorpay order route expects `NEXT_PUBLIC_RAZORPAY_KEY_ID`; Render was reported
  to have `RAZORPAY_KEY_ID` but not the expected variable.
- Main-branch payment activation updates payment state before access upsert;
  PR #22 proposes atomic activation but requires review and migration validation.
- Server-side test-duration enforcement, registration enumeration/rate limiting,
  AI quota atomicity, admin role consistency, and TWA readiness remain to be addressed.

## Not done

No production SQL executed, no Supabase settings changed, no Render/Vercel settings
changed, no PR merged, and no deployment performed.
