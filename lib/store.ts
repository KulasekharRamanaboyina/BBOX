import {
  Profile,
  Group,
  GroupMember,
  GroupRole,
  Topic,
  Message,
  Attachment,
  AttachmentVersion,
  ApprovalRequest,
  ApprovalStep,
  ApprovalStatus,
  Decision,
  TaskItem,
  AuditEvent,
  EmployeeLifecycleRequest,
  NotificationItem,
  RetentionPolicy,
  Organisation,
  GroupMembership,
  OrgRole,
} from '@/types';
import {
  SEED_PROFILES,
  SEED_GROUPS,
  SEED_GROUP_MEMBERSHIPS,
  SEED_TOPICS,
  SEED_MESSAGES,
  SEED_ATTACHMENTS,
  SEED_ATTACHMENT_VERSIONS,
  SEED_APPROVALS,
  SEED_TASKS,
  SEED_DECISIONS,
  SEED_NOTIFICATIONS,
  SEED_LIFECYCLE_REQUESTS,
  SEED_AUDIT_EVENTS,
  SEED_RETENTION_POLICIES,
  SEED_ORGANISATION,
} from './seed-data';
import { BBOX_GOVERNANCE } from './permissions';

/** Demo mode runs entirely on the built-in example data. Live mode starts empty and is filled from Supabase. */
export const DEMO_MODE = process.env.NEXT_PUBLIC_BYPASS_AUTH === 'true';
const seed = <T,>(list: T[]): T[] => (DEMO_MODE ? [...list] : []);

const BLANK_ORGANISATION: Organisation = {
  id: '',
  name: '',
  slug: '',
  domain: '',
  hq_location: '',
  created_at: new Date(0).toISOString(),
} as Organisation;

/** Shown only for the moment before the signed-in person's profile has loaded. */
const PLACEHOLDER_USER: Profile = {
  id: '',
  email: '',
  full_name: '',
  display_name: '',
  phone: '',
  designation: '',
  city: '',
  availability_status: 'available',
  role: 'MEMBER',
  created_at: new Date(0).toISOString(),
  updated_at: new Date(0).toISOString(),
};

/**
 * 5M BBOX Core Governance Store
 * Enforces PostgreSQL RLS logic, HR boundary confinement, and CEO approval constraints
 */
export class BBoxDataStore {
  private profiles: Profile[] = seed(SEED_PROFILES);
  private groups: Group[] = seed(SEED_GROUPS);
  private groupMemberships: GroupMembership[] = seed(SEED_GROUP_MEMBERSHIPS);
  private topics: Topic[] = seed(SEED_TOPICS);
  private messages: Message[] = seed(SEED_MESSAGES);
  private attachments: Attachment[] = seed(SEED_ATTACHMENTS);
  private attachmentVersions: AttachmentVersion[] = seed(SEED_ATTACHMENT_VERSIONS);
  private approvals: ApprovalRequest[] = seed(SEED_APPROVALS);
  private decisions: Decision[] = seed(SEED_DECISIONS);
  private tasks: TaskItem[] = seed(SEED_TASKS);
  private organisation: Organisation = DEMO_MODE ? { ...SEED_ORGANISATION } : { ...BLANK_ORGANISATION };
  private notifications: NotificationItem[] = seed(SEED_NOTIFICATIONS);
  private lifecycleRequests: EmployeeLifecycleRequest[] = seed(SEED_LIFECYCLE_REQUESTS);
  private auditEvents: AuditEvent[] = seed(SEED_AUDIT_EVENTS);
  private retentionPolicies: RetentionPolicy[] = DEMO_MODE ? SEED_RETENTION_POLICIES.map((p) => ({ ...p })) : [];

  // Demo: Rajesh Singhania (CEO). Live: set to the signed-in person by hydrateLive().
  private currentUserId: string = DEMO_MODE ? 'a1111111-1111-1111-1111-111111111111' : '';

  /** Replace everything with what Supabase returned for the signed-in person. */
  public hydrateLive(snap: {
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
  }): void {
    this.currentUserId = snap.currentUserId;
    this.organisation = { ...snap.organisation };
    this.profiles = snap.profiles;
    this.groups = snap.groups;
    this.groupMemberships = snap.groupMemberships;
    this.topics = snap.topics;
    this.messages = snap.messages;
    this.attachments = snap.attachments;
    this.attachmentVersions = snap.attachmentVersions;
    this.tasks = snap.tasks;
    this.approvals = snap.approvals;
    this.decisions = snap.decisions;
    this.notifications = snap.notifications;
    this.lifecycleRequests = snap.lifecycleRequests;
    this.auditEvents = snap.auditEvents;
    this.retentionPolicies = snap.retentionPolicies;
  }

  /** Add a message that was saved to (or arrived from) Supabase, and refresh its topic's summary. */
  public ingestMessage(message: Message): void {
    if (!this.messages.some((m) => m.id === message.id)) this.messages.push(message);
    (message.attachments || []).forEach((a) => {
      if (!this.attachments.some((x) => x.id === a.id)) this.attachments.push(a);
    });
    const topic = this.topics.find((t) => t.id === message.topic_id);
    if (!topic) return;
    const live = this.messages.filter((m) => m.topic_id === topic.id && !m.is_deleted);
    topic.message_count = live.length;
    topic.latest_message = message.content || (message.message_type === 'voice' ? '🎙 Voice note' : '📎 Attachment');
    topic.latest_message_at = message.created_at;
    topic.last_activity_at = message.created_at;
    topic.attachment_count = this.attachments.filter((a) => a.topic_id === topic.id).length;
  }

  // ------------------------------------------------------------------
  // Authentication & Role Simulation
  // ------------------------------------------------------------------
  public getCurrentUser(): Profile {
    const user = this.profiles.find((p) => p.id === this.currentUserId);
    if (!user) {
      return DEMO_MODE && this.profiles[0] ? this.profiles[0] : PLACEHOLDER_USER;
    }
    return user;
  }

  public switchUser(userId: string): Profile {
    const user = this.profiles.find((p) => p.id === userId);
    if (!user) {
      throw new Error(`User with ID ${userId} not found`);
    }
    this.currentUserId = userId;
    return user;
  }

  public switchRole(role: OrgRole): Profile {
    const targetUser = this.profiles.find((p) => p.role === role);
    if (!targetUser) {
      throw new Error(`No demo user found with role ${role}`);
    }
    this.currentUserId = targetUser.id;
    return targetUser;
  }

  public getAllProfiles(): Profile[] {
    return [...this.profiles];
  }

  public updateProfileAvatar(userId: string, avatarUrl: string): Profile {
    const profile = this.profiles.find((p) => p.id === userId);
    if (!profile) {
      throw new Error(`User with ID ${userId} not found`);
    }
    profile.avatar_url = avatarUrl;
    profile.updated_at = new Date().toISOString();

    // Log audit event
    this.recordAuditEvent('PROFILE_AVATAR_UPLOAD', 'profile', userId, {
      user_name: profile.full_name,
      avatar_updated: true,
    });

    return { ...profile };
  }

  /**
   * Self-service profile edits. Only personal fields can be changed here;
   * name, role, job title and email are managed by the organisation.
   */
  public updateProfile(
    userId: string,
    updates: Partial<Pick<Profile, 'display_name' | 'city' | 'phone' | 'avatar_url' | 'availability_status'>>
  ): Profile {
    const profile = this.profiles.find((p) => p.id === userId);
    if (!profile) {
      throw new Error(`User with ID ${userId} not found`);
    }
    const actor = this.getCurrentUser();
    if (actor.id !== userId && actor.role !== 'CEO') {
      throw new Error('You can only edit your own profile.');
    }
    const allowed = ['display_name', 'city', 'phone', 'avatar_url', 'availability_status'] as const;
    const changed: string[] = [];
    for (const key of allowed) {
      if (!(key in updates)) continue;
      const next = (updates as any)[key];
      const value = typeof next === 'string' ? next.trim() : next;
      if (key === 'display_name' && !value) throw new Error('Your display name can’t be empty.');
      if ((profile as any)[key] !== (value || undefined)) {
        (profile as any)[key] = value || (key === 'display_name' ? profile.full_name : undefined);
        changed.push(key === 'avatar_url' ? 'photo' : key.replace('_', ' '));
      }
    }
    if (changed.length) {
      profile.updated_at = new Date().toISOString();
      // Log which fields changed, never the values (photos are large and phone numbers are personal).
      this.recordAuditEvent('PROFILE_UPDATED', 'profile', userId, { user_name: profile.full_name, changed: changed.join(', ') });
    }
    return { ...profile };
  }

  public inviteEmployee(data: {
    full_name: string;
    email: string;
    designation: string;
    department?: string;
    role: OrgRole;
    phone?: string;
    city?: string;
    avatar_url?: string;
  }): Profile {
    const actor = this.getCurrentUser();
    // Rule #2: Only CEO and HOD can invite team members
    if (actor.role !== 'CEO' && actor.role !== 'HOD') {
      throw new Error('SECURITY RESTRICTION: Only CEO and HOD roles can invite or onboard new team members.');
    }

    const newProfile: Profile = {
      id: `emp_${Date.now()}`,
      full_name: data.full_name,
      display_name: `${data.full_name.split(' ')[0]} (${data.role})`,
      email: data.email,
      designation: data.designation,
      role: data.role,
      phone: data.phone || '',
      city: data.city || 'Hyderabad',
      availability_status: 'available',
      avatar_url: data.avatar_url,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    this.profiles.push(newProfile);

    // Add to General group automatically
    const generalGroup = this.groups.find((g) => g.name.toLowerCase().includes('general') || g.slug === 'general');
    if (generalGroup) {
      this.groupMemberships.push({
        id: `gm_${Date.now()}`,
        group_id: generalGroup.id,
        user_id: newProfile.id,
        role_in_group: 'member',
        joined_at: new Date().toISOString(),
      });
    }

    // Log immutable audit event
    this.recordAuditEvent('EMPLOYEE_INVITED', 'profile', newProfile.id, {
      invited_email: data.email,
      invited_role: data.role,
      invited_by: actor.full_name,
    });

    return { ...newProfile };
  }

  // ------------------------------------------------------------------
  // Groups & Access Checks
  // ------------------------------------------------------------------
  public isUserGroupMember(groupId: string, userId: string = this.currentUserId): boolean {
    return this.groupMemberships.some((gm) => gm.group_id === groupId && gm.user_id === userId);
  }

  public getGroupsForCurrentUser(): Group[] {
    const user = this.getCurrentUser();
    return this.groups.filter((group) => {
      const isMember = this.isUserGroupMember(group.id, user.id);
      const perm = BBOX_GOVERNANCE.canAccessGroupContent(user.role, isMember, group.is_private);
      return perm.allowed;
    });
  }

  public createGroup(
    name: string,
    description: string,
    isPrivate: boolean = true,
    options: { avatarUrl?: string; members?: Array<{ userId: string; role: GroupRole }> } = {}
  ): Group {
    const user = this.getCurrentUser();
    const perm = BBOX_GOVERNANCE.canCreateGroup(user.role);
    if (!perm.allowed) {
      throw new Error(perm.reason);
    }
    const formatted = this.normaliseGroupName(name);
    if (this.groups.some((g) => g.name.toLowerCase() === formatted.toLowerCase())) {
      throw new Error(`A group called ${formatted.replace(/^#/, '')} already exists.`);
    }

    const now = new Date().toISOString();
    const newGroup: Group = {
      id: `g_${Date.now()}`,
      organisation_id: this.organisation.id,
      name: formatted,
      slug: formatted.replace(/^#/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      description: description.trim(),
      is_private: isPrivate,
      created_by: user.id,
      created_at: now,
      avatar_url: options.avatarUrl,
      member_count: 1,
    };

    this.groups.push(newGroup);
    // The creator is always an admin.
    this.groupMemberships.push({ id: `gm_${Date.now()}`, group_id: newGroup.id, user_id: user.id, role_in_group: 'admin', joined_at: now });
    (options.members || [])
      .filter((m) => m.userId !== user.id && this.profiles.some((p) => p.id === m.userId))
      .forEach((m, i) => {
        this.groupMemberships.push({ id: `gm_${Date.now()}_${i}`, group_id: newGroup.id, user_id: m.userId, role_in_group: m.role, joined_at: now });
      });
    this.syncMemberCount(newGroup.id);

    this.recordAuditEvent('GROUP_CREATED', 'group', newGroup.id, {
      name: formatted,
      creator: user.full_name,
      role: user.role,
      members: newGroup.member_count,
    });

    return { ...newGroup };
  }

  // ------------------------------------------------------------------
  // Group profile & membership management
  // ------------------------------------------------------------------
  public normaliseGroupName(name: string) {
    const clean = name.trim().replace(/^#+/, '').replace(/\s+/g, '-');
    if (!clean) throw new Error('Give the group a name.');
    if (clean.length > 40) throw new Error('Keep the group name under 40 characters.');
    return `#${clean}`;
  }

  private syncMemberCount(groupId: string) {
    const g = this.groups.find((x) => x.id === groupId);
    if (g) g.member_count = this.groupMemberships.filter((m) => m.group_id === groupId).length;
  }

  public getGroupById(groupId: string): Group | undefined {
    const g = this.groups.find((x) => x.id === groupId);
    return g ? { ...g } : undefined;
  }

  /** Position of the group in the org-wide list, used to give each group a stable colour. */
  public getGroupIndex(groupId: string): number {
    return Math.max(0, this.groups.findIndex((g) => g.id === groupId));
  }

  public getGroupMembers(groupId: string): GroupMember[] {
    const order: Record<GroupRole, number> = { admin: 0, member: 1, viewer: 2 };
    return this.groupMemberships
      .filter((m) => m.group_id === groupId)
      .map((m) => ({ profile: this.profiles.find((p) => p.id === m.user_id)!, role_in_group: m.role_in_group, joined_at: m.joined_at }))
      .filter((m) => !!m.profile)
      .sort((a, b) => order[a.role_in_group] - order[b.role_in_group] || a.profile.full_name.localeCompare(b.profile.full_name));
  }

  /** CEO, or an admin of this group who is allowed to manage membership. */
  public canManageGroup(groupId: string, userId: string = this.currentUserId): boolean {
    const user = this.profiles.find((p) => p.id === userId);
    if (!user) return false;
    const isAdmin = this.groupMemberships.some((m) => m.group_id === groupId && m.user_id === userId && m.role_in_group === 'admin');
    return BBOX_GOVERNANCE.canManageGroupMembership(user.role, isAdmin).allowed;
  }

  private assertCanManage(groupId: string) {
    if (!this.groups.some((g) => g.id === groupId)) throw new Error('Group not found');
    if (!this.canManageGroup(groupId)) {
      throw new Error('Only the CEO and group admins who are department heads can change this group.');
    }
  }

  public updateGroup(groupId: string, patch: { name?: string; description?: string; is_private?: boolean; avatar_url?: string | null }): Group {
    this.assertCanManage(groupId);
    const g = this.groups.find((x) => x.id === groupId)!;
    const changes: string[] = [];
    if (patch.name !== undefined) {
      const formatted = this.normaliseGroupName(patch.name);
      if (formatted !== g.name) {
        if (this.groups.some((x) => x.id !== groupId && x.name.toLowerCase() === formatted.toLowerCase())) {
          throw new Error(`A group called ${formatted.replace(/^#/, '')} already exists.`);
        }
        g.name = formatted;
        g.slug = formatted.replace(/^#/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
        changes.push('name');
      }
    }
    if (patch.description !== undefined && patch.description.trim() !== (g.description || '')) {
      g.description = patch.description.trim();
      changes.push('description');
    }
    if (patch.is_private !== undefined && patch.is_private !== g.is_private) {
      g.is_private = patch.is_private;
      changes.push('privacy');
    }
    if (patch.avatar_url !== undefined && (patch.avatar_url || undefined) !== g.avatar_url) {
      g.avatar_url = patch.avatar_url || undefined;
      changes.push('photo');
    }
    if (changes.length) {
      this.recordAuditEvent('GROUP_UPDATED', 'group', groupId, { name: g.name, changed: changes.join(', '), by: this.getCurrentUser().full_name });
    }
    return { ...g };
  }

  public addGroupMembers(groupId: string, userIds: string[], role: GroupRole = 'member'): void {
    this.assertCanManage(groupId);
    const now = new Date().toISOString();
    const added: string[] = [];
    userIds.forEach((uid, i) => {
      if (this.isUserGroupMember(groupId, uid)) return;
      const p = this.profiles.find((x) => x.id === uid);
      if (!p) return;
      this.groupMemberships.push({ id: `gm_${Date.now()}_${i}`, group_id: groupId, user_id: uid, role_in_group: role, joined_at: now });
      added.push(p.full_name);
    });
    this.syncMemberCount(groupId);
    if (added.length) {
      this.recordAuditEvent('GROUP_MEMBERS_ADDED', 'group', groupId, { members: added.join(', '), role, by: this.getCurrentUser().full_name });
    }
  }

  public setGroupMemberRole(groupId: string, userId: string, role: GroupRole): void {
    this.assertCanManage(groupId);
    const m = this.groupMemberships.find((x) => x.group_id === groupId && x.user_id === userId);
    if (!m) throw new Error('That person is not in this group.');
    if (m.role_in_group === role) return;
    const admins = this.groupMemberships.filter((x) => x.group_id === groupId && x.role_in_group === 'admin');
    if (m.role_in_group === 'admin' && admins.length === 1) {
      throw new Error('A group needs at least one admin. Make someone else an admin first.');
    }
    m.role_in_group = role;
    this.recordAuditEvent('GROUP_ROLE_CHANGED', 'group', groupId, {
      member: this.profiles.find((p) => p.id === userId)?.full_name,
      role,
      by: this.getCurrentUser().full_name,
    });
  }

  public removeGroupMember(groupId: string, userId: string): void {
    this.assertCanManage(groupId);
    const m = this.groupMemberships.find((x) => x.group_id === groupId && x.user_id === userId);
    if (!m) return;
    const admins = this.groupMemberships.filter((x) => x.group_id === groupId && x.role_in_group === 'admin');
    if (m.role_in_group === 'admin' && admins.length === 1) {
      throw new Error('You can’t remove the only admin. Make someone else an admin first.');
    }
    this.groupMemberships = this.groupMemberships.filter((x) => x !== m);
    this.syncMemberCount(groupId);
    this.recordAuditEvent('GROUP_MEMBER_REMOVED', 'group', groupId, {
      member: this.profiles.find((p) => p.id === userId)?.full_name,
      by: this.getCurrentUser().full_name,
    });
  }

  // ------------------------------------------------------------------
  // Topics & Middle Column Inbox
  // ------------------------------------------------------------------
  public getTopicsForGroup(groupId: string): Topic[] {
    const user = this.getCurrentUser();
    const isMember = this.isUserGroupMember(groupId, user.id);
    const perm = BBOX_GOVERNANCE.canAccessGroupContent(user.role, isMember);

    // CRITICAL: HR or Member without membership cannot access!
    if (!perm.allowed) {
      throw new Error(perm.reason);
    }

    return this.topics
      .filter((t) => t.group_id === groupId)
      .map((t) => ({
        ...t,
        creator: this.profiles.find((p) => p.id === t.created_by),
      }));
  }

  public createTopic(
    groupId: string,
    title: string,
    priority: Topic['priority'] = 'normal',
    initialMessage?: string
  ): Topic {
    const user = this.getCurrentUser();
    const isMember = this.isUserGroupMember(groupId, user.id);
    const perm = BBOX_GOVERNANCE.canAccessGroupContent(user.role, isMember);

    if (!perm.allowed) {
      throw new Error(perm.reason);
    }

    const newTopic: Topic = {
      id: `t_${Date.now()}`,
      organisation_id: this.organisation.id,
      group_id: groupId,
      created_by: user.id,
      title,
      status: 'open',
      priority,
      is_pinned: false,
      last_activity_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      message_count: initialMessage ? 1 : 0,
      attachment_count: 0,
      has_voice: false,
      latest_message: initialMessage || 'Topic initialized',
      creator: user,
    };

    this.topics.unshift(newTopic);

    if (initialMessage) {
      this.sendMessage(newTopic.id, initialMessage, 'text');
    }

    this.recordAuditEvent('TOPIC_CREATED', 'topic', newTopic.id, {
      title,
      groupId,
      creator: user.full_name,
    });

    return newTopic;
  }

  // ------------------------------------------------------------------
  // Messages & Right Column Chat
  // ------------------------------------------------------------------
  public getMessagesForTopic(topicId: string): Message[] {
    const topic = this.topics.find((t) => t.id === topicId);
    if (!topic) {
      throw new Error('Topic not found');
    }

    const user = this.getCurrentUser();
    const isMember = this.isUserGroupMember(topic.group_id, user.id);
    const perm = BBOX_GOVERNANCE.canAccessGroupContent(user.role, isMember);

    // CRITICAL: HR or Member without membership cannot access!
    if (!perm.allowed) {
      throw new Error(perm.reason);
    }

    return this.messages
      .filter((m) => m.topic_id === topicId)
      .map((m) => ({
        ...m,
        sender: this.profiles.find((p) => p.id === m.sender_id),
        attachments: this.attachments.filter((a) => a.message_id === m.id),
      }));
  }

  public sendMessage(
    topicId: string,
    content: string,
    messageType: Message['message_type'] = 'text',
    attachment?: Partial<Attachment> | Partial<Attachment>[]
  ): Message {
    const topic = this.topics.find((t) => t.id === topicId);
    if (!topic) {
      throw new Error('Topic not found');
    }

    const user = this.getCurrentUser();
    const isMember = this.isUserGroupMember(topic.group_id, user.id);
    const perm = BBOX_GOVERNANCE.canAccessGroupContent(user.role, isMember);

    if (!perm.allowed) {
      throw new Error(perm.reason);
    }

    const newMessage: Message = {
      id: `m_${Date.now()}`,
      topic_id: topicId,
      sender_id: user.id,
      content,
      message_type: messageType,
      is_pinned: false,
      is_deleted: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      sender: user,
    };

    this.messages.push(newMessage);

    const incoming = attachment ? (Array.isArray(attachment) ? attachment : [attachment]) : [];
    if (incoming.length > 0) {
      newMessage.attachments = incoming.map((att, i) => {
        const newAtt: Attachment = {
          id: `att_${Date.now()}_${i}`,
          topic_id: topicId,
          message_id: newMessage.id,
          uploader_id: user.id,
          file_name: att.file_name || 'attachment',
          file_size: att.file_size || 1024,
          mime_type: att.mime_type || 'application/octet-stream',
          storage_path: att.storage_path || `uploads/${att.file_name}`,
          bucket_name: att.bucket_name || 'chat-attachments',
          version: 1,
          duration_seconds: att.duration_seconds,
          waveform_data: att.waveform_data,
          created_at: new Date().toISOString(),
          uploader: user,
        };
        this.attachments.push(newAtt);
        return newAtt;
      });
      topic.attachment_count = (topic.attachment_count || 0) + incoming.length;
      if (messageType === 'voice') {
        topic.has_voice = true;
      } else {
        // Shared documents are part of the record; voice notes are conversation, not files.
        this.recordAuditEvent('FILE_SHARED', 'attachment', newMessage.attachments[0].id, {
          fileName: newMessage.attachments.map((a) => a.file_name).join(', '),
          count: newMessage.attachments.length,
          topicId,
        });
      }
    }

    topic.message_count = (topic.message_count || 0) + 1;
    topic.latest_message =
      content || (incoming.length > 0 ? `📎 ${incoming.map((a) => a.file_name).join(', ')}` : content);
    topic.last_activity_at = newMessage.created_at;

    return newMessage;
  }

  /**
   * CRITICAL GOVERNANCE:
   * MEMBER has 0% delete power.
   * Only CEO and HOD can soft-delete with mandatory audit reason.
   */
  public softDeleteMessage(messageId: string, reason: string): Message {
    const user = this.getCurrentUser();
    const perm = BBOX_GOVERNANCE.canDeleteMessage(user.role);

    if (!perm.allowed) {
      throw new Error(perm.reason);
    }

    if (!reason || reason.trim().length < 5) {
      throw new Error('Executive message redaction requires a valid audit reason (min 5 characters).');
    }

    const messageIndex = this.messages.findIndex((m) => m.id === messageId);
    if (messageIndex === -1) {
      throw new Error('Message not found');
    }

    const message = this.messages[messageIndex];
    message.is_deleted = true;
    message.deleted_by = user.id;
    message.deleted_at = new Date().toISOString();
    message.deletion_reason = reason;

    // Record immutable audit event
    this.recordAuditEvent('MESSAGE_SOFT_DELETED', 'message', messageId, {
      topicId: message.topic_id,
      deletedBy: user.full_name,
      role: user.role,
      reason,
      originalLength: message.content.length,
    });

    return message;
  }

  // ------------------------------------------------------------------
  // Employee Lifecycle: Verified CEO Approval
  // ------------------------------------------------------------------
  /** Names of the groups a person belongs to (used to show offboarding impact). */
  public getGroupNamesForUser(userId: string): string[] {
    const ids = new Set(this.groupMemberships.filter((gm) => gm.user_id === userId).map((gm) => gm.group_id));
    return this.groups.filter((g) => ids.has(g.id)).map((g) => g.name);
  }

  /**
   * What someone is up to, as far as the current user is allowed to see:
   * only topics in groups the viewer can open are counted.
   */
  public getPersonActivity(userId: string): {
    openTasks: Array<{ id: string; title: string; status: TaskItem['status']; due_date?: string; topic_id: string; topic_title: string }>;
    lastMessage: { at: string; topic_id: string; topic_title: string; group_name: string } | null;
    messagesLast30d: number;
    sharedGroups: string[];
  } {
    const viewer = this.getCurrentUser();
    const visibleGroups = new Map(this.getGroupsForCurrentUser().map((g) => [g.id, g]));
    const visibleTopics = new Map(this.topics.filter((t) => visibleGroups.has(t.group_id)).map((t) => [t.id, t]));

    const openTasks = this.tasks
      .filter((t) => t.assignee_id === userId && t.status !== 'completed' && visibleTopics.has(t.topic_id))
      .sort((a, b) => (a.due_date || '9999').localeCompare(b.due_date || '9999'))
      .map((t) => ({
        id: t.id,
        title: t.title,
        status: t.status,
        due_date: t.due_date,
        topic_id: t.topic_id,
        topic_title: visibleTopics.get(t.topic_id)!.title,
      }));

    const theirs = this.messages.filter((m) => m.sender_id === userId && !m.is_deleted && visibleTopics.has(m.topic_id));
    const latest = theirs.reduce<Message | null>((best, m) => (!best || m.created_at > best.created_at ? m : best), null);
    const since = Date.now() - 30 * 24 * 3600 * 1000;

    const mine = new Set(this.groupMemberships.filter((gm) => gm.user_id === viewer.id).map((gm) => gm.group_id));
    const sharedGroups =
      userId === viewer.id
        ? []
        : this.groups
            .filter((g) => mine.has(g.id) && this.groupMemberships.some((gm) => gm.group_id === g.id && gm.user_id === userId))
            .map((g) => g.name);

    return {
      openTasks,
      lastMessage: latest
        ? (() => {
            const topic = visibleTopics.get(latest.topic_id)!;
            return { at: latest.created_at, topic_id: topic.id, topic_title: topic.title, group_name: visibleGroups.get(topic.group_id)?.name || '' };
          })()
        : null,
      messagesLast30d: theirs.filter((m) => new Date(m.created_at).getTime() >= since).length,
      sharedGroups,
    };
  }

  public getLifecycleRequests(): EmployeeLifecycleRequest[] {
    const user = this.getCurrentUser();
    if (user.role !== 'CEO' && user.role !== 'HR') {
      return [];
    }

    return this.lifecycleRequests.map((req) => ({
      ...req,
      target_user: this.profiles.find((p) => p.id === req.target_user_id),
      requester: this.profiles.find((p) => p.id === req.requested_by),
      ceo_verifier: req.ceo_verified_by ? this.profiles.find((p) => p.id === req.ceo_verified_by) : undefined,
    }));
  }

  public initiateEmployeeRemoval(targetUserId: string, reason: string): EmployeeLifecycleRequest {
    const user = this.getCurrentUser();
    const perm = BBOX_GOVERNANCE.canInitiateEmployeeRemoval(user.role);

    if (!perm.allowed) {
      throw new Error(perm.reason);
    }

    const targetUser = this.profiles.find((p) => p.id === targetUserId);
    if (!targetUser) {
      throw new Error('Target employee not found');
    }

    const newRequest: EmployeeLifecycleRequest = {
      id: `lcr_${Date.now()}`,
      organisation_id: this.organisation.id,
      target_user_id: targetUserId,
      requested_by: user.id,
      request_type: 'offboard',
      status: 'pending_ceo_approval',
      reason,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      target_user: targetUser,
      requester: user,
    };

    this.lifecycleRequests.unshift(newRequest);

    this.recordAuditEvent('OFFBOARDING_REQUESTED', 'employee_lifecycle_request', newRequest.id, {
      targetUser: targetUser.full_name,
      requestedBy: user.full_name,
      role: user.role,
      reason,
      status: 'pending_ceo_approval',
    });

    return newRequest;
  }

  /**
   * CRITICAL: STRICT CEO APPROVAL ENFORCEMENT
   * Only CEO can approve or reject employee offboarding requests!
   */
  public verifyCeoApproval(requestId: string, approve: boolean, notes?: string): EmployeeLifecycleRequest {
    const user = this.getCurrentUser();
    const perm = BBOX_GOVERNANCE.canApproveEmployeeRemoval(user.role);

    if (!perm.allowed) {
      throw new Error(perm.reason);
    }

    const requestIndex = this.lifecycleRequests.findIndex((r) => r.id === requestId);
    if (requestIndex === -1) {
      throw new Error('Lifecycle request not found');
    }

    const request = this.lifecycleRequests[requestIndex];
    request.status = approve ? 'approved' : 'rejected';
    request.ceo_verified_by = user.id;
    request.ceo_verified_at = new Date().toISOString();
    request.notes = notes;
    request.updated_at = new Date().toISOString();

    if (approve) {
      // Deactivate target profile
      const targetUser = this.profiles.find((p) => p.id === request.target_user_id);
      if (targetUser) {
        targetUser.availability_status = 'offline';
      }
    }

    this.recordAuditEvent(
      approve ? 'OFFBOARDING_VERIFIED_CEO' : 'OFFBOARDING_REJECTED_CEO',
      'employee_lifecycle_request',
      requestId,
      {
        targetUser: this.profiles.find((p) => p.id === request.target_user_id)?.full_name,
        verifiedBy: user.full_name,
        action: approve ? 'APPROVED' : 'REJECTED',
        notes: notes || 'No notes provided',
      }
    );

    return request;
  }

  // ------------------------------------------------------------------
  // Phase 3 Official Workflows: Approval Centre
  // Configurable approval authority, traceable steps, multi-step review
  // ------------------------------------------------------------------
  public getApprovalRequests(topicId?: string): ApprovalRequest[] {
    let list = this.approvals;
    if (topicId) {
      list = list.filter((a) => a.topic_id === topicId);
    }
    return list.map((a) => ({
      ...a,
      requester: this.profiles.find((p) => p.id === a.requester_id),
      steps: a.steps?.map((s) => ({
        ...s,
        approver: this.profiles.find((p) => p.id === s.approver_id),
      })),
    }));
  }

  public createApprovalRequest(
    topicId: string,
    title: string,
    description: string,
    stepConfigs: Array<{ approverId: string; requiredRole?: OrgRole; stepOrder: number }>
  ): ApprovalRequest {
    const user = this.getCurrentUser();
    const topic = this.topics.find((t) => t.id === topicId);
    if (!topic) {
      throw new Error('Topic not found');
    }

    const newRequestId = `appr_${Date.now()}`;
    const steps: ApprovalStep[] = stepConfigs.map((cfg, idx) => ({
      id: `step_${Date.now()}_${idx + 1}`,
      request_id: newRequestId,
      approver_id: cfg.approverId,
      required_role: cfg.requiredRole,
      step_order: cfg.stepOrder,
      status: 'pending',
    }));

    const newApproval: ApprovalRequest = {
      id: newRequestId,
      topic_id: topicId,
      requester_id: user.id,
      title,
      description,
      status: 'pending',
      created_at: new Date().toISOString(),
      steps,
      requester: user,
    };

    this.approvals.unshift(newApproval);
    topic.status = 'pending_approval';

    // Notify first approver
    if (steps.length > 0) {
      this.notifications.unshift({
        id: `notif_${Date.now()}`,
        user_id: steps[0].approver_id,
        type: 'approval_required',
        title: `Approval Required: ${title}`,
        body: `${user.full_name} submitted formal approval request for topic: ${topic.title}`,
        topic_id: topicId,
        read: false,
        created_at: new Date().toISOString(),
      });
    }

    this.recordAuditEvent('APPROVAL_REQUEST_SUBMITTED', 'approval_request', newRequestId, {
      title,
      topicId,
      stepsCount: steps.length,
      requester: user.full_name,
    });

    return newApproval;
  }

  /**
   * Process an approval step with configurable approval authority
   */
  public processApprovalStep(
    stepId: string,
    action: 'approved' | 'rejected' | 'changes_requested',
    comments?: string
  ): ApprovalRequest {
    const user = this.getCurrentUser();
    let parentRequest: ApprovalRequest | undefined;
    let targetStep: ApprovalStep | undefined;

    for (const req of this.approvals) {
      const step = req.steps?.find((s) => s.id === stepId);
      if (step) {
        parentRequest = req;
        targetStep = step;
        break;
      }
    }

    if (!parentRequest || !targetStep) {
      throw new Error('Approval step not found');
    }

    // Configurable Authority Check:
    // User must be the designated approver OR match the required role
    const isDesignatedUser = targetStep.approver_id === user.id;
    const matchesRequiredRole = targetStep.required_role && user.role === targetStep.required_role;

    if (!isDesignatedUser && !matchesRequiredRole && user.role !== 'CEO') {
      throw new Error(
        `GOVERNANCE RESTRICTION: You do not have approval authority for this step. Designated approver: ${targetStep.approver_id} (Role: ${targetStep.required_role || 'Specific Staff'}).`
      );
    }

    targetStep.status = action;
    targetStep.comments = comments;
    targetStep.decided_at = new Date().toISOString();

    if (action === 'rejected') {
      parentRequest.status = 'rejected';
    } else if (action === 'changes_requested') {
      parentRequest.status = 'changes_requested';
    } else if (action === 'approved') {
      // Check if all steps are approved
      const allApproved = parentRequest.steps?.every((s) => s.status === 'approved');
      if (allApproved) {
        parentRequest.status = 'approved';
        // Auto-ratify as official decision
        this.ratifyDecision(
          parentRequest.topic_id,
          parentRequest.title,
          `Official decision approved through multi-step review: ${comments || 'All approval criteria satisfied.'}`
        );
      } else {
        // Hand over to the next approver in order
        const next = [...(parentRequest.steps || [])]
          .sort((x, y) => x.step_order - y.step_order)
          .find((s) => s.status === 'pending');
        if (next) {
          this.notifications.unshift({
            id: `notif_${Date.now()}`,
            user_id: next.approver_id,
            type: 'approval_required',
            title: `Approval Required: ${parentRequest.title}`,
            body: `${user.full_name} approved their step. It now needs your sign-off.`,
            topic_id: parentRequest.topic_id,
            read: false,
            created_at: new Date().toISOString(),
          });
        }
      }
    }

    this.recordAuditEvent('APPROVAL_STEP_PROCESSED', 'approval_step', stepId, {
      requestId: parentRequest.id,
      action,
      approver: user.full_name,
      role: user.role,
      comments: comments || 'No comments',
    });

    return parentRequest;
  }

  // ------------------------------------------------------------------
  // Phase 3 Official Workflows: Decisions Hub
  // Pinned traceable official outcomes
  // ------------------------------------------------------------------
  public getDecisionsForTopic(topicId: string): Decision[] {
    return this.decisions
      .filter((d) => d.topic_id === topicId)
      .map((d) => ({
        ...d,
        decider: this.profiles.find((p) => p.id === d.decided_by),
      }));
  }

  public ratifyDecision(topicId: string, title: string, description: string): Decision {
    const user = this.getCurrentUser();
    const newDecision: Decision = {
      id: `dec_${Date.now()}`,
      topic_id: topicId,
      decided_by: user.id,
      title,
      description,
      status: 'ratified',
      ratified_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      decider: user,
    };

    this.decisions.unshift(newDecision);

    const topic = this.topics.find((t) => t.id === topicId);
    if (topic) {
      topic.status = 'resolved';
    }

    this.recordAuditEvent('DECISION_RATIFIED', 'decision', newDecision.id, {
      title,
      topicId,
      decidedBy: user.full_name,
    });

    return newDecision;
  }

  // ------------------------------------------------------------------
  // Phase 3 Official Workflows: Tasks & "My Actions"
  // ------------------------------------------------------------------
  public getTasks(topicId?: string): TaskItem[] {
    let list = this.tasks;
    if (topicId) {
      list = list.filter((t) => t.topic_id === topicId);
    }
    return list.map((t) => ({
      ...t,
      creator: this.profiles.find((p) => p.id === t.creator_id),
      assignee: this.profiles.find((p) => p.id === t.assignee_id),
    }));
  }

  public getMyActions(): TaskItem[] {
    const user = this.getCurrentUser();
    return this.getTasks().filter((t) => t.assignee_id === user.id);
  }

  public createTask(
    topicId: string,
    assigneeId: string,
    title: string,
    priority: TaskItem['priority'] = 'normal',
    dueDate?: string
  ): TaskItem {
    const user = this.getCurrentUser();
    const newTask: TaskItem = {
      id: `tsk_${Date.now()}`,
      topic_id: topicId,
      creator_id: user.id,
      assignee_id: assigneeId,
      title,
      status: 'todo',
      priority,
      due_date: dueDate,
      created_at: new Date().toISOString(),
      creator: user,
      assignee: this.profiles.find((p) => p.id === assigneeId),
    };

    this.tasks.unshift(newTask);
    this.recordAuditEvent('TASK_ASSIGNED', 'task', newTask.id, {
      title,
      topicId,
      assignee: newTask.assignee?.full_name || 'someone',
      priority,
      ...(dueDate ? { due: dueDate } : {}),
    });

    // Notify assignee
    this.notifications.unshift({
      id: `notif_${Date.now()}`,
      user_id: assigneeId,
      type: 'task_assigned',
      title: 'New Action Item Assigned',
      body: `${user.full_name} assigned action: "${title}"`,
      topic_id: topicId,
      read: false,
      created_at: new Date().toISOString(),
    });

    return newTask;
  }

  public updateTaskStatus(taskId: string, status: TaskItem['status']): TaskItem {
    const task = this.tasks.find((t) => t.id === taskId);
    if (!task) {
      throw new Error('Task not found');
    }

    const from = task.status;
    task.status = status;
    if (from !== status) {
      this.recordAuditEvent('TASK_STATUS_CHANGED', 'task', taskId, {
        title: task.title,
        topicId: task.topic_id,
        from,
        to: status,
        assignee: this.profiles.find((p) => p.id === task.assignee_id)?.full_name,
      });
    }
    if (status === 'completed') {
      task.completed_at = new Date().toISOString();
    } else {
      task.completed_at = undefined;
    }

    return task;
  }

  // ------------------------------------------------------------------
  // Phase 3 Official Workflows: Notifications
  // ------------------------------------------------------------------
  public getNotifications(): NotificationItem[] {
    const user = this.getCurrentUser();
    return this.notifications.filter((n) => n.user_id === user.id);
  }

  public markNotificationAsRead(id: string): void {
    const notif = this.notifications.find((n) => n.id === id);
    if (notif) {
      notif.read = true;
    }
  }

  // ------------------------------------------------------------------
  // Audit Events (Append-Only)
  // ------------------------------------------------------------------
  public getAuditEvents(): AuditEvent[] {
    const user = this.getCurrentUser();
    const perm = BBOX_GOVERNANCE.canViewAuditLogs(user.role);

    if (!perm.allowed) {
      throw new Error(perm.reason);
    }

    return this.auditEvents.map((evt) => ({
      ...evt,
      actor: this.profiles.find((p) => p.id === evt.actor_id),
    }));
  }

  // ------------------------------------------------------------------
  // Phase 4: File Library & Versioning
  // ------------------------------------------------------------------
  /** Every file in topics the current user can open, newest first. */
  public getAllAttachments(): Attachment[] {
    const visibleGroups = new Map(this.getGroupsForCurrentUser().map((g) => [g.id, g]));
    return this.attachments
      .map((att) => {
        const topic = this.topics.find((t) => t.id === att.topic_id);
        const group = topic ? visibleGroups.get(topic.group_id) : undefined;
        if (!topic || !group) return null;
        return {
          ...att,
          uploader: this.profiles.find((p) => p.id === att.uploader_id),
          versions: this.attachmentVersions.filter((v) => v.attachment_id === att.id),
          topic_title: topic.title,
          group_id: group.id,
          group_name: group.name,
        } as Attachment;
      })
      .filter((a): a is Attachment => !!a)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  /** Version history, newest first. The current file always appears, even if it was never revised. */
  public getAttachmentVersions(attachmentId: string): AttachmentVersion[] {
    const att = this.attachments.find((a) => a.id === attachmentId);
    const list = this.attachmentVersions.filter((v) => v.attachment_id === attachmentId);
    if (att && !list.some((v) => v.version === (att.version || 1))) {
      list.push({
        id: `${att.id}_current`,
        attachment_id: att.id,
        version: att.version || 1,
        storage_path: att.storage_path,
        file_size: att.file_size,
        uploaded_by: att.uploader_id,
        change_summary: (att.version || 1) === 1 ? 'Original upload' : '',
        created_at: att.created_at,
      });
    }
    return list
      .sort((a, b) => b.version - a.version)
      .map((v) => ({ ...v, uploader: this.profiles.find((p) => p.id === v.uploaded_by) }));
  }

  /**
   * Adds a new version of a file. The previous file is kept in the history so it
   * can still be downloaded.
   */
  public uploadNewAttachmentVersion(
    attachmentId: string,
    summary: string,
    file?: { file_name?: string; file_size: number; mime_type?: string; storage_path: string; bucket_name?: Attachment['bucket_name'] }
  ): AttachmentVersion {
    const user = this.getCurrentUser();
    const att = this.attachments.find((a) => a.id === attachmentId);
    if (!att) {
      throw new Error('File not found');
    }
    const topic = this.topics.find((t) => t.id === att.topic_id);
    if (!topic || !this.getGroupsForCurrentUser().some((g) => g.id === topic.group_id)) {
      throw new Error('You don’t have access to this file.');
    }
    if (!summary.trim()) {
      throw new Error('Say what changed in this version.');
    }

    // Keep the outgoing version in the history before replacing it.
    const current = att.version || 1;
    if (!this.attachmentVersions.some((v) => v.attachment_id === att.id && v.version === current)) {
      this.attachmentVersions.push({
        id: `ver_${att.id}_${current}`,
        attachment_id: att.id,
        version: current,
        storage_path: att.storage_path,
        file_size: att.file_size,
        uploaded_by: att.uploader_id,
        change_summary: current === 1 ? 'Original upload' : '',
        created_at: att.created_at,
      });
    }

    const nextVersion = current + 1;
    att.version = nextVersion;
    if (file) {
      att.storage_path = file.storage_path;
      att.file_size = file.file_size;
      if (file.mime_type) att.mime_type = file.mime_type;
      if (file.bucket_name) att.bucket_name = file.bucket_name;
    }

    const newVer: AttachmentVersion = {
      id: `ver_${Date.now()}`,
      attachment_id: attachmentId,
      version: nextVersion,
      storage_path: file?.storage_path || `documents/v${nextVersion}/${att.file_name}`,
      file_size: file?.file_size || att.file_size,
      uploaded_by: user.id,
      change_summary: summary.trim(),
      created_at: new Date().toISOString(),
      uploader: user,
    };

    this.attachmentVersions.push(newVer);

    this.recordAuditEvent('FILE_NEW_VERSION_UPLOADED', 'attachment', attachmentId, {
      fileName: att.file_name,
      version: nextVersion,
      summary: summary.trim(),
      uploader: user.full_name,
    });

    return newVer;
  }

  // ------------------------------------------------------------------
  // Phase 4: Organisation Retention Policies & Settings
  // ------------------------------------------------------------------
  public getRetentionPolicies(): RetentionPolicy[] {
    return this.retentionPolicies.map((p) => ({ ...p }));
  }

  /** CEO only: change how long a category of records is kept. */
  public updateRetentionPolicy(id: string, updates: { retention_days?: number; auto_archive?: boolean }): RetentionPolicy {
    const user = this.getCurrentUser();
    if (user.role !== 'CEO') throw new Error('Only the CEO can change data retention rules.');
    const policy = this.retentionPolicies.find((p) => p.id === id);
    if (!policy) throw new Error('Retention rule not found');
    const before = { retention_days: policy.retention_days, auto_archive: policy.auto_archive };
    if (updates.retention_days !== undefined) {
      if (!Number.isFinite(updates.retention_days) || updates.retention_days < 30) throw new Error('Keep records for at least 30 days.');
      policy.retention_days = Math.round(updates.retention_days);
    }
    if (updates.auto_archive !== undefined) policy.auto_archive = updates.auto_archive;
    this.recordAuditEvent('RETENTION_POLICY_UPDATED', 'retention_policy', id, {
      category: policy.entity_type,
      from_days: before.retention_days,
      to_days: policy.retention_days,
      auto_archive: policy.auto_archive,
    });
    return { ...policy };
  }

  public getOrganisation(): Organisation {
    return { ...this.organisation };
  }

  /** CEO only: edit the organisation's display details. */
  public updateOrganisation(updates: { name?: string; hq_location?: string }): Organisation {
    const user = this.getCurrentUser();
    if (user.role !== 'CEO') throw new Error('Only the CEO can edit organisation details.');
    const changed: string[] = [];
    if (updates.name !== undefined) {
      const name = updates.name.trim();
      if (name.length < 2) throw new Error('The organisation needs a name.');
      if (name !== this.organisation.name) {
        this.organisation.name = name;
        changed.push('name');
      }
    }
    if (updates.hq_location !== undefined) {
      const hq = updates.hq_location.trim();
      if (hq !== this.organisation.hq_location) {
        this.organisation.hq_location = hq;
        changed.push('headquarters');
      }
    }
    if (changed.length) {
      this.recordAuditEvent('ORG_UPDATED', 'organisation', this.organisation.id, { changed: changed.join(', '), name: this.organisation.name });
    }
    return { ...this.organisation };
  }

  // ------------------------------------------------------------------
  // Phase 4: Executive Dashboard KPIs
  // ------------------------------------------------------------------
  public getExecutiveKpis() {
    const user = this.getCurrentUser();
    const isExecutive = user.role === 'CEO' || user.role === 'HOD';

    const totalTopics = this.topics.length;
    const openTopics = this.topics.filter((t) => t.status === 'open').length;
    const pendingApprovals = this.approvals.filter((a) => a.status === 'pending').length;
    const ratifiedDecisions = this.decisions.filter((d) => d.status === 'ratified').length;
    const activeStaff = this.profiles.length;
    const pendingOffboarding = this.lifecycleRequests.filter((r) => r.status === 'pending_ceo_approval').length;

    return {
      isExecutive,
      totalTopics,
      openTopics,
      pendingApprovals,
      ratifiedDecisions,
      activeStaff,
      pendingOffboarding,
    };
  }

  private recordAuditEvent(
    action: string,
    resourceType: string,
    resourceId: string,
    metadata: Record<string, unknown>
  ): void {
    if (!DEMO_MODE) return;
    const user = this.getCurrentUser();
    this.auditEvents.unshift({
      id: `aud_${Date.now()}_${Math.random().toString(36).substring(7)}`,
      organisation_id: this.organisation.id,
      actor_id: user.id,
      action,
      resource_type: resourceType,
      resource_id: resourceId,
      metadata,
      created_at: new Date().toISOString(),
      actor: user,
    });
  }

  // Global reset for testing
  public resetToSeed(): void {
    this.profiles = [...SEED_PROFILES];
    this.groups = [...SEED_GROUPS];
    this.groupMemberships = [...SEED_GROUP_MEMBERSHIPS];
    this.topics = [...SEED_TOPICS];
    this.messages = [...SEED_MESSAGES];
    this.attachments = [...SEED_ATTACHMENTS];
    this.approvals = [...SEED_APPROVALS];
    this.decisions = [...SEED_DECISIONS];
    this.tasks = [...SEED_TASKS];
    this.notifications = [...SEED_NOTIFICATIONS];
    this.lifecycleRequests = [...SEED_LIFECYCLE_REQUESTS];
    this.auditEvents = [...SEED_AUDIT_EVENTS];
    this.organisation = { ...SEED_ORGANISATION };
    this.currentUserId = 'a1111111-1111-1111-1111-111111111111';
  }
}

// Global Singleton Instance
export const bboxStore = new BBoxDataStore();
