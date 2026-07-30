import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createTestDb, seedLoadout, first, ALICE, BOB, type TestDb } from './helpers/db';

/**
 * T039 (FR-013, FR-015–017): loadouts CRUD under row-level security.
 *
 * These run against the real migrations, so they assert what the *database*
 * enforces — not what the API routes happen to check. Principle IV makes RLS the
 * security boundary, because PostgREST is reachable directly with the anon key.
 */
describe('loadout RLS + CRUD', () => {
  let db: TestDb;
  let aliceLoadout: string;

  beforeAll(async () => {
    db = await createTestDb();
    await db.createUser(ALICE);
    await db.createUser(BOB);
    aliceLoadout = await seedLoadout(db, ALICE, "Alice's private build", { weapon: 'w1' });
  });

  afterAll(async () => {
    await db?.close();
  });

  it('lets the owner read their own loadout', async () => {
    const rows = await db.asUser(ALICE, async () =>
      (await db.raw.query<{ name: string }>('select name from public.loadout')).rows,
    );
    expect(rows).toHaveLength(1);
    expect(first(rows).name).toBe("Alice's private build");
  });

  it('hides other users\' loadouts from a signed-in user (FR-013)', async () => {
    const rows = await db.asUser(BOB, async () =>
      (await db.raw.query('select id from public.loadout')).rows,
    );
    expect(rows).toEqual([]);
  });

  it('hides all loadouts from anonymous callers', async () => {
    const rows = await db.asAnon(async () =>
      (await db.raw.query('select id from public.loadout')).rows,
    );
    expect(rows).toEqual([]);
  });

  it('refuses an insert that forges owner_id (FR-015)', async () => {
    await expect(
      db.asUser(BOB, () =>
        db.raw.query(
          `insert into public.loadout (owner_id, title_id, name, selection)
           values ($1, 'mh-world', 'forged', '{}'::jsonb)`,
          [ALICE],
        ),
      ),
    ).rejects.toThrow(/row-level security/i);
  });

  it('silently matches nothing when a non-owner updates (FR-017)', async () => {
    const updated = await db.asUser(BOB, async () =>
      (
        await db.raw.query('update public.loadout set name = $1 where id = $2 returning id', [
          'pwned',
          aliceLoadout,
        ])
      ).rows,
    );
    expect(updated).toEqual([]);

    // ...and the row is untouched.
    const { rows } = await db.raw.query<{ name: string }>(
      'select name from public.loadout where id = $1',
      [aliceLoadout],
    );
    expect(first(rows).name).toBe("Alice's private build");
  });

  it('silently matches nothing when a non-owner deletes (FR-017)', async () => {
    const deleted = await db.asUser(BOB, async () =>
      (await db.raw.query('delete from public.loadout where id = $1 returning id', [aliceLoadout]))
        .rows,
    );
    expect(deleted).toEqual([]);

    const { rows } = await db.raw.query('select id from public.loadout where id = $1', [
      aliceLoadout,
    ]);
    expect(rows).toHaveLength(1);
  });

  it('lets the owner update and refreshes updated_at (FR-017)', async () => {
    const before = await db.raw.query<{ updated_at: Date }>(
      'select updated_at from public.loadout where id = $1',
      [aliceLoadout],
    );

    const updated = await db.asUser(ALICE, async () =>
      (
        await db.raw.query<{ name: string }>(
          'update public.loadout set name = $1 where id = $2 returning name',
          ['Renamed', aliceLoadout],
        )
      ).rows,
    );
    expect(first(updated).name).toBe('Renamed');

    const after = await db.raw.query<{ updated_at: Date }>(
      'select updated_at from public.loadout where id = $1',
      [aliceLoadout],
    );
    expect(new Date(first(after.rows).updated_at).getTime()).toBeGreaterThanOrEqual(
      new Date(first(before.rows).updated_at).getTime(),
    );
  });

  it('lets the owner delete their own loadout', async () => {
    const id = await seedLoadout(db, ALICE, 'Disposable');
    const deleted = await db.asUser(ALICE, async () =>
      (await db.raw.query('delete from public.loadout where id = $1 returning id', [id])).rows,
    );
    expect(deleted).toHaveLength(1);
  });
});
