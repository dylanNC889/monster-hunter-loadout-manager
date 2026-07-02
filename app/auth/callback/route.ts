import { NextResponse, type NextRequest } from 'next/server';
import { getServerClient, isSupabaseConfigured } from '../../../lib/db/server';

/** OAuth / email-link callback: exchange the code for a session, then redirect. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = searchParams.get('next') ?? '/loadouts';

  if (code && isSupabaseConfigured()) {
    const supabase = await getServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
  }
  return NextResponse.redirect(`${origin}/auth/sign-in?error=auth`);
}
