import { describe, it, expect } from 'vitest';
import { counterMonsterParams, guideBuildParams } from '../../../lib/data/static-params';
import { listTitles } from '../../../lib/data/registry';
import { getGuides } from '../../../lib/data/guides';
import { buildsForMonster } from '../../../lib/domain/guides/checkpoints';
import { guideBuildSlug, isGuideBuildParam } from '../../../lib/site/guide-slug';

// Feature 005 (FR-003): GitHub Pages only serves pages built in advance, so every guide link
// target must be in these lists, or that link 404s on the live site.
const bundles = listTitles()
  .map((t) => getGuides(t.id))
  .filter((b): b is NonNullable<typeof b> => b !== null);

describe('guideBuildParams', () => {
  const ids = guideBuildParams().map((p) => p.buildId);

  it('lists every guide build exactly once, by its URL slug', () => {
    const all = bundles.flatMap((b) => b.builds.map((x) => guideBuildSlug(x.id)));
    expect(all.length).toBeGreaterThan(0);
    expect(new Set(ids)).toEqual(new Set(all));
    expect(ids.length).toBe(new Set(ids).size);
  });

  it('has no two ids that differ only in case (each becomes a folder name)', () => {
    expect(new Set(ids.map((i) => i.toLowerCase())).size).toBe(ids.length);
  });

  it('uses only characters that are safe as-is in a folder name and a URL (no dots)', () => {
    expect(ids.filter((i) => !/^[A-Za-z0-9_-]+$/.test(i))).toEqual([]);
  });

  it('maps each slug back to exactly one build, and still accepts the raw id', () => {
    const builds = bundles.flatMap((b) => b.builds);
    for (const slug of ids)
      expect(builds.filter((x) => isGuideBuildParam(x.id, slug))).toHaveLength(1);
    const dotted = builds.find((x) => x.id.includes('.'));
    expect(dotted).toBeDefined();
    expect(isGuideBuildParam(dotted!.id, dotted!.id)).toBe(true);
    expect(guideBuildSlug(dotted!.id)).not.toContain('.');
  });

  it('covers every build a counter page links to', () => {
    const linked = bundles.flatMap((b) =>
      b.checkpoints
        .filter((c) => c.axis === 'counter' && c.targetMonster)
        .flatMap((c) => buildsForMonster(b, c.targetMonster!).map((x) => guideBuildSlug(x.id))),
    );
    expect(linked.filter((id) => !ids.includes(id))).toEqual([]);
  });
});

describe('counterMonsterParams', () => {
  const monsters = counterMonsterParams().map((p) => p.monster);

  it('lists every counter checkpoint target (the guide browser links to these)', () => {
    const linked = bundles.flatMap((b) =>
      b.checkpoints.filter((c) => c.axis === 'counter').map((c) => c.targetMonster),
    );
    expect(linked.length).toBeGreaterThan(0);
    expect(linked.filter((m) => !m || !monsters.includes(m))).toEqual([]);
  });

  it('also lists every monster with counter guidance, once each', () => {
    const guided = bundles.flatMap((b) => b.counterGuidance.map((g) => g.targetMonster));
    expect(guided.filter((m) => !monsters.includes(m))).toEqual([]);
    expect(monsters.length).toBe(new Set(monsters).size);
  });

  it('uses only URL- and folder-safe slugs', () => {
    expect(monsters.filter((m) => !/^[a-z0-9-]+$/.test(m))).toEqual([]);
  });
});
