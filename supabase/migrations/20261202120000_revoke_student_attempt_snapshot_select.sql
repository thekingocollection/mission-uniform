-- Prevent student/anonymous clients from reading raw attempt snapshots.
-- Answer keys and explanations are stored inside question_snapshot JSON.
-- Student-facing question payloads must continue to be returned only by the
-- server-side start/questions APIs, which strip answer fields.
--
-- This migration intentionally does not alter RLS policies or service_role.
-- It is safe to prepare on a feature branch; applying it to Supabase requires
-- a separate, explicit production approval.

begin;

revoke select on table public.test_attempt_questions from anon, authenticated;
revoke select (question_snapshot) on table public.test_attempt_questions from anon, authenticated;

commit;
