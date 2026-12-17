'use client';

import { useMemo, useState } from 'react';
import { guideBuildSlug } from '../../lib/site/guide-slug';
import Link from 'next/link';
import { DEFAULT_TITLE_ID } from '../../lib/data/registry';
import { getGuides } from '../../lib/data/guides';
import {
  weaponBuildsByCheckpoint,
  weaponsWithBuilds,
  checkpointsForAxis,
  buildsForMonster,
} from '../../lib/domain/guides/checkpoints';
import type { CheckpointAxis } from '../../lib/domain/guides/types';
import { CounterGuidancePanel } from './CounterGuidancePanel';

const AXES: { id: CheckpointAxis; label: string }[] = [
  { id: 'rank', label: 'Rank / star' },
  { id: 'story', label: 'Story milestone' },
  { id: 'counter', label: 'Target monster' },
];

/** US1: browse a weapon's curated builds along a chosen checkpoint axis, gaps shown. */
export function GuideBrowser() {
  const bundle = getGuides(DEFAULT_TITLE_ID);
  const withBuilds = useMemo(
    () => (bundle ? weaponsWithBuilds(bundle) : new Set<string>()),
    [bundle],
  );
  const weapons = useMemo(
    () => (bundle ? bundle.weapons.filter((w) => withBuilds.has(w.id)) : []),
    [bundle, withBuilds],
  );
  const [weaponId, setWeaponId] = useState(() => weapons[0]?.id ?? '');
  const [axis, setAxis] = useState<CheckpointAxis>('rank');

  if (!bundle) return <p>No guides available for this title yet.</p>;

  const groups = weaponId ? weaponBuildsByCheckpoint(bundle, weaponId, axis) : [];
  const counterMonsters = axis === 'counter' ? checkpointsForAxis(bundle, 'counter') : [];

  return (
    <div className="guide-browser">
      <div className="guide-controls">
        <label>
          Weapon{' '}
          <select
            value={weaponId}
            onChange={(e) => setWeaponId(e.target.value)}
            aria-label="Weapon"
          >
            {weapons.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>
        </label>
        <fieldset className="axis-toggle">
          <legend className="muted small">Progression axis</legend>
          {AXES.map((a) => (
            <label key={a.id}>
              <input
                type="radio"
                name="axis"
                value={a.id}
                checked={axis === a.id}
                onChange={() => setAxis(a.id)}
              />{' '}
              {a.label}
            </label>
          ))}
        </fieldset>
      </div>

      {axis === 'counter' ? (
        // Counter axis: per target monster, the counter guidance (how to fight it) plus any
        // weapon-specific anti-builds. Most monsters carry guidance only (FR-009).
        <ul className="guide-checkpoints">
          {counterMonsters.map((cp) => {
            const guidance = bundle.counterGuidance.find(
              (g) => g.targetMonster === cp.targetMonster,
            );
            const builds = buildsForMonster(bundle, cp.targetMonster ?? '').filter(
              (b) => b.weaponId === weaponId,
            );
            return (
              <li key={cp.id} className="guide-group">
                <h3>
                  <Link href={`/guides/counter/${cp.targetMonster}`}>{cp.label}</Link>
                </h3>
                {guidance ? <CounterGuidancePanel g={guidance} /> : null}
                {builds.length > 0 ? <BuildCards builds={builds} /> : null}
                {!guidance && builds.length === 0 ? (
                  <p className="muted small gap">No counter data for this weapon.</p>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        // US6: an ordered progression path — numbered steps, earliest → endgame, each
        // pointing at what comes next.
        <ol className="guide-checkpoints progression-path">
          {groups.length === 0 && (
            <li className="muted small">No curated builds on this axis yet.</li>
          )}
          {groups.map((g, i) => (
            <li key={g.checkpoint.id} className="guide-group">
              <h3>
                <span className="step-num">Step {i + 1}</span> {g.checkpoint.label}
              </h3>
              {g.builds.length === 0 ? (
                <p className="muted small gap">No curated build at this checkpoint.</p>
              ) : (
                <BuildCards builds={g.builds} />
              )}
              <p className="next-step muted small">
                {i < groups.length - 1
                  ? `next → ${groups[i + 1]!.checkpoint.label}`
                  : 'endgame — the top of this path.'}
              </p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function BuildCards({ builds }: { builds: { id: string; name: string; fidelity: string }[] }) {
  return (
    <ul className="build-cards">
      {builds.map((b) => (
        <li key={b.id} className="build-card">
          <Link href={`/guides/build/${guideBuildSlug(b.id)}`}>{b.name}</Link>{' '}
          {b.fidelity === 'partial' ? <span className="badge small">set + skills</span> : null}
        </li>
      ))}
    </ul>
  );
}
