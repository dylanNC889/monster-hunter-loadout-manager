'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { getBrowserClient } from '../../lib/db/client';

const CONFIGURED = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
);

export function AuthForm({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!CONFIGURED) {
    return (
      <p className="muted">
        Accounts are unavailable until the Supabase backend is configured (set the env vars in
        <code> .env.local</code> — see <code>.env.example</code>).
      </p>
    );
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const supabase = getBrowserClient();
      if (mode === 'sign-in') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.push('/loadouts');
        router.refresh();
      } else {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        setNotice('Account created. If email confirmation is enabled, check your inbox — otherwise sign in.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }

  async function oauth(provider: 'google' | 'discord') {
    setError(null);
    try {
      const supabase = getBrowserClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: `${window.location.origin}/auth/callback` },
      });
      if (error) throw error;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Social sign-in failed');
    }
  }

  return (
    <form onSubmit={onSubmit} className="auth-form">
      {notice && <p className="badge ok">{notice}</p>}
      {error && <p className="form-error">{error}</p>}
      <label className="picker">
        <span className="picker-label">Email</span>
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label className="picker">
        <span className="picker-label">Password</span>
        <input
          type="password"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      <button className="cta" type="submit" disabled={busy}>
        {busy ? '…' : mode === 'sign-in' ? 'Sign in' : 'Create account'}
      </button>
      <div className="oauth">
        <button type="button" onClick={() => oauth('google')}>
          Continue with Google
        </button>
        <button type="button" onClick={() => oauth('discord')}>
          Continue with Discord
        </button>
      </div>
      <p className="muted small">
        {mode === 'sign-in' ? (
          <>
            No account? <Link href="/auth/sign-up">Sign up</Link>
          </>
        ) : (
          <>
            Have an account? <Link href="/auth/sign-in">Sign in</Link>
          </>
        )}
      </p>
    </form>
  );
}
