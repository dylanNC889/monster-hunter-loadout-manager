import { getServerClient, isSupabaseConfigured } from '../../../../lib/db/server';
import { getAdminClient, hasServiceRole } from '../../../../lib/db/admin';
import { ok, noContent, unauthorized, serviceUnavailable, fail } from '../../../../lib/api/respond';

export const dynamic = 'force-dynamic';

/** Export all of the signed-in user's data (FR-014). */
export async function GET() {
  if (!isSupabaseConfigured()) return serviceUnavailable();
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return unauthorized();

  const [profile, loadouts, shares, goals] = await Promise.all([
    supabase.from('profile').select('*').eq('id', user.id).maybeSingle(),
    supabase.from('loadout').select('*').eq('owner_id', user.id),
    supabase.from('share_link').select('*').eq('owner_id', user.id),
    supabase.from('goal').select('*').eq('owner_id', user.id),
  ]);

  return ok({
    user: { id: user.id, email: user.email },
    profile: profile.data,
    loadouts: loadouts.data ?? [],
    shareLinks: shares.data ?? [],
    goals: goals.data ?? [],
  });
}

/** Delete the signed-in user's account and all owned data (FR-014, cascade). */
export async function DELETE() {
  if (!isSupabaseConfigured()) return serviceUnavailable();
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return unauthorized();
  if (!hasServiceRole()) return fail(503, 'Account deletion requires SUPABASE_SERVICE_ROLE_KEY.');

  const admin = getAdminClient();
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return fail(500, error.message);
  await supabase.auth.signOut();
  return noContent();
}
