'use client';

import type { ProgressSummary } from '../../lib/domain/planner/progress';

/** Acquisition checklist (FR-012): mark materials collected and pieces crafted, with
 *  a completion meter and ready-to-craft flags. */
export function Checklist({
  summary,
  gearName,
  onSetMaterialQty,
  onToggleCraft,
}: {
  summary: ProgressSummary;
  gearName: (gearId: string) => string;
  onSetMaterialQty: (itemId: string, qty: number) => void;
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
      <p className="muted small">Drag to record how many you have — partial counts are fine.</p>
      <ul className="checklist-mats">
        {summary.materials.map((m) => (
          <li key={m.itemId} className={m.done ? 'done' : ''}>
            <label>
              <span className="mat-name">{m.name}</span>
              <input
                type="range"
                min={0}
                max={m.required}
                step={1}
                value={m.collected}
                onChange={(e) => onSetMaterialQty(m.itemId, Number(e.target.value))}
                aria-label={`${m.name} collected, ${m.collected} of ${m.required}`}
              />
              <span className="muted small mat-count">
                {m.collected}/{m.required}
                {m.done ? ' ✓' : ''}
              </span>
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
