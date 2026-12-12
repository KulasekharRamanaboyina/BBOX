import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import { getAuthenticatedSession } from '@/lib/auth/session';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export async function GET() {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const admin =
    supabaseUrl && serviceKey
      ? createSupabaseAdmin(supabaseUrl, serviceKey, {
          auth: { autoRefreshToken: false, persistSession: false },
        })
      : null;

  const { data, error } = await (admin ?? supabase)
    .from('department_join_requests')
    .select('id, full_name, email, department_slug, status, created_at')
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ invitations: data ?? [] });
}

export async function POST(request: Request) {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const admin =
    supabaseUrl && serviceKey
      ? createSupabaseAdmin(supabaseUrl, serviceKey, {
          auth: { autoRefreshToken: false, persistSession: false },
        })
      : null;

  const { data: membership } = await (admin ?? supabase)
    .from('organisation_memberships')
    .select('role')
    .eq('user_id', user.id)
    .eq('status', 'active')
    .in('role', ['HOD', 'CEO'])
    .limit(1)
    .maybeSingle();

  if (!membership) {
    return NextResponse.json({ error: 'Only HOD or CEO can invite team members.' }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const fullName = body?.fullName?.trim();
  const email = body?.email?.trim()?.toLowerCase();
  const departmentSlug = body?.departmentSlug?.trim();

  if (!fullName || !email || !departmentSlug) {
    return NextResponse.json(
      { error: 'fullName, email, and departmentSlug are required.' },
      { status: 400 }
    );
  }

  const { data, error } = await (admin ?? supabase)
    .from('department_join_requests')
    .upsert(
      {
        user_id: user.id,
        full_name: fullName,
        email,
        department_slug: departmentSlug,
        status: 'approved',
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
      },
      { onConflict: 'email,department_slug' }
    )
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  let emailSent = false;
  let tempPassword: string | null = null;
  if (admin) {
    tempPassword = `Bbox@${crypto.randomBytes(4).toString('hex')}`;
    const origin = new URL(request.url).origin;
    const { data: invited, error: inviteErr } = await admin.auth.admin.inviteUserByEmail(email, {
      data: {
        full_name: fullName,
        department_slug: departmentSlug,
        must_change_password: true,
      },
      redirectTo: `${origin}/auth/callback`,
    });

    if (!inviteErr && invited?.user) {
      emailSent = true;
      await admin.auth.admin.updateUserById(invited.user.id, {
        password: tempPassword,
      });
    } else {
      // User may already exist; update password & send magic link
      const { data: listData } = await admin.auth.admin.listUsers({ perPage: 200 });
      const existing = listData?.users?.find((u) => u.email?.toLowerCase() === email);
      if (existing) {
        await admin.auth.admin.updateUserById(existing.id, {
          password: tempPassword,
          user_metadata: {
            ...existing.user_metadata,
            full_name: fullName,
            department_slug: departmentSlug,
            must_change_password: true,
          },
        });
      } else {
        tempPassword = null;
      }
    }
  }

  return NextResponse.json({ invitation: data, emailSent, tempPassword }, { status: 201 });
}
