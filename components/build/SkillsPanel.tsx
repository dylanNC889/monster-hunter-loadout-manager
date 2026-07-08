'use client';

import type { BuildResult } from '../../lib/domain/types';
import type { SkillSource } from '../../lib/domain/explain';

interface SkillsPanelProps {
  build: BuildResult;
  /** Optional per-skill source breakdown (from explainSkills); makes rows expandable. */
  sources?: Record<string, SkillSource[]>;
}

/** Live results panel: computed skills (with cap/wasted + optional source
 *  breakdown), active set bonuses, and any validation issues. */
export function SkillsPanel({ build, sources }: SkillsPanelProps) {
  const { skills, bonuses, validation } = build;

  return (
    <aside className="panel" aria-live="polite">
      <h2>Skills</h2>
      {skills.length === 0 ? (
        <p className="muted">No skills yet — add some gear.</p>
      ) : (
        <ul className="skills">
          {skills.map((s) => {
            const src = sources?.[s.skillId];
            const level = (
              <>
                <span className="skill-name">{s.name}</span>
                <span className="skill-level">
                  Lv {s.level}/{s.maxLevel}
                </span>
                {s.wasted > 0 && <span className="badge warn">+{s.wasted} wasted</span>}
              </>
            );
            return (
              <li key={s.skillId}>
                {src && src.length > 0 ? (
                  <details className="skill-detail">
                    <summary>{level}</summary>
                    <ul className="sources">
                      {src.map((c, i) => (
                        <li key={i}>
                          <span>{c.source}</span>
                          <span className="muted">+{c.level}</span>
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : (
                  level
                )}
              </li>
            );
          })}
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
