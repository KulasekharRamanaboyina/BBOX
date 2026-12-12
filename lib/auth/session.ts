import { createServerSupabaseClient } from '@/lib/supabase/server';
import { OrgRole } from '@/types';

export interface AuthenticatedSession {
  userId: string;
  email: string;
  organisationId: string;
  role: OrgRole;
  status: string;
  fullName: string;
}

/**
 * Resolves the authenticated user strictly from the server-side Supabase Auth session.
 * Never trusts client headers or demo role switchers.
 */
export async function getAuthenticatedSession(): Promise<AuthenticatedSession | null> {
  const supabase = createServerSupabaseClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  const { data: membership, error: memberError } = await supabase
    .from('organisation_memberships')
    .select('organisation_id, role, status, profiles(full_name, email)')
    .eq('user_id', user.id)
    .eq('status', 'active')
    .single();

  if (memberError || !membership) {
    return null;
  }

  const profileData = membership.profiles as unknown as { full_name?: string; email?: string } | null;

  return {
    userId: user.id,
    email: profileData?.email || user.email || '',
    organisationId: membership.organisation_id,
    role: membership.role as OrgRole,
    status: membership.status,
    fullName: profileData?.full_name || user.email || 'Employee',
  };
}
