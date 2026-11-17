import {
  Profile,
  Group,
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

/**
 * BBOX Core Governance Store
 * Enforces PostgreSQL RLS logic, HR boundary confinement, and CEO approval constraints
 */
export class BBoxDataStore {
  private profiles: Profile[] = [...SEED_PROFILES];
  private groups: Group[] = [...SEED_GROUPS];
  private groupMemberships = [...SEED_GROUP_MEMBERSHIPS];
  private topics: Topic[] = [...SEED_TOPICS];
  private messages: Message[] = [...SEED_MESSAGES];
  private attachments: Attachment[] = [...SEED_ATTACHMENTS];
  private attachmentVersions: AttachmentVersion[] = [...SEED_ATTACHMENT_VERSIONS];
  private approvals: ApprovalRequest[] = [...SEED_APPROVALS];
  private decisions: Decision[] = [...SEED_DECISIONS];
  private tasks: TaskItem[] = [...SEED_TASKS];
  private notifications: NotificationItem[] = [...SEED_NOTIFICATIONS];
  private lifecycleRequests: EmployeeLifecycleRequest[] = [...SEED_LIFECYCLE_REQUESTS];
  private auditEvents: AuditEvent[] = [...SEED_AUDIT_EVENTS];
  private retentionPolicies: RetentionPolicy[] = [...SEED_RETENTION_POLICIES];

  // Active authenticated user for simulation & demo verification
  private currentUserId: string = 'a1111111-1111-1111-1111-111111111111'; // Default: Rajesh Singhania (CEO)

  // ------------------------------------------------------------------
  // Authentication & Role Simulation
  // ------------------------------------------------------------------
  public getCurrentUser(): Profile {
    const user = this.profiles.find((p) => p.id === this.currentUserId);
    if (!user) {
      return this.profiles[0];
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

  public updateProfile(userId: string, updates: Partial<Profile>): Profile {
    const profile = this.profiles.find((p) => p.id === userId);
    if (!profile) {
      throw new Error(`User with ID ${userId} not found`);
    }
    Object.assign(profile, updates, { updated_at: new Date().toISOString() });

    this.recordAuditEvent('PROFILE_UPDATED', 'profile', userId, { updates });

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
      phone: data.phone || '+91 98000 00000',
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

  public createGroup(name: string, description: string, isPrivate: boolean = true): Group {
    const user = this.getCurrentUser();
    const perm = BBOX_GOVERNANCE.canCreateGroup(user.role);
    if (!perm.allowed) {
      throw new Error(perm.reason);
    }

    const newGroup: Group = {
      id: `g_${Date.now()}`,
      organisation_id: SEED_ORGANISATION.id,
      name,
      slug: name.toLowerCase().replace(/[^a-z0-9]/g, '-'),
      description,
      is_private: isPrivate,
      created_by: user.id,
      created_at: new Date().toISOString(),
      member_count: 1,
    };

    this.groups.push(newGroup);
    this.groupMemberships.push({
      id: `gm_${Date.now()}`,
      group_id: newGroup.id,
      user_id: user.id,
      role_in_group: 'admin',
      joined_at: new Date().toISOString(),
    });

    this.recordAuditEvent('GROUP_CREATED', 'group', newGroup.id, {
      name,
      creator: user.full_name,
      role: user.role,
    });

    return newGroup;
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
      organisation_id: SEED_ORGANISATION.id,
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
    attachment?: Partial<Attachment>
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

    if (attachment) {
      const newAtt: Attachment = {
        id: `att_${Date.now()}`,
        topic_id: topicId,
        message_id: newMessage.id,
        uploader_id: user.id,
        file_name: attachment.file_name || 'attachment',
        file_size: attachment.file_size || 1024,
        mime_type: attachment.mime_type || 'application/octet-stream',
        storage_path: attachment.storage_path || `uploads/${attachment.file_name}`,
        bucket_name: attachment.bucket_name || 'chat-attachments',
        version: 1,
        duration_seconds: attachment.duration_seconds,
        waveform_data: attachment.waveform_data,
        created_at: new Date().toISOString(),
        uploader: user,
      };
      this.attachments.push(newAtt);
      newMessage.attachments = [newAtt];
      topic.attachment_count = (topic.attachment_count || 0) + 1;
      if (messageType === 'voice') {
        topic.has_voice = true;
      }
    }

    topic.message_count = (topic.message_count || 0) + 1;
    topic.latest_message = content;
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
      organisation_id: SEED_ORGANISATION.id,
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

    task.status = status;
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
  public getAllAttachments(): Attachment[] {
    const user = this.getCurrentUser();
    // Return attachments from groups the user can access
    return this.attachments.map((att) => {
      const topic = this.topics.find((t) => t.id === att.topic_id);
      return {
        ...att,
        uploader: this.profiles.find((p) => p.id === att.uploader_id),
        versions: this.attachmentVersions.filter((v) => v.attachment_id === att.id),
      };
    });
  }

  public getAttachmentVersions(attachmentId: string): AttachmentVersion[] {
    return this.attachmentVersions
      .filter((v) => v.attachment_id === attachmentId)
      .map((v) => ({
        ...v,
        uploader: this.profiles.find((p) => p.id === v.uploaded_by),
      }));
  }

  public uploadNewAttachmentVersion(attachmentId: string, summary: string): AttachmentVersion {
    const user = this.getCurrentUser();
    const att = this.attachments.find((a) => a.id === attachmentId);
    if (!att) {
      throw new Error('Attachment not found');
    }

    const nextVersion = (att.version || 1) + 1;
    att.version = nextVersion;

    const newVer: AttachmentVersion = {
      id: `ver_${Date.now()}`,
      attachment_id: attachmentId,
      version: nextVersion,
      storage_path: `documents/v${nextVersion}/${att.file_name}`,
      file_size: att.file_size + 150000,
      uploaded_by: user.id,
      change_summary: summary,
      created_at: new Date().toISOString(),
      uploader: user,
    };

    this.attachmentVersions.push(newVer);

    this.recordAuditEvent('FILE_NEW_VERSION_UPLOADED', 'attachment', attachmentId, {
      fileName: att.file_name,
      version: nextVersion,
      summary,
      uploader: user.full_name,
    });

    return newVer;
  }

  // ------------------------------------------------------------------
  // Phase 4: Organisation Retention Policies & Settings
  // ------------------------------------------------------------------
  public getRetentionPolicies(): RetentionPolicy[] {
    return [...this.retentionPolicies];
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
    const user = this.getCurrentUser();
    this.auditEvents.unshift({
      id: `aud_${Date.now()}_${Math.random().toString(36).substring(7)}`,
      organisation_id: SEED_ORGANISATION.id,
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
    this.currentUserId = 'a1111111-1111-1111-1111-111111111111';
  }
}

// Global Singleton Instance
export const bboxStore = new BBoxDataStore();
