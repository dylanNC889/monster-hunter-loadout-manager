'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { readAll, removeOne, updateOne, type StoredLoadout } from '../../lib/local/store';
import { encodeBuild } from '../../lib/share/encode';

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
    const url = `${window.location.origin}/build?b=${encodeBuild(l.selection)}`;
    try {
      await navigator.clipboard.writeText(url);
      setMsg('Build link copied to clipboard.');
    } catch {
      setMsg(url);
    }
  }

  if (!ready) return <p className="muted">Loading…</p>;

  return (
    <section>
      <h1>My Loadouts</h1>
      <p className="muted small">
        Saved in this browser. <Link href="/build">Build a new one →</Link>
      </p>
      {msg && <p className="badge ok">{msg}</p>}
      {rows.length === 0 ? (
        <p className="muted">No saved loadouts yet — build one and hit Save.</p>
      ) : (
        <ul className="loadout-list">
          {rows.map((l) => (
            <li key={l.id}>
              <span className="skill-name">
                <Link href={`/build?load=${l.id}`}>{l.name}</Link>{' '}
                <span className="muted small">{new Date(l.updatedAt).toLocaleDateString()}</span>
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
