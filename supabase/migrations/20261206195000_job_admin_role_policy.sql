drop policy if exists job_alerts_staff_admin_manage on public.job_alerts;
create policy job_alerts_staff_admin_manage on public.job_alerts
for all to authenticated
using (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role in ('staff_admin','super_admin')))
with check (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role in ('staff_admin','super_admin')));
