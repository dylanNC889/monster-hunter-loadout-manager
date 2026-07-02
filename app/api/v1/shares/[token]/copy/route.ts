import { getServerClient, isSupabaseConfigured } from '../../../../../../lib/db/server';
import { created, unauthorized, serviceUnavailable, notFound, fail } from '../../../../../../lib/api/respond';

export const dynamic = 'force-dynamic';

/** Copy a shared build into the signed-in viewer's own collection (FR-021). */
export async function POST(_request: Request, ctx: { params: Promise<{ token: string }> }) {
  if (!isSupabaseConfigured()) return serviceUnavailable();
  const { token } = await ctx.params;
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return unauthorized();

  const { data, error } = await supabase.rpc('get_shared_loadout', { share_token: token });
  if (error) return fail(500, error.message);
  const row = data?.[0];
  if (!row) return notFound();

  const { data: copy, error: insErr } = await supabase
    .from('loadout')
    .insert({
      owner_id: user.id,
      title_id: row.title_id,
      data_version: row.data_version,
      name: `${row.name} (copied)`,
      notes: null,
      selection: row.selection,
    })
    .select('*')
    .single();
  if (insErr) return fail(500, insErr.message);
  return created(copy);
}
