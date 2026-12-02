-- Restrict test attempt creation to the trusted server-side API.
-- The Next.js route performs user-session, registered-device, trial and premium
-- checks before calling the service-role-only wrapper below.
--
-- This migration is prepared on a feature branch only. Do not apply to the
-- production Supabase project without explicit approval and staging tests.

begin;

do $$
declare
  fn record;
begin
  for fn in
    select p.oid::regprocedure as signature
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'start_mock_test_attempt'
  loop
    execute format(
      'revoke all privileges on function %s from public, anon, authenticated',
      fn.signature
    );
  end loop;
end
$$;

create or replace function public.start_mock_test_attempt_for_user(
  p_test_id uuid,
  p_question_count integer,
  p_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'This operation must be called by the trusted server';
  end if;

  if p_user_id is null then
    raise exception 'Student identity is required';
  end if;

  -- The existing SECURITY DEFINER implementation uses auth.uid() to bind
  -- the attempt to its owner. Set the verified user id for this transaction.
  perform set_config('request.jwt.claim.sub', p_user_id::text, true);

  return public.start_mock_test_attempt(p_test_id, p_question_count);
end;
$$;

revoke all privileges on function public.start_mock_test_attempt_for_user(uuid, integer, uuid)
  from public, anon, authenticated;
grant execute on function public.start_mock_test_attempt_for_user(uuid, integer, uuid)
  to service_role;

commit;
