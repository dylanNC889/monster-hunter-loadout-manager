-- Row-level security: private by default (constitution Principle IV).

alter table public.profile enable row level security;
alter table public.loadout enable row level security;
alter table public.share_link enable row level security;

-- profile: a user can only touch their own row.
create policy profile_select_own on public.profile for select using (id = auth.uid());
create policy profile_insert_own on public.profile for insert with check (id = auth.uid());
create policy profile_update_own on public.profile for update using (id = auth.uid());
create policy profile_delete_own on public.profile for delete using (id = auth.uid());

-- loadout: owner-only. No public read policy — sharing goes through the resolver
-- function below, so a shared build is exposed without opening the whole table.
create policy loadout_select_own on public.loadout for select using (owner_id = auth.uid());
create policy loadout_insert_own on public.loadout for insert with check (owner_id = auth.uid());
create policy loadout_update_own on public.loadout for update using (owner_id = auth.uid());
create policy loadout_delete_own on public.loadout for delete using (owner_id = auth.uid());

-- share_link: owner-only management.
create policy share_select_own on public.share_link for select using (owner_id = auth.uid());
create policy share_insert_own on public.share_link for insert with check (owner_id = auth.uid());
create policy share_update_own on public.share_link for update using (owner_id = auth.uid());
create policy share_delete_own on public.share_link for delete using (owner_id = auth.uid());

-- Auto-create a profile row when a new user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profile (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Resolve a SHARED loadout by token, read-only, without exposing the loadout table.
-- SECURITY DEFINER bypasses RLS but returns rows ONLY for an active share link
-- (revoking sets is_active = false, so the link stops resolving — FR-019/FR-020).
create or replace function public.get_shared_loadout(share_token text)
returns table (title_id text, data_version text, name text, selection jsonb)
language sql
security definer
set search_path = public
stable
as $$
  select l.title_id, l.data_version, l.name, l.selection
  from public.share_link s
  join public.loadout l on l.id = s.loadout_id
  where s.token = share_token
    and s.is_active = true;
$$;

-- Anonymous and authenticated users may call the resolver (FR-019: no account needed).
grant execute on function public.get_shared_loadout(text) to anon, authenticated;
