'use client';

import type { Requirements } from '../../lib/domain/planner/requirements';

/** Renders a goal's required materials: the deduplicated grand total (FR-005) and a
 *  per-piece breakdown, with non-craftable pieces shown by acquisition (FR-006) and
 *  gear with no recipe data flagged as a gap (FR-015). */
export function MaterialsTable({
  req,
  gearName,
}: {
  req: Requirements;
  gearName: (gearId: string) => string;
}) {
  return (
    <div className="planner-requirements">
      <h2>Total materials</h2>
      {req.totals.length === 0 ? (
        <p className="muted">Nothing to craft — this build has no craftable materials.</p>
      ) : (
        <table className="mats">
          <thead>
            <tr>
              <th className="mats-qty">Qty</th>
              <th>Material</th>
              <th>Rarity</th>
            </tr>
          </thead>
          <tbody>
            {req.totals.map((t) => (
              <tr key={t.itemId}>
                <td className="mats-qty">{t.qty}×</td>
                <td>{t.name}</td>
                <td className="muted small">{typeof t.rarity === 'number' ? `R${t.rarity}` : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h2>By piece</h2>
      <ul className="planner-pieces">
        {req.pieces.map((p) => (
          <li key={p.gearId} className="planner-piece">
            <span className="planner-piece-name">{gearName(p.gearId)}</span>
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
