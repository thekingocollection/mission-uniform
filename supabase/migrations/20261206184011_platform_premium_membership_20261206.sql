-- Phase 7: one-time premium trial and fixed 90-day platform subscription.
create table if not exists public.student_premium_trials (
  user_id uuid primary key references auth.users(id) on delete cascade,
  activated_at timestamptz not null default now(),
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint student_premium_trial_duration check (expires_at = started_at + interval '180 minutes')
);
alter table public.student_premium_trials enable row level security;
drop policy if exists student_premium_trials_select_own on public.student_premium_trials;
create policy student_premium_trials_select_own on public.student_premium_trials
for select to authenticated using (user_id=(select auth.uid()));
drop policy if exists student_premium_trials_admin_read on public.student_premium_trials;
create policy student_premium_trials_admin_read on public.student_premium_trials
for select to authenticated using (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role in ('staff_admin','super_admin')));
grant select on public.student_premium_trials to authenticated;

create table if not exists public.platform_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  razorpay_order_id text not null unique,
  razorpay_payment_id text unique,
  amount_paise integer not null default 2900 check (amount_paise = 2900),
  currency text not null default 'INR' check (currency = 'INR'),
  status text not null default 'created' check (status in ('created','authorized','captured','failed','refunded')),
  payment_signature text,
  failure_reason text,
  paid_at timestamptz,
  refunded_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists platform_payments_user_created_idx on public.platform_payments(user_id,created_at desc);
alter table public.platform_payments enable row level security;
drop policy if exists platform_payments_select_own on public.platform_payments;
create policy platform_payments_select_own on public.platform_payments for select to authenticated using (user_id=(select auth.uid()));
drop policy if exists platform_payments_admin_read on public.platform_payments;
create policy platform_payments_admin_read on public.platform_payments for select to authenticated
using (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role in ('staff_admin','super_admin')));
grant select on public.platform_payments to authenticated;

create table if not exists public.platform_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_code text not null default 'premium_90d' check (plan_code = 'premium_90d'),
  amount_paise integer not null default 2900 check (amount_paise = 2900),
  currency text not null default 'INR' check (currency = 'INR'),
  status text not null default 'active' check (status in ('active','expired','refunded','cancelled')),
  started_at timestamptz not null,
  expires_at timestamptz not null,
  payment_id uuid not null unique references public.platform_payments(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint platform_subscription_90_day_duration check (expires_at = started_at + interval '90 days')
);
create index if not exists platform_subscriptions_user_expiry_idx on public.platform_subscriptions(user_id,status,expires_at desc);
create unique index if not exists platform_subscriptions_one_active_per_user_idx on public.platform_subscriptions(user_id) where status='active';
alter table public.platform_subscriptions enable row level security;
drop policy if exists platform_subscriptions_select_own on public.platform_subscriptions;
create policy platform_subscriptions_select_own on public.platform_subscriptions for select to authenticated using (user_id=(select auth.uid()));
drop policy if exists platform_subscriptions_admin_read on public.platform_subscriptions;
create policy platform_subscriptions_admin_read on public.platform_subscriptions for select to authenticated
using (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role in ('staff_admin','super_admin')));
grant select on public.platform_subscriptions to authenticated;

create table if not exists public.razorpay_webhook_events (
  id uuid primary key default gen_random_uuid(),
  event_id text not null unique,
  event_type text not null,
  order_id text,
  payment_id text,
  status text not null default 'received' check (status in ('received','processed','ignored','failed')),
  payload jsonb not null default '{}'::jsonb,
  error_message text,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);
alter table public.razorpay_webhook_events enable row level security;
revoke all on public.razorpay_webhook_events from anon,authenticated;

create or replace function public.activate_student_premium_trial(p_user_id uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_trial public.student_premium_trials%rowtype;
begin
  if p_user_id is null then raise exception 'Student account is required.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text||':premium_trial',0));
  select * into v_trial from public.student_premium_trials where user_id=p_user_id for update;
  if found then
    return jsonb_build_object('activated',false,'already_used',true,'started_at',v_trial.started_at,'expires_at',v_trial.expires_at);
  end if;
  insert into public.student_premium_trials(user_id,activated_at,started_at,expires_at)
  values(p_user_id,clock_timestamp(),clock_timestamp(),clock_timestamp()+interval '180 minutes')
  returning * into v_trial;
  return jsonb_build_object('activated',true,'already_used',false,'started_at',v_trial.started_at,'expires_at',v_trial.expires_at);
end; $$;
revoke all on function public.activate_student_premium_trial(uuid) from public,anon,authenticated;
grant execute on function public.activate_student_premium_trial(uuid) to service_role;

create or replace function public.activate_platform_subscription_from_payment(p_order_id text,p_payment_id text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_payment public.platform_payments%rowtype; v_subscription public.platform_subscriptions%rowtype; v_now timestamptz;
begin
  if p_order_id is null or p_payment_id is null then raise exception 'Payment identifiers are required.'; end if;
  select * into v_payment from public.platform_payments where razorpay_order_id=p_order_id for update;
  if not found then raise exception 'Platform payment order not found.'; end if;
  if v_payment.amount_paise<>2900 or v_payment.currency<>'INR' then raise exception 'Payment amount or currency mismatch.'; end if;
  if v_payment.status='refunded' then raise exception 'This payment has been refunded.'; end if;
  if v_payment.status='captured' then
    select * into v_subscription from public.platform_subscriptions where payment_id=v_payment.id;
    if found then return jsonb_build_object('success',true,'already_activated',true,'subscription',to_jsonb(v_subscription)); end if;
  end if;
  v_now:=clock_timestamp();
  update public.platform_payments set status='captured',razorpay_payment_id=p_payment_id,paid_at=coalesce(paid_at,v_now),failure_reason=null
  where id=v_payment.id;
  insert into public.platform_subscriptions(user_id,plan_code,amount_paise,currency,status,started_at,expires_at,payment_id)
  values(v_payment.user_id,'premium_90d',2900,'INR','active',v_now,v_now+interval '90 days',v_payment.id)
  returning * into v_subscription;
  return jsonb_build_object('success',true,'already_activated',false,'subscription',to_jsonb(v_subscription));
end; $$;
revoke all on function public.activate_platform_subscription_from_payment(text,text) from public,anon,authenticated;
grant execute on function public.activate_platform_subscription_from_payment(text,text) to service_role;
