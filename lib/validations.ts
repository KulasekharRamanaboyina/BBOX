import { z } from 'zod';

export const OrgRoleSchema = z.enum(['CEO', 'HOD', 'HR', 'MEMBER']);

export const TopicStatusSchema = z.enum(['open', 'pending_approval', 'resolved', 'closed']);

export const PriorityLevelSchema = z.enum(['low', 'normal', 'high', 'urgent']);

export const CreateTopicSchema = z.object({
  organisationId: z.string().uuid(),
  groupId: z.string().uuid(),
  departmentId: z.string().uuid().optional(),
  title: z.string().min(5, 'Subject title must be at least 5 characters').max(300),
  priority: PriorityLevelSchema.default('normal'),
  dueDate: z.string().datetime().optional(),
  initialMessage: z.string().min(1, 'Initial message cannot be empty').optional(),
});

export const SendMessageSchema = z.object({
  topicId: z.string().uuid(),
  content: z.string().min(1, 'Message content cannot be empty'),
  messageType: z.enum(['text', 'voice', 'attachment', 'system_event', 'approval_action']).default('text'),
  isPinned: z.boolean().default(false),
  attachments: z.array(z.object({
    fileName: z.string(),
    fileSize: z.number().positive(),
    mimeType: z.string(),
    storagePath: z.string(),
    bucketName: z.enum(['documents', 'chat-attachments', 'voice-notes']),
    durationSeconds: z.number().optional(),
    waveformData: z.array(z.number()).optional(),
  })).optional(),
});

export const SoftDeleteMessageSchema = z.object({
  messageId: z.string().uuid(),
  reason: z.string().min(6, 'Executive deletion requires a documented audit reason of at least 6 characters'),
});

export const InitiateLifecycleRequestSchema = z.object({
  organisationId: z.string().uuid(),
  targetUserId: z.string().uuid(),
  requestType: z.enum(['offboard', 'remove', 'suspend']),
  reason: z.string().min(10, 'A clear documented compliance/operational reason is required for offboarding (min 10 characters)'),
});

export const VerifyCeoLifecycleApprovalSchema = z.object({
  requestId: z.string().uuid(),
  action: z.enum(['approved', 'rejected']),
  notes: z.string().optional(),
});

export const CreateGroupSchema = z.object({
  organisationId: z.string().uuid(),
  departmentId: z.string().uuid().optional(),
  name: z.string().min(3).max(100),
  description: z.string().max(500).optional(),
  isPrivate: z.boolean().default(true),
  memberIds: z.array(z.string().uuid()).optional(),
});
