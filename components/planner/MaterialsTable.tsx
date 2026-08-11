'use client';

import type { PieceRequirement } from '../../lib/domain/planner/requirements';
import type { MaterialWithSources } from '../../lib/domain/planner/sources';
import type { GoalGating } from '../../lib/domain/planner/gating';
import type { ItemSource } from '../../lib/domain/planner/types';

const RANK_LABEL: Record<string, string> = { low: 'LR', high: 'HR', master: 'MR' };
const rankLabel = (r: string) => RANK_LABEL[r] ?? r;

/** A source as a one-line string: "Bazelgeuse · HR Wound Back (69%)". */
function describeSource(s: ItemSource): string {
  const rank = rankLabel(s.rank);
  const pct = typeof s.chance === 'number' ? ` (${s.chance}%)` : '';
  if (s.via === 'gather') return `Gather: ${s.refName} · ${rank}`;
  if (s.via === 'quest') return `Quest: ${s.refName} · ${rank}`;
  return `${s.refName} · ${rank}${s.method ? ` ${s.method}` : ''}${pct}`;
}

/** Renders a goal's requirements: the deduplicated grand total with where to get
 *  each material (FR-005, FR-007, FR-008), a per-piece breakdown, non-craftable
 *  pieces by acquisition (FR-006), and gaps surfaced not hidden (FR-015). */
export function MaterialsTable({
  totals,
  pieces,
  gating,
  gearName,
  remainingByItem,
  craftedGearIds,
}: {
  totals: MaterialWithSources[];
  pieces: PieceRequirement[];
  gating?: GoalGating;
  gearName: (gearId: string) => string;
  /** Still-needed qty per item (required − collected). When given, the list shows what's
   *  left to gather and dynamically shrinks as pieces are crafted / materials gathered. */
  remainingByItem?: Record<string, number>;
  /** Pieces already crafted — struck through in the by-piece breakdown. */
  craftedGearIds?: Set<string>;
}) {
  const gatingByGear = new Map((gating?.pieces ?? []).map((p) => [p.gearId, p]));
  const qtyOf = (m: MaterialWithSources) => remainingByItem?.[m.itemId] ?? m.qty;
  const outstanding = totals.filter((m) => qtyOf(m) > 0).length;
  // Still-needed materials first; fully-gathered ones sink to the bottom (stable otherwise).
  const orderedTotals = [...totals].sort(
    (a, b) => (qtyOf(a) === 0 ? 1 : 0) - (qtyOf(b) === 0 ? 1 : 0),
  );
  return (
    <div className="planner-requirements">
      <h2>Materials still needed</h2>
      {totals.length === 0 ? (
        <p className="muted">Nothing to craft — this build has no craftable materials.</p>
      ) : outstanding === 0 && remainingByItem ? (
        <p className="badge ok">Everything is gathered — ready to craft the rest!</p>
      ) : (
        <table className="mats">
          <thead>
            <tr>
              <th className="mats-qty">Qty</th>
              <th>Material</th>
              <th>Where to get it</th>
            </tr>
          </thead>
          <tbody>
            {orderedTotals.map((m) => {
              const qty = qtyOf(m);
              return (
              <tr key={m.itemId} className={qty === 0 ? 'done' : ''}>
                <td className="mats-qty">{qty === 0 ? '✓' : `${qty}×`}</td>
                <td>{m.name}</td>
                <td>
                  {!m.hasSource ? (
                    <span className="badge warn small">Source data unavailable</span>
                  ) : m.sources.length === 1 ? (
                    <span>{describeSource(m.sources[0]!)}</span>
                  ) : (
                    <details className="source-details">
                      <summary>{describeSource(m.recommended!)}</summary>
                      <ul className="source-list">
                        {m.sources.map((s, i) => (
                          <li key={i}>{describeSource(s)}</li>
                        ))}
                      </ul>
                    </details>
                  )}
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      )}

      <h2>By piece</h2>
      <ul className="planner-pieces">
        {pieces.map((p) => (
          <li key={p.gearId} className={`planner-piece${craftedGearIds?.has(p.gearId) ? ' done' : ''}`}>
            <span className="planner-piece-name">{gearName(p.gearId)}</span>
            {(() => {
              const g = gatingByGear.get(p.gearId);
              if (!g?.requiredRank) return null;
              return (
                <span className={`piece-rank small${g.locked ? ' locked' : ''}`}>
                  {' '}
                  {rankLabel(g.requiredRank)}
                  {g.locked ? ' · Locked' : ''}
                </span>
              );
            })()}
            {p.dataGap ? (
              <span className="badge warn small">No recipe data for this piece</span>
            ) : !p.craftable ? (
              <span className="muted small"> — {p.acquisition ?? 'acquisition unknown'}</span>
            ) : (
              <ul className="planner-piece-mats">
                {p.materials.map((m) => (
                  <li key={m.itemId}>
                    {m.qty}× {m.name}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
