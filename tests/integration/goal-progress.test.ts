import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createTestDb, first, ALICE, BOB, type TestDb } from './helpers/db';

/**
 * T031 (FR-012, FR-013, SC-004): goal progress persists, owner-scoped, across many
 * update/reopen cycles with no data loss — against the real schema via PGlite.
 */
describe('goal progress persistence + RLS', () => {
  let db: TestDb;
  let goalId: string;

  const SELECTION = JSON.stringify({ weapon: { id: 'mhw-weapon-1', decorations: [] }, armor: {}, charm: null });

  beforeAll(async () => {
    db = await createTestDb();
    await db.createUser(ALICE);
    await db.createUser(BOB);
    goalId = await db.asUser(ALICE, async () => {
      const res = await db.raw.query<{ id: string }>(
        `insert into public.goal (owner_id, title_id, name, selection) values ($1,'mh-world','G',$2::jsonb) returning id`,
        [ALICE, SELECTION],
      );
      return first(res.rows).id;
    });
  });

  afterAll(async () => {
    await db?.close();
  });

  it('persists collected/crafted/hunter_rank across 100 update+reopen cycles (SC-004)', async () => {
    for (let i = 1; i <= 100; i++) {
      await db.asUser(ALICE, () =>
        db.raw.query(
          `update public.goal
             set collected = $1::jsonb, crafted = $2::jsonb, hunter_rank = 'high'
           where id = $3 and owner_id = $4`,
          [JSON.stringify({ 'mhw-item-iron-ore': i }), JSON.stringify(['mhw-armor-10']), goalId, ALICE],
        ),
      );
      const row = await db.asUser(ALICE, async () =>
        first(
          (
            await db.raw.query<{ collected: Record<string, number>; crafted: string[]; hunter_rank: string }>(
              'select collected, crafted, hunter_rank from public.goal where id = $1',
              [goalId],
            )
          ).rows,
        ),
      );
      expect(row.collected).toEqual({ 'mhw-item-iron-ore': i });
      expect(row.crafted).toEqual(['mhw-armor-10']);
      expect(row.hunter_rank).toBe('high');
    }
  });

  it('does not let another user read or update the progress (FR-013)', async () => {
    const seen = await db.asUser(BOB, async () =>
      (await db.raw.query('select id from public.goal where id = $1', [goalId])).rows,
    );
    expect(seen).toEqual([]);
    const updated = await db.asUser(BOB, async () =>
      (await db.raw.query(`update public.goal set collected = '{"x":1}'::jsonb where id = $1 returning id`, [goalId])).rows,
    );
    expect(updated).toEqual([]);
  });
});
