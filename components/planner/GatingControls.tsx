'use client';

import type { GoalGating } from '../../lib/domain/planner/gating';

const RANK_OPTIONS = [
  { value: '', label: 'Not set' },
  { value: 'low', label: 'Low Rank' },
  { value: 'high', label: 'High Rank' },
  { value: 'master', label: 'Master Rank' },
];
const RANK_LABEL: Record<string, string> = { low: 'Low Rank', high: 'High Rank', master: 'Master Rank' };

/** Hunter-rank input + a gating summary (FR-009, FR-010). The forge-unlock-quest
 *  gap is stated honestly (FR-015). */
export function GatingControls({
  gating,
  onRankChange,
}: {
  gating: GoalGating;
  onRankChange: (rank: string | undefined) => void;
}) {
  const locked = gating.pieces.filter((p) => p.locked).length;
  return (
    <div className="gating">
      <label className="filter-field">
        <span className="small">Your hunter rank</span>
        <select
          aria-label="Your hunter rank"
          value={gating.hunterRank ?? ''}
          onChange={(e) => onRankChange(e.target.value || undefined)}
        >
          {RANK_OPTIONS.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
      </label>
      {gating.maxRank && (
        <p className="muted small gating-summary">
          This build needs <strong>{RANK_LABEL[gating.maxRank] ?? gating.maxRank}</strong>.
          {gating.hunterRank && locked > 0
            ? ` ${locked} piece${locked === 1 ? '' : 's'} locked at your rank.`
            : ''}{' '}
          The specific forge-unlock quests aren&apos;t in the game data — use each material&apos;s
          source quests below to reach them.
        </p>
      )}
    </div>
  );
}
