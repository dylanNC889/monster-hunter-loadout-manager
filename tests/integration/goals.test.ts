import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createTestDb, first, ALICE, BOB, type TestDb } from './helpers/db';

/**
 * T009 (FR-001, FR-003, FR-013): goal CRUD under row-level security. Runs the real
 * migrations (incl. 0004_goals.sql) against PGlite, so goals are private and
 * owner-scoped as the database enforces — not as an API route happens to check.
 */
describe('goal RLS + CRUD', () => {
  let db: TestDb;
  let aliceGoal: string;

  const SELECTION = JSON.stringify({ weapon: { id: 'mhw-weapon-1', decorations: [] }, armor: {}, charm: null });

  async function createGoal(userId: string, name: string): Promise<string> {
    return db.asUser(userId, async () => {
      const res = await db.raw.query<{ id: string }>(
        `insert into public.goal (owner_id, title_id, data_version, name, selection)
         values ($1, 'mh-world', 'v1', $2, $3::jsonb) returning id`,
        [userId, name, SELECTION],
      );
      return first(res.rows).id;
    });
  }

  beforeAll(async () => {
    db = await createTestDb();
    await db.createUser(ALICE);
    await db.createUser(BOB);
    aliceGoal = await createGoal(ALICE, "Alice's goal");
  });

  afterAll(async () => {
    await db?.close();
  });

  it('lets the owner read their own goal, with default empty progress', async () => {
    const rows = await db.asUser(ALICE, async () =>
      (await db.raw.query<{ name: string; collected: unknown; crafted: unknown }>('select name, collected, crafted from public.goal')).rows,
    );
    expect(rows).toHaveLength(1);
    expect(first(rows).name).toBe("Alice's goal");
    expect(first(rows).collected).toEqual({});
    expect(first(rows).crafted).toEqual([]);
  });

  it('hides one user\'s goals from another (FR-013)', async () => {
    const rows = await db.asUser(BOB, async () => (await db.raw.query('select id from public.goal')).rows);
    expect(rows).toEqual([]);
  });

  it('hides all goals from anonymous callers', async () => {
    const rows = await db.asAnon(async () => (await db.raw.query('select id from public.goal')).rows);
    expect(rows).toEqual([]);
  });

  it('refuses an insert that forges owner_id', async () => {
    await expect(
      db.asUser(BOB, () =>
        db.raw.query(
          `insert into public.goal (owner_id, title_id, name, selection)
           values ($1, 'mh-world', 'forged', '{}'::jsonb)`,
          [ALICE],
        ),
      ),
    ).rejects.toThrow(/row-level security/i);
  });

  it('silently matches nothing when a non-owner updates or deletes', async () => {
    const updated = await db.asUser(BOB, async () =>
      (await db.raw.query('update public.goal set name = $1 where id = $2 returning id', ['pwned', aliceGoal])).rows,
    );
    expect(updated).toEqual([]);
    const deleted = await db.asUser(BOB, async () =>
      (await db.raw.query('delete from public.goal where id = $1 returning id', [aliceGoal])).rows,
    );
    expect(deleted).toEqual([]);
    const { rows } = await db.raw.query<{ name: string }>('select name from public.goal where id = $1', [aliceGoal]);
    expect(first(rows).name).toBe("Alice's goal");
  });

  it('lets the owner update progress and bumps updated_at', async () => {
    const before = await db.raw.query<{ updated_at: Date }>('select updated_at from public.goal where id = $1', [aliceGoal]);
    const updated = await db.asUser(ALICE, async () =>
      (
        await db.raw.query<{ collected: Record<string, number> }>(
          `update public.goal set collected = $1::jsonb, hunter_rank = 'high'
           where id = $2 returning collected`,
          [JSON.stringify({ 'mhw-item-iron-ore': 3 }), aliceGoal],
        )
      ).rows,
    );
    expect(first(updated).collected).toEqual({ 'mhw-item-iron-ore': 3 });
    const after = await db.raw.query<{ updated_at: Date }>('select updated_at from public.goal where id = $1', [aliceGoal]);
    expect(new Date(first(after.rows).updated_at).getTime()).toBeGreaterThanOrEqual(
      new Date(first(before.rows).updated_at).getTime(),
    );
  });

  it('cascades goals when the account is deleted (FR-013)', async () => {
    await createGoal(BOB, "Bob's goal");
    await db.raw.query('delete from auth.users where id = $1', [BOB]);
    const { rows } = await db.raw.query<{ n: string }>('select count(*)::text as n from public.goal');
    // Only Alice's goal remains.
    expect(first(rows).n).toBe('1');
  });
});
