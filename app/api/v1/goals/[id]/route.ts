import { getServerClient, isSupabaseConfigured } from '../../../../../lib/db/server';
import { ok, noContent, unauthorized, serviceUnavailable, badRequest, notFound, fail } from '../../../../../lib/api/respond';
import { parseGoalInput } from '../../../../../lib/server/goal-input';
import type { Json } from '../../../../../lib/db/types';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

/** Get one goal (FR-003; owner-scoped by RLS). */
export async function GET(_request: Request, ctx: Ctx) {
  if (!isSupabaseConfigured()) return serviceUnavailable();
  const { id } = await ctx.params;
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return unauthorized();

  const { data } = await supabase
    .from('goal')
    .select('*')
    .eq('id', id)
    .eq('owner_id', user.id)
    .maybeSingle();
  if (!data) return notFound();
  return ok(data);
}

/** Rename and/or re-sync a goal's target build (FR-002, FR-003). Re-sync is an
 *  explicit overwrite of `selection` — goals never auto-update from a source. */
export async function PUT(request: Request, ctx: Ctx) {
  if (!isSupabaseConfigured()) return serviceUnavailable();
  const { id } = await ctx.params;
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return unauthorized();

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return badRequest(['Body must be a JSON object']);

  const patch: { name?: string; selection?: Json; data_version?: string | null } = {};
  if (typeof body.name === 'string') {
    if (!body.name.trim()) return badRequest(['name cannot be empty']);
    patch.name = body.name.trim();
  }
  if (body.selection !== undefined) {
    // Validate the re-synced build against the goal's title.
    const { data: existing } = await supabase
      .from('goal')
      .select('title_id')
      .eq('id', id)
      .eq('owner_id', user.id)
      .maybeSingle();
    if (!existing) return notFound();
    const parsed = parseGoalInput({ name: 'x', titleId: existing.title_id, selection: body.selection });
    if (!parsed.ok) return badRequest(parsed.errors);
    patch.selection = body.selection as Json;
    patch.data_version = parsed.value.dataVersion;
  }
  if (Object.keys(patch).length === 0) return badRequest(['Nothing to update']);

  const { data, error } = await supabase
    .from('goal')
    .update(patch)
    .eq('id', id)
    .eq('owner_id', user.id)
    .select('*')
    .maybeSingle();
  if (error) return fail(500, error.message);
  if (!data) return notFound();
  return ok(data);
}

/** Delete a goal (FR-003). */
export async function DELETE(_request: Request, ctx: Ctx) {
  if (!isSupabaseConfigured()) return serviceUnavailable();
  const { id } = await ctx.params;
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return unauthorized();

  const { error } = await supabase.from('goal').delete().eq('id', id).eq('owner_id', user.id);
  if (error) return fail(500, error.message);
  return noContent();
}
