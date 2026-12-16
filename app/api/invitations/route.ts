import { NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import { createServerSupabaseClient } from '@/lib/supabase/server';

const ROLES = ['HOD', 'HR', 'MEMBER'] as const;

/** Requests and invitations, for the CEO and heads of department. */
export async function GET() {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data, error } = await supabase.rpc('list_join_requests');
  if (error) return NextResponse.json({ error: error.message }, { status: 403 });
  return NextResponse.json({ invitations: data ?? [] });
}

/**
 * Invite someone. The database checks the caller is the CEO or a head of department.
 * If the email already has a login they're added straight away; otherwise an
 * invitation email is sent. Existing passwords are never changed.
 */
export async function POST(request: Request) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json().catch(() => null);
  const fullName = String(body?.fullName ?? '').trim();
  const email = String(body?.email ?? '').trim().toLowerCase();
  const departmentSlug = String(body?.departmentSlug ?? '').trim();
  const title = String(body?.title ?? '').trim() || null;
  const role = ROLES.includes(body?.role) ? body.role : 'MEMBER';

  if (!fullName || !email || !departmentSlug) {
    return NextResponse.json({ error: 'Name, email and department are required.' }, { status: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'That email address doesn’t look right.' }, { status: 400 });
  }

  const { data: outcome, error } = await supabase.rpc('invite_member', {
    p_full_name: fullName,
    p_email: email,
    p_department_slug: departmentSlug,
    p_role: role,
    p_title: title,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 403 });

  if (outcome === 'joined') {
    return NextResponse.json({ outcome: 'joined', emailSent: false }, { status: 201 });
  }

  // New to 5M BBOX: send the invitation email (needs the service key on the server).
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return NextResponse.json(
      { outcome: 'invited', emailSent: false, warning: 'Saved, but no email was sent: the server has no service key.' },
      { status: 201 },
    );
  }
  const admin = createSupabaseAdmin(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const origin = new URL(request.url).origin;
  const { error: inviteErr } = await admin.auth.admin.inviteUserByEmail(email, {
    data: { full_name: fullName },
    redirectTo: `${origin}/auth/set-password`,
  });

  if (inviteErr) {
    return NextResponse.json(
      {
        outcome: 'invited',
        emailSent: false,
        warning: `Saved. The email didn’t send (${inviteErr.message}). They can still sign in at ${origin}/login with this email and they’ll be let in.`,
      },
      { status: 201 },
    );
  }
  return NextResponse.json({ outcome: 'invited', emailSent: true }, { status: 201 });
}

/** Approve or decline a request. */
export async function PATCH(request: Request) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json().catch(() => null);
  const id = String(body?.id ?? '');
  const approve = body?.approve === true;
  const role = ROLES.includes(body?.role) ? body.role : 'MEMBER';
  if (!id) return NextResponse.json({ error: 'Which request?' }, { status: 400 });

  const { data, error } = await supabase.rpc('review_join_request', {
    p_request: id,
    p_approve: approve,
    p_role: role,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 403 });
  return NextResponse.json({ outcome: data });
}
