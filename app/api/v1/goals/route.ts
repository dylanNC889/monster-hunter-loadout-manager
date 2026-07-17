import { getServerClient, isSupabaseConfigured } from '../../../../lib/db/server';
import { ok, created, unauthorized, serviceUnavailable, badRequest, notFound, fail } from '../../../../lib/api/respond';
import { parseGoalInput } from '../../../../lib/server/goal-input';
import type { Json } from '../../../../lib/db/types';

export const dynamic = 'force-dynamic';

/** List the signed-in user's goals (FR-003; owner-scoped by RLS). */
export async function GET() {
  if (!isSupabaseConfigured()) return serviceUnavailable();
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return unauthorized();

  const { data, error } = await supabase
    .from('goal')
    .select('*')
    .eq('owner_id', user.id)
    .order('updated_at', { ascending: false });
  if (error) return fail(500, error.message);
  return ok(data ?? []);
}

/**
 * Create a goal (FR-001). The target build is snapshotted from a saved loadout, a
 * shared build, or supplied directly (FR-002). Exactly one source is used; the
 * resulting selection is validated against the title's gear before persisting.
 */
export async function POST(request: Request) {
  if (!isSupabaseConfigured()) return serviceUnavailable();
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return unauthorized();

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return badRequest(['Body must be a JSON object']);

  // Resolve the snapshot source into a { name, titleId, selection } body for validation.
  let draft: Record<string, unknown> = body;

  if (typeof body.fromLoadoutId === 'string') {
    const { data: loadout } = await supabase
      .from('loadout')
      .select('*')
      .eq('id', body.fromLoadoutId)
      .eq('owner_id', user.id)
      .maybeSingle();
    if (!loadout) return notFound();
    draft = {
      name: body.name ?? loadout.name,
      titleId: loadout.title_id,
      dataVersion: loadout.data_version,
      selection: loadout.selection,
    };
  } else if (typeof body.fromShareToken === 'string') {
    const { data } = await supabase.rpc('get_shared_loadout', { share_token: body.fromShareToken });
    const row = data?.[0];
    if (!row) return notFound();
    draft = {
      name: body.name ?? row.name,
      titleId: row.title_id,
      dataVersion: row.data_version,
      selection: row.selection,
    };
  }

  const parsed = parseGoalInput(draft);
  if (!parsed.ok) return badRequest(parsed.errors);
  const v = parsed.value;

  const { data, error } = await supabase
    .from('goal')
    .insert({
      owner_id: user.id,
      title_id: v.titleId,
      data_version: v.dataVersion,
      name: v.name,
      selection: v.selection as unknown as Json,
    })
    .select('*')
    .single();
  if (error) return fail(500, error.message);
  return created(data);
}
