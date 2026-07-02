import { getServerClient, isSupabaseConfigured } from '../../../../../../lib/db/server';
import { created, noContent, unauthorized, serviceUnavailable, notFound, fail } from '../../../../../../lib/api/respond';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

/** Enable sharing on an owned loadout → returns a link token (FR-018). */
export async function POST(request: Request, ctx: Ctx) {
  if (!isSupabaseConfigured()) return serviceUnavailable();
  const { id } = await ctx.params;
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return unauthorized();

  const { data: loadout } = await supabase
    .from('loadout')
    .select('id')
    .eq('id', id)
    .eq('owner_id', user.id)
    .maybeSingle();
  if (!loadout) return notFound();

  const { data: existing } = await supabase
    .from('share_link')
    .select('*')
    .eq('loadout_id', id)
    .eq('owner_id', user.id)
    .maybeSingle();

  let token = existing?.token;
  if (existing) {
    if (!existing.is_active) {
      await supabase.from('share_link').update({ is_active: true }).eq('id', existing.id);
    }
  } else {
    token = crypto.randomUUID().replace(/-/g, '');
    const { error } = await supabase
      .from('share_link')
      .insert({ loadout_id: id, owner_id: user.id, token });
    if (error) return fail(500, error.message);
  }

  const origin = new URL(request.url).origin;
  return created({ token, isActive: true, url: `${origin}/share/${token}` });
}

/** Revoke sharing (FR-020): the link stops resolving. */
export async function DELETE(_request: Request, ctx: Ctx) {
  if (!isSupabaseConfigured()) return serviceUnavailable();
  const { id } = await ctx.params;
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return unauthorized();

  const { error } = await supabase
    .from('share_link')
    .update({ is_active: false })
    .eq('loadout_id', id)
    .eq('owner_id', user.id);
  if (error) return fail(500, error.message);
  return noContent();
}
