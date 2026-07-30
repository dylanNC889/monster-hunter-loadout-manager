import type { CounterGuidance } from '../../lib/domain/guides/types';

/** Gearless counter template for a hard monster — element/resist/mantles/skills/mechanic.
 *  Distinct from a concrete GuideBuild (FR-009). */
export function CounterGuidancePanel({ g }: { g: CounterGuidance }) {
  return (
    <div className="counter-guidance">
      <p className="badge small">counter guidance</p>
      <dl className="counter-grid">
        <dt>Bring</dt>
        <dd>
          {g.bringElement.map((e) => e.element).join(' / ')}
          {g.bringElement.some((e) => e.swappable) ? <span className="muted small"> (swap to the matchup)</span> : null}
        </dd>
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
