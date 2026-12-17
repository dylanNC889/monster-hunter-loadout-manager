// Counter builds by monster (Feature 003, US5). Client component so the guides bundle
// stays in the code-split /guides chunk (FR-017, SC-006). Rendered by
// app/guides/counter/[monster]/page.tsx, which pre-builds one page per monster (Feature 005).
'use client';

import Link from 'next/link';
import { guideBuildSlug } from '../../lib/site/guide-slug';
import { DEFAULT_TITLE_ID } from '../../lib/data/registry';
import { getGuides } from '../../lib/data/guides';
import { buildsForMonster } from '../../lib/domain/guides/checkpoints';
import { CounterGuidancePanel } from './CounterGuidancePanel';

export function CounterMonsterView({ monster }: { monster: string }) {
  const bundle = getGuides(DEFAULT_TITLE_ID);
  const cp = bundle?.checkpoints.find((c) => c.axis === 'counter' && c.targetMonster === monster);
  const guidance = bundle?.counterGuidance.find((g) => g.targetMonster === monster);
  const builds = bundle ? buildsForMonster(bundle, monster) : [];
  const weaponName = (id: string) => bundle?.weapons.find((w) => w.id === id)?.name ?? id;

  if (!bundle || (!cp && !guidance)) {
    return (
      <section>
        <p>
          Unknown monster. <Link href="/guides">← Back to guides</Link>
        </p>
      </section>
    );
  }

  return (
    <section className="counter-page">
      <p>
        <Link href="/guides">← Guides</Link>
      </p>
      <h1>Countering {cp?.label ?? monster}</h1>

      {guidance ? (
        <CounterGuidancePanel g={guidance} />
      ) : (
        <p className="muted small">No counter guidance recorded for this monster.</p>
      )}

      <h2>Counter builds</h2>
      {builds.length > 0 ? (
        <ul className="build-cards">
          {builds.map((b) => (
            <li key={b.id} className="build-card">
              <Link href={`/guides/build/${guideBuildSlug(b.id)}`}>{b.name}</Link>{' '}
              <span className="muted small">· {weaponName(b.weaponId)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted small">
          No dedicated per-weapon build cards for this hunt — use your weapon&apos;s endgame meta
          set (browse by rank) with the counter guidance above. Charge Blade has explicit
          anti-monster builds in the curated data.
        </p>
      )}
    </section>
  );
}
