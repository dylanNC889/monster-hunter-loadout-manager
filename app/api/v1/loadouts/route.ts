import { getServerClient, isSupabaseConfigured } from '../../../../lib/db/server';
import { ok, created, unauthorized, serviceUnavailable, badRequest, fail } from '../../../../lib/api/respond';
import { parseLoadoutInput } from '../../../../lib/server/loadout-input';
import type { Json } from '../../../../lib/db/types';

export const dynamic = 'force-dynamic';

/** List the signed-in user's loadouts (FR-016; owner-scoped by RLS). */
export async function GET() {
  if (!isSupabaseConfigured()) return serviceUnavailable();
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return unauthorized();

  const { data, error } = await supabase
    .from('loadout')
    .select('*')
    .eq('owner_id', user.id)
    .order('updated_at', { ascending: false });
  if (error) return fail(500, error.message);
  return ok(data ?? []);
}

/** Save a new loadout (FR-015; private by default via RLS). */
export async function POST(request: Request) {
  if (!isSupabaseConfigured()) return serviceUnavailable();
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
    .insert({
      owner_id: user.id,
      title_id: v.titleId,
      data_version: v.dataVersion,
      name: v.name,
      notes: v.notes,
      selection: v.selection as unknown as Json,
    })
    .select('*')
    .single();
  if (error) return fail(500, error.message);
  return created(data);
}
