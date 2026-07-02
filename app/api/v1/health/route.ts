import { ok } from '../../../../lib/api/respond';
import { isSupabaseConfigured } from '../../../../lib/db/server';

export const dynamic = 'force-dynamic';

/** Liveness + config probe for the v1 API and the Supabase backend wiring. */
export function GET() {
  return ok({
    status: 'ok',
    api: 'v1',
    supabaseConfigured: isSupabaseConfigured(),
    time: new Date().toISOString(),
  });
}
