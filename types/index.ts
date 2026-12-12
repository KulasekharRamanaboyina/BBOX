export type OrgRole = 'CEO' | 'HOD' | 'HR' | 'MEMBER';

export type MemberStatus = 'active' | 'suspended' | 'pending_removal' | 'offboarded';

export type TopicStatus = 'open' | 'pending_approval' | 'resolved' | 'closed';

export type PriorityLevel = 'low' | 'normal' | 'high' | 'urgent';

export type MessageType = 'text' | 'voice' | 'attachment' | 'system_event' | 'approval_action';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'changes_requested';

export type LifecycleRequestType = 'offboard' | 'remove' | 'suspend';

export type LifecycleStatus = 'pending_ceo_approval' | 'approved' | 'rejected';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  display_name: string;
  avatar_url?: string;
  phone: string;
  designation: string;
  city: string;
  availability_status: 'available' | 'in_meeting' | 'do_not_disturb' | 'offline';
  role: OrgRole;
  created_at: string;
  updated_at: string;
}

export interface Organisation {
  id: string;
  name: string;
  slug: string;
  domain: string;
  hq_location: string;
  created_at: string;
}

export interface OrganisationMembership {
  id: string;
  organisation_id: string;
  user_id: string;
  role: OrgRole;
  status: MemberStatus;
  created_at: string;
}

export interface Department {
  id: string;
  organisation_id: string;
  name: string;
  slug: string;
  hod_user_id?: string;
  description?: string;
  created_at: string;
}

export interface Group {
  id: string;
  organisation_id: string;
  department_id?: string;
  name: string;
  slug: string;
  description?: string;
  is_private: boolean;
  created_by: string;
  created_at: string;
  member_count?: number;
  /** Group profile picture (data URL in demo mode, storage URL in production) */
  avatar_url?: string;
}

export type GroupRole = 'admin' | 'member' | 'viewer';

export interface GroupMember {
  profile: Profile;
  role_in_group: GroupRole;
  joined_at: string;
}

export interface GroupMembership {
  id: string;
  group_id: string;
  user_id: string;
  role_in_group: 'admin' | 'member' | 'viewer';
  joined_at: string;
}

export interface Topic {
  id: string;
  organisation_id: string;
  group_id: string;
  department_id?: string;
  created_by: string;
  title: string;
  status: TopicStatus;
  priority: PriorityLevel;
  due_date?: string;
  is_pinned: boolean;
  last_activity_at: string;
  created_at: string;
  updated_at: string;
  // Denormalized / join fields for high-speed UI
  creator?: Profile;
  group?: Group;
  message_count?: number;
  attachment_count?: number;
  has_voice?: boolean;
  latest_message?: string;
  latest_message_at?: string;
  unread?: boolean;
}

export interface Message {
  id: string;
  topic_id: string;
  sender_id: string;
  content: string;
  message_type: MessageType;
  is_pinned: boolean;
  is_important?: boolean;
  reply_to_id?: string | null;
  reply_to_message_id?: string | null;
  sticker_id?: string | null;
  edited_at?: string | null;
  reactions?: { emoji: string; user_ids: string[] }[];
  is_deleted: boolean;
  deleted_by?: string;
  deleted_at?: string;
  deletion_reason?: string;
  created_at: string;
  updated_at: string;
  sender?: Profile;
  attachments?: Attachment[];
}

export interface Attachment {
  id: string;
  topic_id: string;
  message_id?: string;
  uploader_id: string;
  file_name: string;
  file_size: number;
  mime_type: string;
  storage_path: string;
  bucket_name: 'documents' | 'chat-attachments' | 'voice-notes';
  version: number;
  duration_seconds?: number;
  waveform_data?: number[];
  created_at: string;
  uploader?: Profile;
  versions?: AttachmentVersion[];
  // Join fields for the Files view
  topic_title?: string;
  group_id?: string;
  group_name?: string;
}

export interface AttachmentVersion {
  id: string;
  attachment_id: string;
  version: number;
  storage_path: string;
  file_size: number;
  uploaded_by: string;
  change_summary: string;
  created_at: string;
  uploader?: Profile;
}

export interface RetentionPolicy {
  id: string;
  organisation_id: string;
  entity_type: string;
  retention_days: number;
  auto_archive: boolean;
  legal_reference?: string;
}

export interface Decision {
  id: string;
  topic_id: string;
  decided_by: string;
  title: string;
  description: string;
  status: 'draft' | 'proposed' | 'ratified' | 'revoked';
  ratified_at: string;
  created_at: string;
  decider?: Profile;
}

export interface ApprovalRequest {
  id: string;
  topic_id: string;
  requester_id: string;
  title: string;
  description?: string;
  status: ApprovalStatus;
  due_date?: string;
  created_at: string;
  requester?: Profile;
  steps?: ApprovalStep[];
}

export interface ApprovalStep {
  id: string;
  request_id: string;
  approver_id: string;
  required_role?: OrgRole;
  step_order: number;
  status: ApprovalStatus;
  comments?: string;
  decided_at?: string;
  approver?: Profile;
}

export interface TaskItem {
  id: string;
  topic_id: string;
  creator_id: string;
  assignee_id: string;
  title: string;
  description?: string;
  status: 'todo' | 'in_progress' | 'completed';
  priority: PriorityLevel;
  due_date?: string;
  completed_at?: string;
  created_at: string;
  creator?: Profile;
  assignee?: Profile;
}

export interface AuditEvent {
  id: string;
  organisation_id: string;
  actor_id: string;
  action: string;
  resource_type: string;
  resource_id: string;
  metadata: Record<string, unknown>;
  ip_address?: string;
  created_at: string;
  actor?: Profile;
}

export interface EmployeeLifecycleRequest {
  id: string;
  organisation_id: string;
  target_user_id: string;
  requested_by: string;
  request_type: LifecycleRequestType;
  status: LifecycleStatus;
  reason: string;
  ceo_verified_by?: string;
  ceo_verified_at?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
  target_user?: Profile;
  requester?: Profile;
  ceo_verifier?: Profile;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  type: 'mention' | 'approval_required' | 'decision_ratified' | 'task_assigned' | 'removal_pending';
  title: string;
  body: string;
  link?: string;
  topic_id?: string;
  read: boolean;
  created_at: string;
}

export interface PermissionCheckResult {
  allowed: boolean;
  reason?: string;
}
