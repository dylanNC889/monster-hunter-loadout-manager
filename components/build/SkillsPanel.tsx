'use client';

import type { BuildResult } from '../../lib/domain/types';

/** Live results panel: computed skills (with cap/wasted), active set bonuses,
 *  and any validation issues. Updates on every selection change. */
export function SkillsPanel({ build }: { build: BuildResult }) {
  const { skills, bonuses, validation } = build;
  return (
    <aside className="panel" aria-live="polite">
      <h2>Skills</h2>
      {skills.length === 0 ? (
        <p className="muted">No skills yet — add some gear.</p>
      ) : (
        <ul className="skills">
          {skills.map((s) => (
            <li key={s.skillId}>
              <span className="skill-name">{s.name}</span>
              <span className="skill-level">
                Lv {s.level}/{s.maxLevel}
              </span>
              {s.wasted > 0 && <span className="badge warn">+{s.wasted} wasted</span>}
            </li>
          ))}
        </ul>
      )}

      <h2>Set Bonuses</h2>
      {bonuses.length === 0 ? (
        <p className="muted">None active</p>
      ) : (
        <ul className="bonuses">
          {bonuses.map((b) => (
            <li key={b.bonusId}>
              <span className="skill-name">{b.name}</span>
              <span className="badge ok">{b.piecesEquipped} pcs</span>
            </li>
          ))}
        </ul>
      )}

      <h2>Validation</h2>
      {validation.valid ? (
        <p className="badge ok">Build is valid</p>
      ) : (
        <ul className="errors">
          {validation.errors.map((e, i) => (
            <li key={i}>
              <code>{e.location}</code> — {e.message}
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
