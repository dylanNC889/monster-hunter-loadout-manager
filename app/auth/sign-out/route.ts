import { NextResponse, type NextRequest } from 'next/server';
import { getServerClient, isSupabaseConfigured } from '../../../lib/db/server';

/** Sign the user out and return to the landing page. */
export async function POST(request: NextRequest) {
  if (isSupabaseConfigured()) {
    const supabase = await getServerClient();
    await supabase.auth.signOut();
  }
  return NextResponse.redirect(new URL('/', request.url), { status: 303 });
}
