'use client';

import { createBrowserClient } from '@supabase/ssr';
import type { Database } from './types';

/** Read required public Supabase env or throw a clear, actionable error. */
function publicEnv(): { url: string; anon: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) {
    throw new Error(
      'Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and ' +
        'NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local (see .env.example).',
    );
  }
  return { url, anon };
}

/** Browser-side Supabase client (for use in client components). */
export function getBrowserClient() {
  const { url, anon } = publicEnv();
  return createBrowserClient<Database>(url, anon);
}
