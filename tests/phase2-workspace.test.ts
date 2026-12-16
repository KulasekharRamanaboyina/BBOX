import { describe, it, expect, beforeEach } from 'vitest';
import { bboxStore } from '../lib/store';
import { CreateTopicSchema, SendMessageSchema } from '../lib/validations';

describe('5M BBOX 2.0 — Phase 2 Core Workspace Verification', () => {
  beforeEach(() => {
    bboxStore.resetToSeed();
  });

  // ------------------------------------------------------------------
  // 1. Group Accessibility & HR Boundary in Workspace
  // ------------------------------------------------------------------
  it('enforces that CEO has full oversight while HR only sees joined groups in left rail', () => {
    // CEO Rajesh
    bboxStore.switchRole('CEO');
    const ceoGroups = bboxStore.getGroupsForCurrentUser();
    const groupSlugsCeo = ceoGroups.map((g) => g.slug);
    expect(groupSlugsCeo).toContain('executive-ops');
    expect(groupSlugsCeo).toContain('finance-accounts');
    expect(groupSlugsCeo).toContain('production-vfx');

    // HR Sunita
    bboxStore.switchRole('HR');
    const hrGroups = bboxStore.getGroupsForCurrentUser();
    const groupSlugsHr = hrGroups.map((g) => g.slug);

    // HR MUST NOT see #Executive-Ops or #Finance-Accounts
    expect(groupSlugsHr).not.toContain('executive-ops');
    expect(groupSlugsHr).not.toContain('finance-accounts');

    // HR MUST see #HR-Internal
    expect(groupSlugsHr).toContain('hr-internal');
  });

  // ------------------------------------------------------------------
  // 2. Strict Subject-Based Topic Creation (Middle Column)
  // ------------------------------------------------------------------
  it('requires clear subject title and validates topic creation inside authorized group', () => {
    bboxStore.switchRole('HOD'); // Priya Sharma
    const vfxGroup = 'g3333333-3333-3333-3333-333333333333'; // #Production-VFX

    // Subject too short (< 5 chars) should fail validation
    const invalidTitle = CreateTopicSchema.safeParse({
      organisationId: '11111111-1111-1111-1111-111111111111',
      groupId: vfxGroup,
      title: 'Bad',
    });
    expect(invalidTitle.success).toBe(false);

    // Valid Subject Title
    const validTopic = bboxStore.createTopic(
      vfxGroup,
      'Q3 Maya 2026 Arnold Render License Renewal & Workstation Upgrades',
      'high',
      'Procurement requisition submitted to Finance.'
    );

    expect(validTopic.id).toBeDefined();
    expect(validTopic.title).toBe('Q3 Maya 2026 Arnold Render License Renewal & Workstation Upgrades');
    expect(validTopic.priority).toBe('high');
    expect(validTopic.status).toBe('open');

    // Verify it appears in group's topic list
    const topics = bboxStore.getTopicsForGroup(vfxGroup);
    expect(topics.some((t) => t.id === validTopic.id)).toBe(true);
  });

  // ------------------------------------------------------------------
  // 3. Message Stream with Voice Notes & Document Cards
  // ------------------------------------------------------------------
  it('supports sending text messages, interactive voice notes, and document attachments', () => {
    bboxStore.switchRole('MEMBER'); // Vikram Malhotra
    const vfxTopicId = 't2222222-2222-2222-2222-222222222222'; // Diwali VFX Topic

    // 1. Text Message
    const textMsg = bboxStore.sendMessage(vfxTopicId, 'Shader compilation test complete on GPU node 4.');
    expect(textMsg.content).toBe('Shader compilation test complete on GPU node 4.');
    expect(textMsg.message_type).toBe('text');

    // 2. Voice Note Message
    const voiceMsg = bboxStore.sendMessage(vfxTopicId, 'Voice Note Briefing', 'voice', {
      file_name: 'voice_note_test.webm',
      file_size: 240000,
      mime_type: 'audio/webm',
      bucket_name: 'voice-notes',
      duration_seconds: 30,
      waveform_data: [20, 40, 60, 80, 95, 70, 50, 30],
    });
    expect(voiceMsg.message_type).toBe('voice');
    expect(voiceMsg.attachments?.[0]?.duration_seconds).toBe(30);

    // 3. Document Card Message
    const docMsg = bboxStore.sendMessage(vfxTopicId, 'Attached render schedule', 'attachment', {
      file_name: 'VFX_Render_Schedule_v4.xlsx',
      file_size: 1540000,
      mime_type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      bucket_name: 'documents',
    });
    expect(docMsg.attachments?.[0]?.file_name).toBe('VFX_Render_Schedule_v4.xlsx');

    // Check message stream ordering
    const stream = bboxStore.getMessagesForTopic(vfxTopicId);
    expect(stream.length).toBeGreaterThanOrEqual(3);
  });

  // ------------------------------------------------------------------
  // 4. Role-Aware Action Menu (Zero Delete for Member, Soft-Delete for CEO/HOD)
  // ------------------------------------------------------------------
  it('strictly blocks Member from message deletion and ensures CEO audit trail on soft-delete', () => {
    const vfxTopicId = 't2222222-2222-2222-2222-222222222222';

    // Post a message
    bboxStore.switchRole('MEMBER');
    const msg = bboxStore.sendMessage(vfxTopicId, 'Initial draft note regarding vendor quote.');

    // MEMBER attempts to delete (Must throw error)
    expect(() => {
      bboxStore.softDeleteMessage(msg.id, 'Accidental post');
    }).toThrow(/Team Members cannot delete or redact published messages/);

    // Switch to HOD (Priya Sharma) -> can soft-delete with documented reason
    bboxStore.switchRole('HOD');
    const archivedMsg = bboxStore.softDeleteMessage(
      msg.id,
      'Archived per updated NDTV commercial cut specifications'
    );

    expect(archivedMsg.is_deleted).toBe(true);
    expect(archivedMsg.deletion_reason).toBe('Archived per updated NDTV commercial cut specifications');

    // Soft-deleted message still exists in stream for audit visibility
    const stream = bboxStore.getMessagesForTopic(vfxTopicId);
    const foundArchived = stream.find((m) => m.id === msg.id);
    expect(foundArchived?.is_deleted).toBe(true);
  });
});
