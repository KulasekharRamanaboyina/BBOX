import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = searchParams.get('next') ?? '/';
  // Only follow same-site paths, never an external address.
  const safeNext = next.startsWith('/') && !next.startsWith('//') ? next : '/';

  if (code) {
    const supabase = createServerSupabaseClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${safeNext}`);
    }
    return NextResponse.redirect(`${origin}/login?error=auth_callback_failed&error_description=${encodeURIComponent(error.message)}`);
  }

  // Supabase sends expired or reused links back with an error instead of a code.
  const description = searchParams.get('error_description');
  return NextResponse.redirect(
    `${origin}/login?error=auth_callback_failed${description ? `&error_description=${encodeURIComponent(description)}` : ''}`
  );
}
