-- Apply only after the server API has been deployed to call
-- start_mock_test_attempt_for_user(uuid, integer, uuid) and smoke-tested.
-- This closes the legacy direct student RPC path.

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

commit;
