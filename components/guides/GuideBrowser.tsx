'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { DEFAULT_TITLE_ID } from '../../lib/data/registry';
import { getGuides } from '../../lib/data/guides';
import {
  weaponBuildsByCheckpoint,
  weaponsWithBuilds,
  checkpointsForAxis,
  buildsForMonster,
} from '../../lib/domain/guides/checkpoints';
import type { CheckpointAxis, CounterGuidance } from '../../lib/domain/guides/types';

const AXES: { id: CheckpointAxis; label: string }[] = [
  { id: 'rank', label: 'Rank / star' },
  { id: 'story', label: 'Story milestone' },
  { id: 'counter', label: 'Target monster' },
];

/** US1: browse a weapon's curated builds along a chosen checkpoint axis, gaps shown. */
export function GuideBrowser() {
  const bundle = getGuides(DEFAULT_TITLE_ID);
  const withBuilds = useMemo(() => (bundle ? weaponsWithBuilds(bundle) : new Set<string>()), [bundle]);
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
          <select value={weaponId} onChange={(e) => setWeaponId(e.target.value)} aria-label="Weapon">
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
            const guidance = bundle.counterGuidance.find((g) => g.targetMonster === cp.targetMonster);
            const builds = buildsForMonster(bundle, cp.targetMonster ?? '').filter(
              (b) => b.weaponId === weaponId,
            );
            return (
              <li key={cp.id} className="guide-group">
                <h3>{cp.label}</h3>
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
        <ul className="guide-checkpoints">
          {groups.length === 0 && <li className="muted small">No curated builds on this axis yet.</li>}
          {groups.map((g) => (
            <li key={g.checkpoint.id} className="guide-group">
              <h3>{g.checkpoint.label}</h3>
              {g.builds.length === 0 ? (
                <p className="muted small gap">No curated build at this checkpoint.</p>
              ) : (
                <BuildCards builds={g.builds} />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function CounterGuidancePanel({ g }: { g: CounterGuidance }) {
  return (
    <div className="counter-guidance">
      <p className="badge small">counter guidance</p>
      <dl className="counter-grid">
        <dt>Bring</dt>
        <dd>{g.bringElement.map((e) => e.element).join(' / ')}</dd>
        {g.resist ? (
          <>
            <dt>Resist</dt>
            <dd>{g.resist.notes ?? [...(g.resist.elements ?? []), ...(g.resist.blights ?? [])].join(', ')}</dd>
          </>
        ) : null}
        {g.mantles && g.mantles.length ? (
          <>
            <dt>Mantles</dt>
            <dd>{g.mantles.join(', ')}</dd>
          </>
        ) : null}
        {g.keySkills && g.keySkills.length ? (
          <>
            <dt>Key skills</dt>
            <dd>{g.keySkills.map((s) => (s.level ? `${s.name} ${s.level}` : s.name)).join(', ')}</dd>
          </>
        ) : null}
        {g.mechanic ? (
          <>
            <dt>Must-do</dt>
            <dd>{g.mechanic}</dd>
          </>
        ) : null}
      </dl>
      <p className="muted small">Source: {g.attribution.source}</p>
    </div>
  );
}

function BuildCards({ builds }: { builds: { id: string; name: string; fidelity: string }[] }) {
  return (
    <ul className="build-cards">
      {builds.map((b) => (
        <li key={b.id} className="build-card">
          <Link href={`/guides/build/${b.id}`}>{b.name}</Link>{' '}
          {b.fidelity === 'partial' ? <span className="badge small">set + skills</span> : null}
        </li>
      ))}
    </ul>
  );
}
