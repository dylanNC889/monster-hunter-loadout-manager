'use client';

import Link from 'next/link';
import { DEFAULT_TITLE_ID, getGameIndex } from '../../lib/data/registry';
import { getGuides } from '../../lib/data/guides';
import { ARMOR_SLOTS } from '../../lib/domain/types';
import type { GuideBuild, GearRef } from '../../lib/domain/guides/types';

/** US2: full details of one recommended build — gear, decorations, skills, set
 *  bonuses, checkpoints, fidelity, and source attribution. Full vs partial is shown
 *  honestly (FR-006); unresolved gear is flagged, not hidden (FR-015). */
export function BuildDetail({ buildId }: { buildId: string }) {
  const bundle = getGuides(DEFAULT_TITLE_ID);
  const idx = getGameIndex(DEFAULT_TITLE_ID);
  const build = bundle?.builds.find((b) => b.id === buildId);

  if (!bundle || !build) {
    return (
      <p>
        Build not found. <Link href="/guides">← Back to guides</Link>
      </p>
    );
  }

  const gearName = (kind: 'weapon' | 'armor' | 'charm', ref: GearRef): string => {
    if (!ref.refId || !idx) return ref.label;
    const m = kind === 'weapon' ? idx.weapon : kind === 'charm' ? idx.charm : idx.armor;
    return m.get(ref.refId)?.name ?? ref.label;
  };
  const decoName = (refId: string | undefined, fallback: string): string =>
    (refId && idx?.decoration.get(refId)?.name) || fallback;

  const checkpoints = build.checkpointIds
    .map((id) => bundle.checkpoints.find((c) => c.id === id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));
  const uncertain = new Set(build.attribution.uncertainFields ?? []);
  const flag = (field: string) => (uncertain.has(field) ? <span className="muted small"> (uncertain)</span> : null);

  return (
    <article className="build-detail">
      <p>
        <Link href="/guides">← Guides</Link>
      </p>
      <h1>{build.name}</h1>

      <p className="build-meta">
        {checkpoints.map((c) => (
          <span key={c.id} className="badge small">
            {c.label}
          </span>
        ))}{' '}
        <span className={`badge small ${build.fidelity === 'full' ? 'ok' : ''}`}>
          {build.fidelity === 'full' ? 'full build (gear + decorations)' : 'set + skills (no per-slot decorations)'}
        </span>
      </p>

      <h2>Gear</h2>
      <ul className="build-gear">
        <li>
          <strong>Weapon:</strong> {gearName('weapon', build.weapon)}
          {build.weapon.element ? <span className="badge small"> {build.weapon.element}</span> : null}
          {build.weapon.unresolved ? <span className="badge small warn"> not in data</span> : null}
          {typeof build.weapon.attack === 'number' || typeof build.weapon.affinity === 'number' ? (
            <span className="muted small">
              {' '}
              ·{typeof build.weapon.attack === 'number' ? ` Raw ${build.weapon.attack}` : ''}
              {typeof build.weapon.affinity === 'number' ? ` ${build.weapon.affinity}% affinity` : ''}
            </span>
          ) : null}
          {build.weapon.swappableElement ? (
            <span className="muted small"> · element swappable ({build.weapon.swappableElement})</span>
          ) : null}
          {build.weapon.decorations && build.weapon.decorations.length > 0 ? (
            <span className="muted small"> — {build.weapon.decorations.map((d) => decoName(d.refId, d.name)).join(', ')}</span>
          ) : null}
          {build.weapon.augments ? <div className="muted small">{build.weapon.augments}</div> : null}
        </li>
        {ARMOR_SLOTS.map((slot) => {
          const a = build.armor.find((x) => x.slot === slot);
          if (!a) return null;
          return (
            <li key={slot}>
              <strong style={{ textTransform: 'capitalize' }}>{slot}:</strong> {gearName('armor', a)}
              {a.unresolved ? <span className="badge small warn"> not in data</span> : null}
              {a.pieceSkills ? <span className="muted small"> ({a.pieceSkills})</span> : null}
              {a.decorations && a.decorations.length > 0 ? (
                <span className="muted small">
                  {' '}
                  — {a.decorations.map((d) => decoName(d.refId, d.name)).join(', ')}
                </span>
              ) : null}
            </li>
          );
        })}
        {build.charm ? (
          <li>
            <strong>Charm:</strong> {gearName('charm', build.charm)}
            {build.charm.unresolved ? <span className="badge small warn"> not in data</span> : null}
          </li>
        ) : null}
      </ul>

      {build.skills.length > 0 && (
        <>
          <h2>Skills {flag('skills')}</h2>
          <ul className="build-skills">
            {build.skills.map((s, i) => (
              <li key={i}>
                {s.name} {s.level}
              </li>
            ))}
          </ul>
        </>
      )}

      {build.setBonuses && build.setBonuses.length > 0 && (
        <>
          <h2>Set bonuses</h2>
          <ul>
            {build.setBonuses.map((b, i) => (
              <li key={i}>
                {b.name}
                {b.active ? <span className="badge ok small"> active</span> : null}
              </li>
            ))}
          </ul>
        </>
      )}

      {build.notes && <p className="muted small">{build.notes}</p>}

      <p className="muted small">
        Source: {build.attribution.source}
        {build.attribution.url ? (
          <>
            {' '}
            (<a href={build.attribution.url}>link</a>)
          </>
        ) : null}{' '}
        · {bundle.title.name} {bundle.title.dataVersion}. Game data © Capcom.
      </p>
    </article>
  );
}
