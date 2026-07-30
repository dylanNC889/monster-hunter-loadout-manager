import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createTestDb, seedLoadout, first, ALICE, BOB, type TestDb } from './helpers/db';

/** T045 (FR-018–021): share create / resolve / revoke, and the copy path. */
describe('share_link RLS + get_shared_loadout resolver', () => {
  let db: TestDb;
  let aliceLoadout: string;

  beforeAll(async () => {
    db = await createTestDb();
    await db.createUser(ALICE);
    await db.createUser(BOB);
    aliceLoadout = await seedLoadout(db, ALICE, "Alice's build", { weapon: 'w1' });
  });

  afterAll(async () => {
    await db?.close();
  });

  async function share(userId: string, loadoutId: string, token: string): Promise<void> {
    await db.asUser(userId, () =>
      db.raw.query(
        'insert into public.share_link (loadout_id, owner_id, token) values ($1, $2, $3)',
        [loadoutId, userId, token],
      ),
    );
  }

  async function resolveAsAnon(token: string) {
    return db.asAnon(async () =>
      (await db.raw.query('select * from public.get_shared_loadout($1)', [token])).rows,
    );
  }

  it('resolves an active share for an anonymous visitor (FR-019)', async () => {
    await share(ALICE, aliceLoadout, 'active-token');
    const rows = await resolveAsAnon('active-token');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ name: "Alice's build", title_id: 'mh-world' });
  });

  it('stops resolving once revoked (FR-020)', async () => {
    await db.asUser(ALICE, () =>
      db.raw.query('update public.share_link set is_active = false where token = $1', [
        'active-token',
      ]),
    );
    expect(await resolveAsAnon('active-token')).toEqual([]);
  });

  it('returns nothing for an unknown token', async () => {
    expect(await resolveAsAnon('no-such-token')).toEqual([]);
  });

  it('never exposes the share_link table itself to anonymous callers', async () => {
    const rows = await db.asAnon(async () =>
      (await db.raw.query('select token from public.share_link')).rows,
    );
    expect(rows).toEqual([]);
  });

  it('hides one user\'s share links from another (FR-018)', async () => {
    const rows = await db.asUser(BOB, async () =>
      (await db.raw.query('select token from public.share_link')).rows,
    );
    expect(rows).toEqual([]);
  });

  // Regression: a signed-in user could once insert a share_link pointing at a
  // loadout they do not own (FK checks bypass RLS), then read it back through the
  // SECURITY DEFINER resolver. Fixed in 0003_share_link_integrity.sql.
  it('refuses a share_link that points at a loadout the caller does not own', async () => {
    await expect(share(BOB, aliceLoadout, 'forged-token')).rejects.toThrow(/row-level security/i);
    expect(await resolveAsAnon('forged-token')).toEqual([]);
  });

  it('refuses re-pointing an owned share_link at someone else\'s loadout', async () => {
    const bobLoadout = await seedLoadout(db, BOB, "Bob's build");
    await share(BOB, bobLoadout, 'bob-token');

    await expect(
      db.asUser(BOB, () =>
        db.raw.query('update public.share_link set loadout_id = $1 where token = $2', [
          aliceLoadout,
          'bob-token',
        ]),
      ),
    ).rejects.toThrow(/row-level security/i);

    const rows = await resolveAsAnon('bob-token');
    expect(rows[0]).toMatchObject({ name: "Bob's build" });
  });

  it('resolver ignores a mismatched-owner row even if one exists (defense in depth)', async () => {
    // Written as the superuser, bypassing the INSERT policy entirely — this is
    // what a service-role bug would look like.
    await db.raw.query(
      'insert into public.share_link (loadout_id, owner_id, token) values ($1, $2, $3)',
      [aliceLoadout, BOB, 'mismatched-token'],
    );
    expect(await resolveAsAnon('mismatched-token')).toEqual([]);
  });

  it('lets a viewer copy a shared build into their own collection (FR-021)', async () => {
    await share(ALICE, aliceLoadout, 'copy-token');

    const copied = await db.asUser(BOB, async () => {
      const shared = first(
        (
          await db.raw.query<{
            title_id: string;
            data_version: string;
            name: string;
            selection: unknown;
          }>('select * from public.get_shared_loadout($1)', ['copy-token'])
        ).rows,
      );

      return first(
        (
          await db.raw.query<{ id: string; name: string; owner_id: string }>(
            `insert into public.loadout (owner_id, title_id, data_version, name, selection)
             values ($1, $2, $3, $4, $5::jsonb) returning id, name, owner_id`,
            [
              BOB,
              shared.title_id,
              shared.data_version,
              `${shared.name} (copied)`,
              JSON.stringify(shared.selection),
            ],
          )
        ).rows,
      );
    });

    expect(copied.owner_id).toBe(BOB);
    expect(copied.name).toBe("Alice's build (copied)");

    // The copy is Bob's; Alice's original is untouched and still hers.
    const aliceRows = await db.asUser(ALICE, async () =>
      (await db.raw.query('select id from public.loadout')).rows,
    );
    expect(aliceRows).toHaveLength(1);
  });

  it('cascades share_link deletion when its loadout is deleted', async () => {
    const id = await seedLoadout(db, ALICE, 'Ephemeral');
    await share(ALICE, id, 'ephemeral-token');
    await db.asUser(ALICE, () => db.raw.query('delete from public.loadout where id = $1', [id]));

    const { rows } = await db.raw.query('select token from public.share_link where token = $1', [
      'ephemeral-token',
    ]);
    expect(rows).toEqual([]);
  });
});
