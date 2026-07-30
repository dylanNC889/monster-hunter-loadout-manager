-- Build Target Planner (Feature 002): user-owned goals + acquisition progress.
-- Private-by-default, owner-scoped RLS — same shape as public.loadout.

create table if not exists public.goal (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  title_id text not null,
  data_version text,
  name text not null,
  -- Target-build snapshot: same `selection` shape as a loadout (FR-002).
  selection jsonb not null,
  -- Acquisition progress (FR-012).
  collected jsonb not null default '{}'::jsonb,   -- { itemId: quantity }
  crafted jsonb not null default '[]'::jsonb,      -- [ gearId, ... ]
  hunter_rank text,                                -- self-reported (Assumptions)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists goal_owner_idx on public.goal (owner_id);

-- Keep updated_at fresh (reuses the touch_updated_at function from 0001_core.sql).
drop trigger if exists goal_touch_updated_at on public.goal;
create trigger goal_touch_updated_at
  before update on public.goal
  for each row execute function public.touch_updated_at();

-- Row-level security: goals are private to the owning account (FR-013, Principle IV).
alter table public.goal enable row level security;

create policy goal_select_own on public.goal for select using (owner_id = auth.uid());
create policy goal_insert_own on public.goal for insert with check (owner_id = auth.uid());
create policy goal_update_own on public.goal for update using (owner_id = auth.uid());
create policy goal_delete_own on public.goal for delete using (owner_id = auth.uid());
