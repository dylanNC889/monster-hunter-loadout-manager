-- Close a share_link integrity hole (Principle IV).
--
-- share_insert_own previously checked only `owner_id = auth.uid()`. Foreign-key
-- checks bypass RLS, so a signed-in user could insert a share_link whose
-- loadout_id pointed at *another user's* private loadout, and then read that
-- loadout back through get_shared_loadout() -- which is SECURITY DEFINER and so
-- joins straight past RLS. The Next.js route already verified ownership before
-- inserting, but PostgREST is reachable directly with the anon key and a valid
-- session, so the policy has to enforce it too.

drop policy if exists share_insert_own on public.share_link;
create policy share_insert_own on public.share_link for insert
with check (
  owner_id = auth.uid()
  and exists (
    select 1 from public.loadout l
    where l.id = loadout_id and l.owner_id = auth.uid()
  )
);

-- Same constraint on update, so a row cannot be re-pointed at someone else's
-- loadout after the fact.
drop policy if exists share_update_own on public.share_link;
create policy share_update_own on public.share_link for update
using (owner_id = auth.uid())
with check (
  owner_id = auth.uid()
  and exists (
    select 1 from public.loadout l
    where l.id = loadout_id and l.owner_id = auth.uid()
  )
);

-- Defense in depth: never resolve a share whose owner does not also own the
-- loadout, even if such a row somehow exists (e.g. written by the service role).
create or replace function public.get_shared_loadout(share_token text)
returns table (title_id text, data_version text, name text, selection jsonb)
language sql
security definer
set search_path = public
stable
as $$
  select l.title_id, l.data_version, l.name, l.selection
  from public.share_link s
  join public.loadout l
    on l.id = s.loadout_id
   and l.owner_id = s.owner_id
  where s.token = share_token
    and s.is_active = true;
$$;

grant execute on function public.get_shared_loadout(text) to anon, authenticated;
