-- Core tables for the loadout manager.
-- User identities live in auth.users (managed by Supabase Auth). See data-model.md.

-- One profile row per user (minimal PII).
create table if not exists public.profile (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);

-- A saved build. `selection` stores stable game-data ids only (survives re-imports).
create table if not exists public.loadout (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  title_id text not null,
  data_version text,
  name text not null,
  notes text,
  selection jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists loadout_owner_idx on public.loadout (owner_id);

-- A revocable, read-only public link to one loadout.
create table if not exists public.share_link (
  id uuid primary key default gen_random_uuid(),
  loadout_id uuid not null references public.loadout (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  token text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists share_link_token_idx on public.share_link (token);
create index if not exists share_link_loadout_idx on public.share_link (loadout_id);

-- Keep updated_at fresh on loadout edits (US2 acceptance scenario 2).
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists loadout_touch_updated_at on public.loadout;
create trigger loadout_touch_updated_at
  before update on public.loadout
  for each row execute function public.touch_updated_at();
