'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

interface LoadoutRow {
  id: string;
  name: string;
  title_id: string;
  notes: string | null;
  updated_at: string;
}

type State = 'loading' | 'ready' | 'unauth' | 'unconfigured' | 'error';

export default function LoadoutsPage() {
  const [state, setState] = useState<State>('loading');
  const [rows, setRows] = useState<LoadoutRow[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setState('loading');
    try {
      const res = await fetch('/api/v1/loadouts');
      if (res.status === 401) return setState('unauth');
      if (res.status === 503) return setState('unconfigured');
      if (!res.ok) return setState('error');
      setRows((await res.json()) as LoadoutRow[]);
      setState('ready');
    } catch {
      setState('error');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function del(id: string) {
    await fetch(`/api/v1/loadouts/${id}`, { method: 'DELETE' });
    setRows((r) => r.filter((x) => x.id !== id));
    setMsg('Deleted.');
  }

  async function share(id: string) {
    const res = await fetch(`/api/v1/loadouts/${id}/share`, { method: 'POST' });
    if (!res.ok) return setMsg('Could not create share link.');
    const { url } = (await res.json()) as { url: string };
    try {
      await navigator.clipboard.writeText(url);
      setMsg(`Share link copied: ${url}`);
    } catch {
      setMsg(`Share link: ${url}`);
    }
  }

  async function revoke(id: string) {
    await fetch(`/api/v1/loadouts/${id}/share`, { method: 'DELETE' });
    setMsg('Sharing revoked.');
  }

  if (state === 'loading') return <p className="muted">Loading…</p>;
  if (state === 'unconfigured')
    return (
      <section className="intro">
        <h1>My Loadouts</h1>
        <p className="muted">Saving requires the Supabase backend (set env vars in .env.local).</p>
      </section>
    );
  if (state === 'unauth')
    return (
      <section className="intro">
        <h1>My Loadouts</h1>
        <p>
          Please <Link href="/auth/sign-in">sign in</Link> to view your saved loadouts.
        </p>
      </section>
    );
  if (state === 'error') return <p className="form-error">Failed to load loadouts.</p>;

  return (
    <section>
      <h1>My Loadouts</h1>
      {msg && <p className="badge ok">{msg}</p>}
      {rows.length === 0 ? (
        <p className="muted">
          No saved loadouts yet. <Link href="/build">Build one</Link> and hit Save.
        </p>
      ) : (
        <ul className="loadout-list">
          {rows.map((r) => (
            <li key={r.id}>
              <span className="skill-name">
                <Link href={`/build?load=${r.id}`}>{r.name}</Link>{' '}
                <span className="muted small">{r.title_id}</span>
              </span>
              <span className="loadout-actions">
                <button type="button" onClick={() => share(r.id)}>
                  Share
                </button>
                <button type="button" onClick={() => revoke(r.id)}>
                  Revoke
                </button>
                <button type="button" onClick={() => del(r.id)}>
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
