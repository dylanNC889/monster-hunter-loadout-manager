import { getServerClient, isSupabaseConfigured } from '../../../../../../lib/db/server';
import { created, unauthorized, serviceUnavailable, notFound, fail } from '../../../../../../lib/api/respond';

export const dynamic = 'force-dynamic';

/** Duplicate an owned loadout (FR-016). */
export async function POST(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!isSupabaseConfigured()) return serviceUnavailable();
  const { id } = await ctx.params;
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return unauthorized();

  const { data: orig, error: readErr } = await supabase
    .from('loadout')
    .select('*')
    .eq('id', id)
    .eq('owner_id', user.id)
    .maybeSingle();
  if (readErr) return fail(500, readErr.message);
  if (!orig) return notFound();

  const { data, error } = await supabase
    .from('loadout')
    .insert({
      owner_id: user.id,
      title_id: orig.title_id,
      data_version: orig.data_version,
      name: `${orig.name} (copy)`,
      notes: orig.notes,
      selection: orig.selection,
    })
    .select('*')
    .single();
  if (error) return fail(500, error.message);
  return created(data);
}
