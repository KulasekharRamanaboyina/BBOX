import { SupabaseClient } from '@supabase/supabase-js';

/**
 * Core 5M BBOX PostgreSQL Repository
 * All queries rely on Supabase Auth + PostgreSQL RLS for authorization.
 */
export class BBoxRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async listAuthorizedGroups() {
    const { data, error } = await this.supabase
      .from('groups')
      .select('*')
      .order('name', { ascending: true });
    if (error) throw error;
    return data ?? [];
  }

  async listTopicsByGroup(groupId: string) {
    const { data, error } = await this.supabase
      .from('topics')
      .select('*')
      .eq('group_id', groupId)
      .order('last_activity_at', { ascending: false });
    if (error) throw error;
    return data ?? [];
  }

  async listMessagesByTopic(topicId: string) {
    const { data, error } = await this.supabase
      .from('messages')
      .select('*, attachments(*)')
      .eq('topic_id', topicId)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return data ?? [];
  }

  async sendMessage(params: {
    topicId: string;
    senderId: string;
    content: string;
    messageType?: 'text' | 'voice' | 'attachment' | 'system_event' | 'approval_action';
    replyToId?: string | null;
  }) {
    const { data, error } = await this.supabase
      .from('messages')
      .insert({
        topic_id: params.topicId,
        sender_id: params.senderId,
        content: params.content,
        message_type: params.messageType ?? 'text',
        reply_to_message_id: params.replyToId ?? null,
      })
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  /**
   * Sends a message carrying already-uploaded files (see lib/storage/client-uploads.ts).
   * The message row is inserted first so attachments can reference it; RLS on both
   * tables enforces group membership.
   */
  async sendMessageWithAttachments(params: {
    topicId: string;
    senderId: string;
    content: string;
    replyToId?: string | null;
    files: {
      bucket: string;
      path: string;
      fileName: string;
      mimeType: string;
      size: number;
      checksumSha256: string | null;
    }[];
  }) {
    const message = await this.sendMessage({
      topicId: params.topicId,
      senderId: params.senderId,
      content: params.content,
      messageType: 'attachment',
      replyToId: params.replyToId,
    });

    const { data: attachments, error } = await this.supabase
      .from('attachments')
      .insert(
        params.files.map((f) => ({
          topic_id: params.topicId,
          message_id: message.id,
          uploader_id: params.senderId,
          file_name: f.fileName,
          file_size: f.size,
          mime_type: f.mimeType,
          storage_provider: 'supabase_storage',
          provider_file_id: `${f.bucket}/${f.path}`,
          backup_storage_provider: null,
          checksum_sha256: f.checksumSha256,
          storage_path: f.path,
          bucket_name: f.bucket,
        }))
      )
      .select();
    if (error) throw error;

    return { ...message, attachments: attachments ?? [] };
  }

  async recordDecision(params: {
    organisationId: string;
    topicId: string;
    decidedBy: string;
    title: string;
    summary: string;
  }) {
    const { data, error } = await this.supabase
      .from('decisions')
      .insert({
        organisation_id: params.organisationId,
        topic_id: params.topicId,
        decided_by: params.decidedBy,
        title: params.title,
        summary: params.summary,
      })
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async requestEmployeeOffboarding(params: {
    organisationId: string;
    targetUserId: string;
    requestedBy: string;
    reason: string;
  }) {
    const { data, error } = await this.supabase
      .from('employee_lifecycle_requests')
      .insert({
        organisation_id: params.organisationId,
        target_user_id: params.targetUserId,
        requested_by: params.requestedBy,
        request_type: 'offboard',
        reason: params.reason,
        status: 'pending',
      })
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  async approveEmployeeOffboarding(params: {
    requestId: string;
    ceoUserId: string;
    targetUserId: string;
    organisationId: string;
  }) {
    const { data: req, error: reqErr } = await this.supabase
      .from('employee_lifecycle_requests')
      .update({
        status: 'approved',
        reviewed_by: params.ceoUserId,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', params.requestId)
      .select()
      .single();
    if (reqErr) throw reqErr;

    const { error: memberErr } = await this.supabase
      .from('organisation_memberships')
      .update({ status: 'offboarded' })
      .eq('organisation_id', params.organisationId)
      .eq('user_id', params.targetUserId);
    if (memberErr) throw memberErr;

    return req;
  }
}

export interface WorkspaceSearchResults {
  topics: Array<{ id: string; title: string; status: string; updated_at: string }>;
  messages: Array<{ id: string; topic_id: string; content: string; created_at: string }>;
  files: Array<{ id: string; topic_id: string; file_name: string; mime_type: string; created_at: string }>;
  people: Array<{ id: string; full_name: string; designation: string | null; city: string | null }>;
  decisions: Array<{ id: string; topic_id: string; title: string; summary: string; created_at: string }>;
}

export async function searchWorkspaceWithClient(
  supabase: SupabaseClient,
  rawQuery: string,
  limit = 10
): Promise<WorkspaceSearchResults> {
  const q = rawQuery.trim();
  if (q.length < 2) {
    return { topics: [], messages: [], files: [], people: [], decisions: [] };
  }

  const pattern = `%${q}%`;

  const [topicsRes, messagesRes, filesRes, peopleRes, decisionsRes] = await Promise.all([
    supabase
      .from('topics')
      .select('id, title, status, updated_at')
      .ilike('title', pattern)
      .order('updated_at', { ascending: false })
      .limit(limit),
    supabase
      .from('messages')
      .select('id, topic_id, content, created_at')
      .eq('is_deleted', false)
      .ilike('content', pattern)
      .order('created_at', { ascending: false })
      .limit(limit),
    supabase
      .from('attachments')
      .select('id, topic_id, file_name, mime_type, created_at')
      .ilike('file_name', pattern)
      .order('created_at', { ascending: false })
      .limit(limit),
    supabase
      .from('profiles')
      .select('id, full_name, designation, city')
      .ilike('full_name', pattern)
      .limit(limit),
    supabase
      .from('decisions')
      .select('id, topic_id, title, summary, created_at')
      .or(`title.ilike.${pattern},summary.ilike.${pattern}`)
      .order('created_at', { ascending: false })
      .limit(limit),
  ]);

  const firstError =
    topicsRes.error ||
    messagesRes.error ||
    filesRes.error ||
    peopleRes.error ||
    decisionsRes.error;
  if (firstError) {
    throw new Error(`Workspace search failed: ${firstError.message}`);
  }

  return {
    topics: topicsRes.data ?? [],
    messages: messagesRes.data ?? [],
    files: filesRes.data ?? [],
    people: peopleRes.data ?? [],
    decisions: decisionsRes.data ?? [],
  };
}
