'use client';

import { useState } from 'react';
import { isGuideBuildParam } from '../../lib/site/guide-slug';
import Link from 'next/link';
import { DEFAULT_TITLE_ID, getGameIndex } from '../../lib/data/registry';
import { getGuides } from '../../lib/data/guides';
import { encodeBuild } from '../../lib/share/encode';
import { createGoal } from '../../lib/local/goal-store';
import { guideBuildToSelection } from '../../lib/domain/guides/to-loadout';
import { ARMOR_SLOTS } from '../../lib/domain/types';
import type { GameIndex, SkillGrant } from '../../lib/domain/types';
import type { GearRef } from '../../lib/domain/guides/types';

/** US2: full details of one recommended build — gear, decorations (with the skills each
 *  jewel grants), skills, set bonuses, checkpoints, fidelity, and source attribution.
 *  Descriptive detail (weapon stats, per-piece innate skills, jewel→skill) is derived
 *  from the resolved gamedata entity, so it's complete for all resolved gear. Full vs
 *  partial is shown honestly (FR-006); unresolved gear is flagged, not hidden (FR-015). */
export function BuildDetail({ buildId }: { buildId: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  const bundle = getGuides(DEFAULT_TITLE_ID);
  const idx = getGameIndex(DEFAULT_TITLE_ID);
  const build = bundle?.builds.find((b) => isGuideBuildParam(b.id, buildId));

  if (!bundle || !build || !idx) {
    return (
      <p>
        Build not found. <Link href="/guides">← Back to guides</Link>
      </p>
    );
  }

  const grantsText = (grants: SkillGrant[] | undefined, i: GameIndex): string =>
    (grants ?? []).map((g) => `${i.skill.get(g.skillId)?.name ?? g.skillId} ${g.level}`).join(', ');
  // A decoration shown with the skill(s) it grants, so jewel names aren't a mystery.
  const decoText = (refId: string | undefined, fallback: string): string => {
    const d = refId ? idx.decoration.get(refId) : undefined;
    if (!d) return fallback;
    const skills = d.skills.map((g) => idx.skill.get(g.skillId)?.name ?? g.skillId).join('/');
    return skills ? `${d.name} → ${skills}` : d.name;
  };
  const decoList = (decos: { refId?: string; name: string }[] | undefined) =>
    decos && decos.length > 0 ? decos.map((dd) => decoText(dd.refId, dd.name)).join(', ') : '';

  const checkpoints = build.checkpointIds
    .map((id) => bundle.checkpoints.find((c) => c.id === id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));
  const uncertain = new Set(build.attribution.uncertainFields ?? []);
  const flag = (field: string) =>
    uncertain.has(field) ? <span className="muted small"> (uncertain)</span> : null;

  const w = build.weapon.refId ? idx.weapon.get(build.weapon.refId) : undefined;
  const weaponName = (ref: GearRef) => (ref.refId && idx.weapon.get(ref.refId)?.name) || ref.label;

  // Hand-offs (US3/US4): a builder draft / a planner goal, from a copy of this build.
  const { selection, incomplete } = guideBuildToSelection(build, idx);
  const goalName = `${build.name} (goal)`;
  const titleId = bundle.title.id;
  const dataVersion = bundle.title.dataVersion;
  function setAsGoal() {
    createGoal(window.localStorage, { name: goalName, titleId, dataVersion, selection });
    setMsg('Set as a goal — open the Planner to see what it takes to make it.');
  }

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
          {build.fidelity === 'full'
            ? 'full build (gear + decorations)'
            : 'set + skills (no per-slot decorations)'}
        </span>
      </p>

      <div className="build-actions">
        <Link className="btn" href={`/build?b=${encodeBuild(bundle.title.id, selection)}`}>
          Open in builder
        </Link>{' '}
        <button type="button" onClick={setAsGoal}>
          Set as goal
        </button>
        {incomplete ? (
          <span className="muted small">
            {' '}
            · some referenced gear isn’t in the data and was left out
          </span>
        ) : null}
      </div>
      {msg && (
        <p className="badge ok save-msg" role="status">
          {msg}
        </p>
      )}

      <h2>Gear</h2>
      <ul className="build-gear">
        <li>
          <strong>Weapon:</strong> {weaponName(build.weapon)}
          {w?.element ? <span className="badge small"> {w.element}</span> : null}
          {build.weapon.unresolved && !build.weapon.swappableElement ? (
            <span className="badge small warn"> not in data</span>
          ) : null}
          {w ? (
            <span className="muted small">
              {typeof w.attack === 'number' ? ` · Raw ${w.attack}` : ''}
              {typeof w.affinity === 'number' ? ` · ${w.affinity}% affinity` : ''}
            </span>
          ) : null}
          {build.weapon.swappableElement ? (
            <span className="muted small">
              {' '}
              · element swappable ({build.weapon.swappableElement})
            </span>
          ) : null}
          {decoList(build.weapon.decorations) ? (
            <span className="muted small"> — {decoList(build.weapon.decorations)}</span>
          ) : null}
          {build.weapon.augments ? (
            <div className="muted small">{build.weapon.augments}</div>
          ) : null}
        </li>
        {ARMOR_SLOTS.map((slot) => {
          const a = build.armor.find((x) => x.slot === slot);
          if (!a) return null;
          const piece = a.refId ? idx.armor.get(a.refId) : undefined;
          const innate = piece ? grantsText(piece.skills, idx) : a.pieceSkills;
          return (
            <li key={slot}>
              <strong style={{ textTransform: 'capitalize' }}>{slot}:</strong>{' '}
              {piece?.name ?? a.label}
              {a.unresolved ? <span className="badge small warn"> not in data</span> : null}
              {innate ? <span className="muted small"> ({innate})</span> : null}
              {decoList(a.decorations) ? (
                <span className="muted small"> — {decoList(a.decorations)}</span>
              ) : null}
            </li>
          );
        })}
        {build.charm ? (
          <li>
            <strong>Charm:</strong>{' '}
            {(build.charm.refId && idx.charm.get(build.charm.refId)?.name) || build.charm.label}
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
