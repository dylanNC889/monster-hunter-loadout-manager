import { getServerClient, isSupabaseConfigured } from '../../../../../../lib/db/server';
import { ok, unauthorized, serviceUnavailable, badRequest, notFound, fail } from '../../../../../../lib/api/respond';
import type { Json } from '../../../../../../lib/db/types';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

/**
 * Update a goal's acquisition progress (FR-012): materials collected, pieces
 * crafted, and the self-reported hunter rank. Remaining/completion are computed
 * client-side from these values.
 */
export async function PATCH(request: Request, ctx: Ctx) {
  if (!isSupabaseConfigured()) return serviceUnavailable();
  const { id } = await ctx.params;
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return unauthorized();

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return badRequest(['Body must be a JSON object']);

  const patch: { collected?: Json; crafted?: Json; hunter_rank?: string | null } = {};

  if (body.collected !== undefined) {
    if (!body.collected || typeof body.collected !== 'object' || Array.isArray(body.collected)) {
      return badRequest(['collected must be an object of { itemId: quantity }']);
    }
    patch.collected = body.collected as Json;
  }
  if (body.crafted !== undefined) {
    if (!Array.isArray(body.crafted) || !body.crafted.every((x) => typeof x === 'string')) {
      return badRequest(['crafted must be an array of gear ids']);
    }
    patch.crafted = body.crafted as Json;
  }
  if (body.hunterRank !== undefined) {
    patch.hunter_rank = body.hunterRank === null ? null : String(body.hunterRank);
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
