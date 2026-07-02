import type { Selection } from '../domain/types';

/**
 * Browser-local loadout persistence (no backend). Pure functions take a Storage
 * so they can be unit-tested with a fake; the UI passes window.localStorage from
 * within client effects/handlers (never at import time, to stay SSR-safe).
 */

export interface StoredLoadout {
  id: string;
  name: string;
  titleId: string;
  dataVersion: string | null;
  selection: Selection;
  createdAt: string;
  updatedAt: string;
}

export interface LoadoutDraft {
  name: string;
  titleId: string;
  dataVersion: string | null;
  selection: Selection;
}

const KEY = 'mhlm.loadouts.v1';

export function readAll(storage: Storage): StoredLoadout[] {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredLoadout[]) : [];
  } catch {
    return [];
  }
}

function writeAll(storage: Storage, items: StoredLoadout[]): void {
  storage.setItem(KEY, JSON.stringify(items));
}

export function getOne(storage: Storage, id: string): StoredLoadout | null {
  return readAll(storage).find((l) => l.id === id) ?? null;
}

export function saveNew(storage: Storage, draft: LoadoutDraft): StoredLoadout {
  const now = new Date().toISOString();
  const item: StoredLoadout = {
    id: crypto.randomUUID(),
    name: draft.name,
    titleId: draft.titleId,
    dataVersion: draft.dataVersion,
    selection: draft.selection,
    createdAt: now,
    updatedAt: now,
  };
  writeAll(storage, [item, ...readAll(storage)]);
  return item;
}

export function updateOne(
  storage: Storage,
  id: string,
  patch: Partial<LoadoutDraft>,
): StoredLoadout | null {
  const items = readAll(storage);
  const i = items.findIndex((l) => l.id === id);
  if (i < 0) return null;
  const existing = items[i]!;
  const updated: StoredLoadout = { ...existing, ...patch, updatedAt: new Date().toISOString() };
  items[i] = updated;
  writeAll(storage, items);
  return updated;
}

export function removeOne(storage: Storage, id: string): void {
  writeAll(
    storage,
    readAll(storage).filter((l) => l.id !== id),
  );
}
