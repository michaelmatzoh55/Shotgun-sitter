-- Demo accounts for Apple's reviewer: they only see each other (and the owner), and real users never see them.
alter table public.profiles add column if not exists demo boolean not null default false;

create or replace function public.same_world(a uuid, b uuid)
returns boolean language sql stable security definer set search_path to '' as $$
  select a = b
    or coalesce((select is_admin from public.profiles where id = a), false)
    or coalesce((select is_admin from public.profiles where id = b), false)
    or coalesce((select demo from public.profiles where id = a), false) = coalesce((select demo from public.profiles where id = b), false)
$$;
grant execute on function public.same_world(uuid, uuid) to authenticated;

-- jobs: demo carriers' jobs only reach demo drivers
drop policy if exists "signed in see live jobs" on public.jobs;
create policy "signed in see live jobs" on public.jobs for select to authenticated
  using ((carrier_id = auth.uid()) or (active and public.carrier_ok(carrier_id) and public.same_world(auth.uid(), carrier_id)));

-- profiles: demo and real accounts don't see each other (owner sees all, everyone sees the owner)
drop policy if exists "see profiles unless blocked" on public.profiles;
create policy "see profiles unless blocked" on public.profiles for select to authenticated
  using ((id = auth.uid()) or ((not public.is_blocked(auth.uid(), id)) and public.same_world(auth.uid(), id)));

-- Channel 19: same
drop policy if exists "drivers read ch19" on public.channel_messages;
create policy "drivers read ch19" on public.channel_messages for select to authenticated
  using (public.is_live_driver(auth.uid()) and (not public.is_blocked(auth.uid(), sender)) and public.is_live_driver(sender) and public.same_world(auth.uid(), sender));

-- the two demo sign-in emails become demo accounts when they sign up
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path to '' as $function$
declare h text := nullif(trim(coalesce(new.raw_user_meta_data->>'handle','')),'');
begin
  if h is not null and (h !~ '^[A-Za-z0-9][A-Za-z0-9 _.''-]{1,19}$' or exists(select 1 from public.profiles where lower(handle)=lower(h))) then h := null; end if;
  insert into public.profiles (id, role, name, handle, demo)
  values (new.id, coalesce(new.raw_user_meta_data->>'role','driver'), coalesce(new.raw_user_meta_data->>'name',''), h,
          lower(coalesce(new.email,'')) in ('shotgunsitterapp+driver@gmail.com','michaelmatzoh55+driver@gmail.com'));
  return new;
end $function$;

-- guard: clients can't change demo; demo accounts never take founding spots; demo carrier stays checked when edited
create or replace function public.guard_profile()
returns trigger language plpgsql set search_path to '' as $function$
begin
  if not public.is_admin() and coalesce(auth.role(),'') <> 'service_role' and coalesce(current_setting('ss.sys', true),'') <> '1' then
    new.is_admin := old.is_admin; new.phone_verified := old.phone_verified; new.banned := old.banned; new.role := old.role;
    new.psp_shared := old.psp_shared; new.fmcsa := old.fmcsa; new.auto_hidden := old.auto_hidden; new.founding := old.founding;
    new.id_status := old.id_status; new.id_attempts := old.id_attempts; new.id_session := old.id_session;
    new.stripe_customer := old.stripe_customer; new.card_ok := old.card_ok; new.card_last4 := old.card_last4;
    new.demo := old.demo;
    if new.cdl_status in ('approved','rejected') then new.cdl_status := old.cdl_status; end if;
    if new.carrier_status in ('approved','rejected') then new.carrier_status := old.carrier_status; end if;
    if old.role = 'carrier' and old.carrier_status = 'approved' and not old.demo
       and (coalesce(new.company,'') is distinct from coalesce(old.company,'')
            or coalesce(new.answers->'co'->>'dot','') is distinct from coalesce(old.answers->'co'->>'dot','')) then
      new.carrier_status := 'none';
    end if;
    if old.demo and old.carrier_status = 'approved' then new.carrier_status := 'approved'; end if;
  end if;
  if new.demo then new.founding := false; end if;
  if new.role = 'driver' and not new.founding and not new.demo and coalesce(trim(new.name),'') <> ''
     and (select count(*) from public.profiles where founding and role = 'driver') < 100 then new.founding := true; end if;
  if new.role = 'carrier' and not new.founding and not new.demo and new.carrier_status = 'approved'
     and (select count(*) from public.profiles where founding and role = 'carrier') < 10 then new.founding := true; end if;
  return new;
end $function$;
