'use client';

import type { Progression } from '../../lib/domain/planner/gating';

const RANK_LABEL: Record<string, string> = { low: 'Low Rank', high: 'High Rank', master: 'Master Rank' };

/** The ordered rank path toward a goal, with the next step and reached ranks
 *  highlighted (FR-011). */
export function ProgressionPath({ progression }: { progression: Progression }) {
  if (progression.steps.length === 0) return null;
  return (
    <section className="progression">
      <h2>Progression path</h2>
      <ol className="progression-steps">
        {progression.steps.map((s) => (
          <li key={s.rank} className={`${s.reached ? 'reached' : ''}${s.isNext ? ' next' : ''}`}>
            <span className="progression-rank">{RANK_LABEL[s.rank] ?? s.rank}</span>
            <span className="muted small">
              {' '}
              — unlocks {s.pieceCount} piece{s.pieceCount === 1 ? '' : 's'}
            </span>
            {s.reached ? (
              <span className="badge ok small"> Reached</span>
            ) : s.isNext ? (
              <span className="badge warn small"> Next</span>
            ) : null}
          </li>
        ))}
      </ol>
      {!progression.nextRank && (
        <p className="muted small">You can reach every piece in this build.</p>
      )}
    </section>
  );
}
