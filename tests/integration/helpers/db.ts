import { PGlite } from '@electric-sql/pglite';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

/**
 * Boots a real Postgres (PGlite, in-process WASM) and applies the project's
 * migrations verbatim, so RLS policies are exercised as written rather than
 * mocked. Requires no Docker and no Supabase CLI.
 *
 * Fidelity note: Supabase's platform pieces are not present here, so we stand up
 * the slice the migrations depend on — the `auth` schema, `auth.users`,
 * `auth.uid()`, and the `anon`/`authenticated` roles PostgREST connects as. The
 * shim's `auth.uid()` matches Supabase's real definition: read `sub` out of the
 * `request.jwt.claims` GUC. GoTrue itself (password hashing, tokens) is out of
 * scope; these tests cover authorization, not authentication.
 */

const MIGRATIONS_DIR = join(process.cwd(), 'supabase', 'migrations');

const SUPABASE_SHIM = `
  create schema if not exists auth;

  create table if not exists auth.users (
    id uuid primary key,
    email text unique
  );

  -- Matches Supabase's definition: the empty-string guard must come *before* the
  -- jsonb cast, so an unset-or-blank claims GUC yields NULL rather than erroring.
  create or replace function auth.uid() returns uuid
  language sql stable
  as $$
    select nullif(
      nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub',
      ''
    )::uuid
  $$;

  do $$ begin
    if not exists (select from pg_roles where rolname = 'anon') then
      create role anon nologin;
    end if;
    if not exists (select from pg_roles where rolname = 'authenticated') then
      create role authenticated nologin;
    end if;
  end $$;

  grant usage on schema public, auth to anon, authenticated;
`;

// Supabase grants table privileges to BOTH anon and authenticated by default and
// relies on RLS to do the actual restricting. Reproducing that matters: if `anon`
// lacked the grant, "anon sees nothing" would pass with `permission denied`
// instead of proving the policies deny it.
const GRANTS = `
  grant select, insert, update, delete
    on public.profile, public.loadout, public.share_link, public.goal
    to anon, authenticated;
  grant execute on function public.get_shared_loadout(text) to anon, authenticated;
`;

export interface TestDb {
  /** Raw handle, running as the superuser (bypasses RLS). Use for setup/assertions. */
  raw: PGlite;
  /** Run `fn` as a signed-in user: role `authenticated`, `auth.uid()` = `userId`. */
  asUser<T>(userId: string, fn: () => Promise<T>): Promise<T>;
  /** Run `fn` as an unauthenticated visitor: role `anon`, `auth.uid()` = null. */
  asAnon<T>(fn: () => Promise<T>): Promise<T>;
  /** Insert an auth.users row (fires the profile auto-insert trigger). */
  createUser(userId: string, email?: string): Promise<void>;
  close(): Promise<void>;
}

/** Applies every `supabase/migrations/*.sql` in filename order. */
async function applyMigrations(db: PGlite): Promise<void> {
  const files = (await readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith('.sql')).sort();
  for (const file of files) {
    await db.exec(await readFile(join(MIGRATIONS_DIR, file), 'utf8'));
  }
}

export async function createTestDb(): Promise<TestDb> {
  const db = new PGlite();
  await db.exec(SUPABASE_SHIM);
  await applyMigrations(db);
  await db.exec(GRANTS);

  async function reset(): Promise<void> {
    await db.exec('reset role;');
    await db.query(`select set_config('request.jwt.claims', '', false)`);
  }

  async function asRole<T>(role: string, claims: string, fn: () => Promise<T>): Promise<T> {
    await db.exec(`set role ${role};`);
    await db.query(`select set_config('request.jwt.claims', $1, false)`, [claims]);
    try {
      return await fn();
    } finally {
      await reset();
    }
  }

  return {
    raw: db,
    asUser: (userId, fn) => asRole('authenticated', JSON.stringify({ sub: userId }), fn),
    asAnon: (fn) => asRole('anon', '', fn),
    async createUser(userId, email) {
      await reset();
      await db.query('insert into auth.users (id, email) values ($1, $2)', [
        userId,
        email ?? `${userId}@example.test`,
      ]);
    },
    close: () => db.close(),
  };
}

/** Stable, readable ids so failures point at a person rather than a UUID. */
export const ALICE = '11111111-1111-1111-1111-111111111111';
export const BOB = '22222222-2222-2222-2222-222222222222';

/** First row, or a clear failure instead of `undefined` leaking into assertions. */
export function first<T>(rows: readonly T[]): T {
  const row = rows[0];
  if (row === undefined) throw new Error('expected at least one row, got none');
  return row;
}

/** Insert a loadout owned by `userId`, returning its id. */
export async function seedLoadout(
  db: TestDb,
  userId: string,
  name = 'Build',
  selection: unknown = {},
): Promise<string> {
  return db.asUser(userId, async () => {
    const res = await db.raw.query<{ id: string }>(
      `insert into public.loadout (owner_id, title_id, data_version, name, selection)
       values ($1, 'mh-world', 'sample-0.3', $2, $3::jsonb) returning id`,
      [userId, name, JSON.stringify(selection)],
    );
    return first(res.rows).id;
  });
}
