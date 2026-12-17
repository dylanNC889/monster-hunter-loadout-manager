'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { readAll as readLoadouts, type StoredLoadout } from '../../lib/local/store';
import { readAllGoals, createGoal, removeGoal, updateGoal } from '../../lib/local/goal-store';
import type { Goal } from '../../lib/domain/planner/types';

/** Goals collection (US1): list, create from a saved loadout, rename, delete. New
 *  targets are assembled in the builder via its "Set as goal" action. */
export function GoalList() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loadouts, setLoadouts] = useState<StoredLoadout[]>([]);
  const [ready, setReady] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const refresh = useCallback(() => {
    setGoals(readAllGoals(window.localStorage));
    setLoadouts(readLoadouts(window.localStorage));
  }, []);
  useEffect(() => {
    refresh();
    setReady(true);
  }, [refresh]);

  function fromLoadout(e: React.ChangeEvent<HTMLSelectElement>) {
    const id = e.target.value;
    e.target.value = '';
    if (!id) return;
    const l = loadouts.find((x) => x.id === id);
    if (!l) return;
    createGoal(window.localStorage, {
      name: l.name,
      titleId: l.titleId,
      dataVersion: l.dataVersion,
      selection: l.selection,
    });
    refresh();
    setMsg(`Goal created from "${l.name}".`);
  }

  function del(id: string) {
    removeGoal(window.localStorage, id);
    refresh();
    setMsg('Goal deleted.');
  }

  function rename(g: Goal) {
    const name = window.prompt('Rename goal', g.name);
    if (name && name.trim()) {
      updateGoal(window.localStorage, g.id, { name: name.trim() });
      refresh();
    }
  }

  if (!ready) return <p className="muted">Loading…</p>;

  return (
    <section>
      <div className="loadout-toolbar">
        {loadouts.length > 0 && (
          <label className="filter-field">
            <span className="small">New goal from a saved loadout</span>
            <select
              aria-label="Create a goal from a saved loadout"
              onChange={fromLoadout}
              defaultValue=""
            >
              <option value="">Choose a loadout…</option>
              {loadouts.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <Link className="btn" href="/build">
          Assemble a new target →
        </Link>
      </div>
      {msg && <p className="badge ok">{msg}</p>}

      {goals.length === 0 ? (
        <p className="muted">
          No goals yet. Build a target in the builder and hit <strong>Set as goal</strong>, or
          create one from a saved loadout above.
        </p>
      ) : (
        <ul className="loadout-list">
          {goals.map((g) => (
            <li key={g.id}>
              <span className="skill-name">
                <Link href={`/plan/goal?id=${encodeURIComponent(g.id)}`}>{g.name}</Link>{' '}
                <span className="muted small">{new Date(g.updatedAt).toLocaleDateString()}</span>
              </span>
              <span className="loadout-actions">
                <Link className="btn" href={`/plan/goal?id=${encodeURIComponent(g.id)}`}>
                  Open
                </Link>
                <button type="button" onClick={() => rename(g)}>
                  Rename
                </button>
                <button type="button" onClick={() => del(g.id)}>
                  Delete
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
