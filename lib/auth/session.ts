import type { User } from '@supabase/supabase-js';
import { getServerClient, isSupabaseConfigured } from '../db/server';

/** The current signed-in user, or null (also null when Supabase isn't configured). */
export async function getCurrentUser(): Promise<User | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}
