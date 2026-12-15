-- Profile photos: private bucket, only signed-in users can see them, only the owner can add or remove.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 2097152, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg'];

drop policy if exists "avatar upload own" on storage.objects;
drop policy if exists "avatar delete own" on storage.objects;
drop policy if exists "avatar read signed in" on storage.objects;
create policy "avatar upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatar delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
create policy "avatar read signed in" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and exists (select 1 from public.profiles p
    where p.id::text = (storage.foldername(name))[1] and (not coalesce(p.banned,false) or p.id = auth.uid())));

-- newest photo path for each of the given people (banned people get none)
create or replace function public.photo_list(ids uuid[])
returns table(id uuid, path text)
language sql stable security definer set search_path = public, storage as $$
  select distinct on (p.id) p.id, o.name
  from public.profiles p
  join storage.objects o on o.bucket_id = 'avatars' and o.name like p.id::text || '/%'
  where p.id = any(ids[1:300]) and auth.uid() is not null
    and (not coalesce(p.banned,false) or p.id = auth.uid())
  order by p.id, o.created_at desc
$$;
revoke all on function public.photo_list(uuid[]) from public, anon;
grant execute on function public.photo_list(uuid[]) to authenticated;
