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
declare
  result jsonb;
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

  -- Support either known deployed signature. The two-argument version supports
  -- custom question counts; the one-argument version is the legacy fallback.
  if to_regprocedure('public.start_mock_test_attempt(uuid,integer)') is not null then
    execute 'select public.start_mock_test_attempt($1, $2)'
      into result
      using p_test_id, p_question_count;
  elsif to_regprocedure('public.start_mock_test_attempt(uuid)') is not null then
    if p_question_count is not null then
      raise exception 'Custom question count is not supported by the deployed test engine';
    end if;
    execute 'select public.start_mock_test_attempt($1)'
      into result
      using p_test_id;
  else
    raise exception 'Test start engine is not installed';
  end if;

  return result;
end;
$$;

revoke all privileges on function public.start_mock_test_attempt_for_user(uuid, integer, uuid)
  from public, anon, authenticated;
grant execute on function public.start_mock_test_attempt_for_user(uuid, integer, uuid)
  to service_role;

commit;
