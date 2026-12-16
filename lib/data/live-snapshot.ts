import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  ApprovalRequest,
  ApprovalStep,
  Attachment,
  AttachmentVersion,
  AuditEvent,
  Decision,
  EmployeeLifecycleRequest,
  Group,
  GroupMembership,
  Message,
  NotificationItem,
  Organisation,
  OrgRole,
  Profile,
  RetentionPolicy,
  TaskItem,
  Topic,
} from '@/types';

/** Everything the signed-in person is allowed to see, read from Supabase (row-level security decides what that is). */
export interface LiveSnapshot {
  currentUserId: string;
  organisation: Organisation;
  profiles: Profile[];
  groups: Group[];
  groupMemberships: GroupMembership[];
  topics: Topic[];
  messages: Message[];
  attachments: Attachment[];
  attachmentVersions: AttachmentVersion[];
  tasks: TaskItem[];
  approvals: ApprovalRequest[];
  decisions: Decision[];
  notifications: NotificationItem[];
  lifecycleRequests: EmployeeLifecycleRequest[];
  auditEvents: AuditEvent[];
  retentionPolicies: RetentionPolicy[];
}

export type LiveLoadResult =
  | { status: 'ok'; snapshot: LiveSnapshot }
  | { status: 'signed-out' }
  /** Signed in, but there's no 5M BBOX profile or active organisation membership for this account yet. */
  | { status: 'not-set-up'; email: string }
  | { status: 'error'; message: string };

type Row = Record<string, any>;

/** Runs a query and returns its rows, or [] if the person isn't allowed to read that table. */
async function rows(query: PromiseLike<{ data: Row[] | null; error: { message: string } | null }>, label: string): Promise<Row[]> {
  const { data, error } = await query;
  if (error) {
    console.warn(`[live] could not read ${label}: ${error.message}`);
    return [];
  }
  return data || [];
}

/** `.in()` with many ids makes very long URLs; ask in batches. */
async function inBatches(ids: string[], fetch: (batch: string[]) => Promise<Row[]>): Promise<Row[]> {
  if (ids.length === 0) return [];
  const out: Row[] = [];
  for (let i = 0; i < ids.length; i += 100) out.push(...(await fetch(ids.slice(i, i + 100))));
  return out;
}

export async function loadLiveSnapshot(supabase: SupabaseClient): Promise<LiveLoadResult> {
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { status: 'signed-out' };

    const [me] = await rows(supabase.from('profiles').select('*').eq('id', user.id).limit(1), 'your profile');
    const [membership] = await rows(
      supabase.from('organisation_memberships').select('*').eq('user_id', user.id).eq('status', 'active').limit(1),
      'your membership'
    );
    if (!me || !membership) return { status: 'not-set-up', email: user.email || '' };

    const orgId: string = membership.organisation_id;
    const [org] = await rows(supabase.from('organisations').select('*').eq('id', orgId).limit(1), 'organisation');

    // People in the organisation, with their organisation role.
    const orgMembers = await rows(
      supabase.from('organisation_memberships').select('user_id, role, status').eq('organisation_id', orgId),
      'organisation members'
    );
    const roleOf = new Map<string, OrgRole>(orgMembers.map((m) => [m.user_id, m.role]));
    const profileRows = await inBatches(
      Array.from(new Set([user.id, ...orgMembers.map((m) => m.user_id)])),
      (b) => rows(supabase.from('profiles').select('*').in('id', b), 'profiles')
    );
    const profiles: Profile[] = profileRows.map((p) => ({
      id: p.id,
      email: p.email || '',
      full_name: p.full_name || p.email || 'Team member',
      display_name: p.display_name || p.full_name || '',
      avatar_url: p.avatar_url || undefined,
      phone: p.phone || '',
      designation: p.designation || '',
      city: p.city || '',
      availability_status: p.availability_status || 'available',
      role: roleOf.get(p.id) || 'MEMBER',
      created_at: p.created_at,
      updated_at: p.updated_at,
    }));
    const byId = new Map(profiles.map((p) => [p.id, p]));

    const groups = (await rows(supabase.from('groups').select('*').eq('organisation_id', orgId), 'groups')) as Group[];
    const groupIds = groups.map((g) => g.id);
    const groupMemberships = (await inBatches(groupIds, (b) =>
      rows(supabase.from('group_memberships').select('*').in('group_id', b), 'group members')
    )) as GroupMembership[];

    const topicRows = await inBatches(groupIds, (b) => rows(supabase.from('topics').select('*').in('group_id', b), 'topics'));
    const topicIds = topicRows.map((t) => t.id);

    const messageRows = await inBatches(topicIds, (b) =>
      rows(supabase.from('messages').select('*').in('topic_id', b).order('created_at', { ascending: true }).limit(5000), 'messages')
    );
    const attachments = (await inBatches(topicIds, (b) =>
      rows(supabase.from('attachments').select('*').in('topic_id', b), 'attachments')
    )) as Attachment[];
    const attachmentVersions = (await inBatches(
      attachments.map((a) => a.id),
      (b) => rows(supabase.from('attachment_versions').select('*').in('attachment_id', b), 'file versions')
    )) as AttachmentVersion[];
    const tasks = (await inBatches(topicIds, (b) => rows(supabase.from('tasks').select('*').in('topic_id', b), 'tasks'))) as TaskItem[];
    const approvalRows = await inBatches(topicIds, (b) =>
      rows(supabase.from('approval_requests').select('*').in('topic_id', b), 'approvals')
    );
    const stepRows = (await inBatches(
      approvalRows.map((a) => a.id),
      (b) => rows(supabase.from('approval_steps').select('*').in('request_id', b), 'approval steps')
    )) as ApprovalStep[];
    const decisions = (await inBatches(topicIds, (b) =>
      rows(supabase.from('decisions').select('*').in('topic_id', b), 'decisions')
    )) as Decision[];
    const notifications = (await rows(
      supabase.from('notifications').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(200),
      'notifications'
    )) as NotificationItem[];
    const lifecycleRequests = (await rows(
      supabase.from('employee_lifecycle_requests').select('*').eq('organisation_id', orgId),
      'offboarding requests'
    )) as EmployeeLifecycleRequest[];
    const auditEvents = (await rows(
      supabase.from('audit_events').select('*').eq('organisation_id', orgId).order('created_at', { ascending: false }).limit(1000),
      'activity log'
    )) as AuditEvent[];
    const retentionPolicies = (await rows(
      supabase.from('retention_policies').select('*').eq('organisation_id', orgId),
      'retention rules'
    )) as RetentionPolicy[];

    const messages: Message[] = messageRows.map((m) => ({ ...(m as Message), sender: byId.get(m.sender_id) }));

    // The topic list shows counts and the latest line, which the database doesn't store.
    const topics: Topic[] = topicRows.map((t) => {
      const own = messages.filter((m) => m.topic_id === t.id);
      const live = own.filter((m) => !m.is_deleted);
      const last = live[live.length - 1];
      const files = attachments.filter((a) => a.topic_id === t.id);
      return {
        ...(t as Topic),
        message_count: live.length,
        latest_message: last ? last.content || (last.message_type === 'voice' ? '🎙 Voice note' : '📎 Attachment') : undefined,
        latest_message_at: last?.created_at,
        last_activity_at: last?.created_at || t.last_activity_at || t.created_at,
        attachment_count: files.length,
        has_voice: own.some((m) => m.message_type === 'voice'),
      };
    });

    const approvals: ApprovalRequest[] = approvalRows.map((a) => ({
      ...(a as ApprovalRequest),
      steps: stepRows.filter((s) => s.request_id === a.id).sort((x, y) => x.step_order - y.step_order),
    }));

    return {
      status: 'ok',
      snapshot: {
        currentUserId: user.id,
        organisation: (org as Organisation) || {
          id: orgId,
          name: 'Your organisation',
          slug: '',
          domain: '',
          hq_location: '',
          created_at: new Date().toISOString(),
        },
        profiles,
        groups,
        groupMemberships,
        topics,
        messages,
        attachments,
        attachmentVersions,
        tasks,
        approvals,
        decisions,
        notifications,
        lifecycleRequests,
        auditEvents,
        retentionPolicies,
      },
    };
  } catch (err: any) {
    return { status: 'error', message: err?.message || 'Could not load your workspace.' };
  }
}
