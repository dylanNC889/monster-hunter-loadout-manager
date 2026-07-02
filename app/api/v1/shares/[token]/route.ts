import { getServerClient, isSupabaseConfigured } from '../../../../../lib/db/server';
import { ok, serviceUnavailable, notFound, fail } from '../../../../../lib/api/respond';

export const dynamic = 'force-dynamic';

/** Resolve a shared loadout, read-only, no auth required (FR-019). Returns 404
 *  for unknown or revoked tokens (FR-020). */
export async function GET(_request: Request, ctx: { params: Promise<{ token: string }> }) {
  if (!isSupabaseConfigured()) return serviceUnavailable();
  const { token } = await ctx.params;
  const supabase = await getServerClient();

  const { data, error } = await supabase.rpc('get_shared_loadout', { share_token: token });
  if (error) return fail(500, error.message);
  const row = data?.[0];
  if (!row) return notFound();

  return ok({
    titleId: row.title_id,
    dataVersion: row.data_version,
    name: row.name,
    selection: row.selection,
  });
}
