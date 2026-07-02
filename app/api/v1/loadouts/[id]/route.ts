import { getServerClient, isSupabaseConfigured } from '../../../../../lib/db/server';
import { ok, noContent, unauthorized, serviceUnavailable, notFound, badRequest, fail } from '../../../../../lib/api/respond';
import { parseLoadoutInput } from '../../../../../lib/server/loadout-input';
import type { Json } from '../../../../../lib/db/types';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

/** Get one owned loadout (FR-013 owner-scoped). */
export async function GET(_request: Request, ctx: Ctx) {
  if (!isSupabaseConfigured()) return serviceUnavailable();
  const { id } = await ctx.params;
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return unauthorized();

  const { data, error } = await supabase
    .from('loadout')
    .select('*')
    .eq('id', id)
    .eq('owner_id', user.id)
    .maybeSingle();
  if (error) return fail(500, error.message);
  if (!data) return notFound();
  return ok(data);
}

/** Edit / rename an owned loadout (FR-016). */
export async function PUT(request: Request, ctx: Ctx) {
  if (!isSupabaseConfigured()) return serviceUnavailable();
  const { id } = await ctx.params;
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return unauthorized();

  const parsed = parseLoadoutInput(await request.json().catch(() => null));
  if (!parsed.ok) return badRequest(parsed.errors);
  const v = parsed.value;

  const { data, error } = await supabase
    .from('loadout')
    .update({
      title_id: v.titleId,
      data_version: v.dataVersion,
      name: v.name,
      notes: v.notes,
      selection: v.selection as unknown as Json,
    })
    .eq('id', id)
    .eq('owner_id', user.id)
    .select('*')
    .maybeSingle();
  if (error) return fail(500, error.message);
  if (!data) return notFound();
  return ok(data);
}

/** Delete an owned loadout (FR-016). */
export async function DELETE(_request: Request, ctx: Ctx) {
  if (!isSupabaseConfigured()) return serviceUnavailable();
  const { id } = await ctx.params;
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return unauthorized();

  const { error } = await supabase.from('loadout').delete().eq('id', id).eq('owner_id', user.id);
  if (error) return fail(500, error.message);
  return noContent();
}
