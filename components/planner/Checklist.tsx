'use client';

import type { ProgressSummary } from '../../lib/domain/planner/progress';

/** Acquisition checklist (FR-012): mark materials collected and pieces crafted, with
 *  a completion meter and ready-to-craft flags. */
export function Checklist({
  summary,
  gearName,
  onToggleMaterial,
  onToggleCraft,
}: {
  summary: ProgressSummary;
  gearName: (gearId: string) => string;
  onToggleMaterial: (itemId: string, done: boolean) => void;
  onToggleCraft: (gearId: string, crafted: boolean) => void;
}) {
  if (summary.totalRequired === 0) return null;

  return (
    <section className="checklist">
      <h2>Progress</h2>
      <div
        className="progress-meter"
        role="progressbar"
        aria-valuenow={summary.percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Materials collected"
      >
        <div className="progress-fill" style={{ width: `${summary.percent}%` }} />
      </div>
      <p className="muted small">
        {summary.percent}% · {summary.totalCollected}/{summary.totalRequired} materials
        {summary.complete ? ' · everything is ready to craft!' : ''}
      </p>

      <h3>Materials</h3>
      <ul className="checklist-mats">
        {summary.materials.map((m) => (
          <li key={m.itemId} className={m.done ? 'done' : ''}>
            <label>
              <input
                type="checkbox"
                checked={m.done}
                onChange={(e) => onToggleMaterial(m.itemId, e.target.checked)}
              />{' '}
              {m.name} <span className="muted small">{m.collected}/{m.required}</span>
            </label>
          </li>
        ))}
      </ul>

      <h3>Pieces</h3>
      <ul className="checklist-pieces">
        {summary.pieces.map((p) => (
          <li key={p.gearId}>
            <label>
              <input
                type="checkbox"
                checked={p.crafted}
                onChange={(e) => onToggleCraft(p.gearId, e.target.checked)}
              />{' '}
              {gearName(p.gearId)}
            </label>
            {p.ready && !p.crafted ? <span className="badge ok small"> Ready to craft</span> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
