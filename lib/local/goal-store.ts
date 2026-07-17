import type { Goal, GoalDraft, GoalProgress } from '../domain/planner/types';

/**
 * Browser-local goal persistence (no backend), mirroring lib/local/store.ts. Pure
 * functions take a Storage so they can be unit-tested with a fake; the UI passes
 * window.localStorage from within client effects/handlers (never at import time).
 *
 * A goal is a SNAPSHOT (FR-002): it stores its own `selection`, independent of any
 * source loadout. Re-syncing is an explicit update.
 */

const KEY = 'mhlm.goals.v1';

const emptyProgress = (): GoalProgress => ({ collected: {}, crafted: [] });

export function readAllGoals(storage: Storage): Goal[] {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Goal[]) : [];
  } catch {
    return [];
  }
}

function writeAll(storage: Storage, items: Goal[]): void {
  storage.setItem(KEY, JSON.stringify(items));
}

export function getGoal(storage: Storage, id: string): Goal | null {
  return readAllGoals(storage).find((g) => g.id === id) ?? null;
}

export function createGoal(storage: Storage, draft: GoalDraft): Goal {
  const now = new Date().toISOString();
  const goal: Goal = {
    id: crypto.randomUUID(),
    name: draft.name,
    titleId: draft.titleId,
    dataVersion: draft.dataVersion,
    selection: draft.selection,
    progress: emptyProgress(),
    createdAt: now,
    updatedAt: now,
  };
  writeAll(storage, [goal, ...readAllGoals(storage)]);
  return goal;
}

/** Patch a goal (rename, re-sync selection, or update progress). */
export function updateGoal(
  storage: Storage,
  id: string,
  patch: Partial<Pick<Goal, 'name' | 'selection' | 'dataVersion' | 'progress'>>,
): Goal | null {
  const items = readAllGoals(storage);
  const i = items.findIndex((g) => g.id === id);
  if (i < 0) return null;
  const existing = items[i]!;
  const updated: Goal = { ...existing, ...patch, updatedAt: new Date().toISOString() };
  items[i] = updated;
  writeAll(storage, items);
  return updated;
}

export function removeGoal(storage: Storage, id: string): void {
  writeAll(
    storage,
    readAllGoals(storage).filter((g) => g.id !== id),
  );
}
