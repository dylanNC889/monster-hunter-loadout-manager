import { getServerClient, isSupabaseConfigured } from '../../../../../../lib/db/server';
import { created, unauthorized, serviceUnavailable, notFound, fail } from '../../../../../../lib/api/respond';
import type { Json } from '../../../../../../lib/db/types';

export const dynamic = 'force-dynamic';

/** Convert a goal into a saved loadout (FR-017). Snapshots the goal's target build
 *  into a new loadout owned by the caller. */
export async function POST(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!isSupabaseConfigured()) return serviceUnavailable();
  const { id } = await ctx.params;
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return unauthorized();

  const { data: goal } = await supabase
    .from('goal')
    .select('*')
    .eq('id', id)
    .eq('owner_id', user.id)
    .maybeSingle();
  if (!goal) return notFound();

  const { data, error } = await supabase
    .from('loadout')
    .insert({
      owner_id: user.id,
      title_id: goal.title_id,
      data_version: goal.data_version,
      name: goal.name,
      notes: null,
      selection: goal.selection as Json,
    })
    .select('*')
    .single();
  if (error) return fail(500, error.message);
  return created(data);
}
