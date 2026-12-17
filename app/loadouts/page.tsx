'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  readAll,
  removeOne,
  updateOne,
  importLoadouts,
  type StoredLoadout,
} from '../../lib/local/store';
import { encodeBuild } from '../../lib/share/encode';
import { appUrl } from '../../lib/site/url';
import { getGameIndex } from '../../lib/data/registry';
import { findMissingEntities, isStaleVersion } from '../../lib/data/stale';

/**
 * Flag loadouts saved against older game data (T056), so a build with gear that no
 * longer exists announces itself in the list rather than at the moment you open it.
 */
function staleNotice(l: StoredLoadout): string | null {
  const idx = getGameIndex(l.titleId);
  if (!idx) return `Unsupported title (${l.titleId})`;

  const missing = findMissingEntities(l.selection, idx);
  if (missing.length) {
    const one = missing.length === 1;
    return `Older game data — ${missing.length} item${one ? '' : 's'} no longer exist${one ? 's' : ''}`;
  }
  return isStaleVersion(l.dataVersion, idx.data.title.dataVersion) ? 'Older game data' : null;
}

export default function LoadoutsPage() {
  const [rows, setRows] = useState<StoredLoadout[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(() => setRows(readAll(window.localStorage)), []);
  useEffect(() => {
    refresh();
    setReady(true);
  }, [refresh]);

  function del(id: string) {
    removeOne(window.localStorage, id);
    refresh();
    setMsg('Deleted.');
  }

  function rename(l: StoredLoadout) {
    const name = window.prompt('Rename loadout', l.name);
    if (name && name.trim()) {
      updateOne(window.localStorage, l.id, { name: name.trim() });
      refresh();
    }
  }

  async function copyLink(l: StoredLoadout) {
    const url = appUrl('/build', `?b=${encodeBuild(l.titleId, l.selection)}`);
    try {
      await navigator.clipboard.writeText(url);
      setMsg('Build link copied to clipboard.');
    } catch {
      setMsg(url);
    }
  }

  function exportFile() {
    const data = JSON.stringify(readAll(window.localStorage), null, 2);
    const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mh-loadouts.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  async function onImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const n = importLoadouts(window.localStorage, JSON.parse(await file.text()));
      refresh();
      setMsg(`Imported ${n} loadout${n === 1 ? '' : 's'}.`);
    } catch {
      setMsg('Import failed: not a valid loadouts file.');
    }
  }

  if (!ready) return <p className="muted">Loading…</p>;

  return (
    <section>
      <h1>My Loadouts</h1>
      <p className="muted small">
        Saved in this browser. <Link href="/build">Build a new one →</Link>
      </p>
      <div className="loadout-toolbar">
        <button type="button" onClick={exportFile} disabled={rows.length === 0}>
          Export all (JSON)
        </button>
        <label className="btn import-label">
          Import…
          <input type="file" accept="application/json" onChange={onImport} hidden />
        </label>
      </div>
      {msg && <p className="badge ok">{msg}</p>}
      {rows.length === 0 ? (
        <p className="muted">No saved loadouts yet — build one and hit Save.</p>
      ) : (
        <ul className="loadout-list">
          {rows.map((l) => (
            <li key={l.id}>
              <span className="skill-name">
                <Link href={`/build?load=${l.id}`}>{l.name}</Link>{' '}
                <span className="muted small">{new Date(l.updatedAt).toLocaleDateString()}</span>{' '}
                {(() => {
                  const stale = staleNotice(l);
                  return stale ? <span className="badge warn small">{stale}</span> : null;
                })()}
              </span>
              <span className="loadout-actions">
                <Link className="btn" href={`/build?load=${l.id}`}>
                  Open
                </Link>
                <button type="button" onClick={() => copyLink(l)}>
                  Copy link
                </button>
                <button type="button" onClick={() => rename(l)}>
                  Rename
                </button>
                <button type="button" onClick={() => del(l.id)}>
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
