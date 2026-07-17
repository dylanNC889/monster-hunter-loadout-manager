import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createTestDb, seedLoadout, first, ALICE, BOB, type TestDb } from './helpers/db';

/**
 * T034 (FR-014): account export and delete.
 *
 * `GET /api/v1/account/export` selects profile + loadout + share_link scoped to
 * the caller, and `DELETE /api/v1/account` removes the auth.users row and leans
 * on `on delete cascade` to take the rest with it. Both properties live in the
 * database, so that is where they are tested.
 */
describe('account export + delete cascade', () => {
  let db: TestDb;

  beforeEach(async () => {
    db = await createTestDb();
    await db.createUser(ALICE);
    await db.createUser(BOB);
  });

  afterEach(async () => {
    await db?.close();
  });

  it('auto-creates exactly one profile per user on signup', async () => {
    const { rows } = await db.raw.query<{ id: string }>('select id from public.profile order by id');
    expect(rows.map((r) => r.id)).toEqual([ALICE, BOB]);
  });

  it('scopes an export to the caller\'s own rows only (FR-014)', async () => {
    await seedLoadout(db, ALICE, 'Alice build');
    await seedLoadout(db, BOB, 'Bob build');

    const exported = await db.asUser(ALICE, async () => ({
      profile: (await db.raw.query('select * from public.profile')).rows,
      loadouts: (await db.raw.query<{ name: string }>('select * from public.loadout')).rows,
      shareLinks: (await db.raw.query('select * from public.share_link')).rows,
    }));

    expect(exported.profile).toHaveLength(1);
    expect(exported.loadouts.map((l) => l.name)).toEqual(['Alice build']);
    expect(exported.shareLinks).toEqual([]);
  });

  it('includes goals in a scoped export (FR-013)', async () => {
    await db.asUser(ALICE, () =>
      db.raw.query(
        `insert into public.goal (owner_id, title_id, name, selection) values ($1,'mh-world','Alice goal','{}'::jsonb)`,
        [ALICE],
      ),
    );
    await db.asUser(BOB, () =>
      db.raw.query(
        `insert into public.goal (owner_id, title_id, name, selection) values ($1,'mh-world','Bob goal','{}'::jsonb)`,
        [BOB],
      ),
    );
    const goals = await db.asUser(ALICE, async () =>
      (await db.raw.query<{ name: string }>('select name from public.goal')).rows,
    );
    expect(goals.map((g) => g.name)).toEqual(['Alice goal']);
  });

  it('cascades profile, loadouts, share links, and goals when the user is deleted (FR-014)', async () => {
    const loadoutId = await seedLoadout(db, ALICE, 'Alice build');
    await db.asUser(ALICE, () =>
      db.raw.query(
        'insert into public.share_link (loadout_id, owner_id, token) values ($1, $2, $3)',
        [loadoutId, ALICE, 'alice-token'],
      ),
    );
    await db.asUser(ALICE, () =>
      db.raw.query(
        `insert into public.goal (owner_id, title_id, name, selection) values ($1,'mh-world','Alice goal','{}'::jsonb)`,
        [ALICE],
      ),
    );

    // What `admin.auth.admin.deleteUser()` ultimately does.
    await db.raw.query('delete from auth.users where id = $1', [ALICE]);

    const counts = async (table: string) =>
      first(
        (await db.raw.query<{ n: string }>(`select count(*)::text as n from public.${table}`)).rows,
      ).n;

    expect(await counts('profile')).toBe('1'); // Bob's survives
    expect(await counts('loadout')).toBe('0');
    expect(await counts('share_link')).toBe('0');
    expect(await counts('goal')).toBe('0');

    const { rows } = await db.raw.query<{ id: string }>('select id from public.profile');
    expect(first(rows).id).toBe(BOB);
  });

  it('leaves other users\' data untouched when one account is deleted', async () => {
    await seedLoadout(db, ALICE, 'Alice build');
    await seedLoadout(db, BOB, 'Bob build');

    await db.raw.query('delete from auth.users where id = $1', [ALICE]);

    const bobRows = await db.asUser(BOB, async () =>
      (await db.raw.query<{ name: string }>('select name from public.loadout')).rows,
    );
    expect(bobRows.map((r) => r.name)).toEqual(['Bob build']);
  });

  it('does not let a user read or delete another user\'s profile', async () => {
    const visible = await db.asUser(BOB, async () =>
      (await db.raw.query<{ id: string }>('select id from public.profile')).rows,
    );
    expect(visible.map((r) => r.id)).toEqual([BOB]);

    const deleted = await db.asUser(BOB, async () =>
      (await db.raw.query('delete from public.profile where id = $1 returning id', [ALICE])).rows,
    );
    expect(deleted).toEqual([]);
  });
});
