// Feature 005 (FR-003): the guide pages to build in advance. GitHub Pages can only serve pages
// that exist as files, so every guide link target must be listed here (tested).

import { listTitles } from './registry';
import { getGuides } from './guides';
import { guideBuildSlug } from '../site/guide-slug';

function allGuides() {
  return listTitles()
    .map((t) => getGuides(t.id))
    .filter((b): b is NonNullable<typeof b> => b !== null);
}

/** One entry per guide build, for /guides/build/[buildId], using the build's URL slug. */
export function guideBuildParams(): { buildId: string }[] {
  const ids = new Set(allGuides().flatMap((b) => b.builds.map((x) => guideBuildSlug(x.id))));
  return [...ids].map((buildId) => ({ buildId }));
}

/** One entry per monster with a counter checkpoint or counter guidance, for
 *  /guides/counter/[monster]. */
export function counterMonsterParams(): { monster: string }[] {
  const monsters = new Set<string>();
  for (const b of allGuides()) {
    for (const c of b.checkpoints)
      if (c.axis === 'counter' && c.targetMonster) monsters.add(c.targetMonster);
    for (const g of b.counterGuidance) monsters.add(g.targetMonster);
  }
  return [...monsters].map((monster) => ({ monster }));
}
