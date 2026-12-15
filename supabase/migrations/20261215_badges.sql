-- Rewards with no money involved:
--   together_days: for a driver, days since hire for a two-driver team that passed the 14-day
--     Shakedown Run and is still together (their team has not parted). Badges start at day 15.
--   proven_hires: for a carrier, hires that passed the 14-day Shakedown Run (team or co-driver).
-- Only numbers come back, nothing else about the hire.
create or replace function public.badge_stats(ids uuid[])
returns table(id uuid, together_days int, proven_hires int)
language sql stable security definer set search_path = public as $$
  select u.id,
    coalesce((select max((current_date - (a.hired_at at time zone 'UTC')::date))::int
      from public.applications a
      where u.id in (a.driver_a, a.driver_b) and a.driver_b is not null
        and a.hired_at is not null and a.hired_at <= now() - interval '14 days'
        and not (coalesce(a.shake,'') = 'split' and coalesce(a.split_state,'') <> 'disputed')
        and exists (select 1 from public.trials t where t.status = 'team'
          and ((t.user_a = a.driver_a and t.user_b = a.driver_b) or (t.user_a = a.driver_b and t.user_b = a.driver_a)))), 0),
    coalesce((select count(*)::int
      from public.applications a join public.jobs j on j.id = a.job_id
      where j.carrier_id = u.id and a.hired_at is not null and a.hired_at <= now() - interval '14 days'
        and not (coalesce(a.shake,'') = 'split' and coalesce(a.split_state,'') <> 'disputed')), 0)
  from unnest(ids[1:300]) as u(id)
  where auth.uid() is not null;
$$;
revoke all on function public.badge_stats(uuid[]) from public, anon;
grant execute on function public.badge_stats(uuid[]) to authenticated;
