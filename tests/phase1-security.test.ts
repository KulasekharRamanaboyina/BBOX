import { describe, it, expect, beforeEach } from 'vitest';
import { bboxStore } from '../lib/store';
import { BBOX_GOVERNANCE } from '../lib/permissions';

describe('5M BBOX 2.0 — Phase 1 Security & Governance Verification', () => {
  beforeEach(() => {
    bboxStore.resetToSeed();
  });

  // ------------------------------------------------------------------
  // 1. Group Creation Permissions
  // ------------------------------------------------------------------
  it('allows CEO and HOD to create groups, but strictly forbids HR and MEMBER', () => {
    // CEO Rajesh
    bboxStore.switchRole('CEO');
    const ceoGroup = bboxStore.createGroup('#Board-Q4', 'Q4 Board review');
    expect(ceoGroup.id).toBeDefined();

    // HOD Priya
    bboxStore.switchRole('HOD');
    const hodGroup = bboxStore.createGroup('#Mobile-Sprint-2', 'Mobile sprint planning');
    expect(hodGroup.id).toBeDefined();

    // HR Sunita (Must fail)
    bboxStore.switchRole('HR');
    expect(() => {
      bboxStore.createGroup('#HR-Secret-Group', 'Unauthorized group');
    }).toThrow(/Only CEO and HODs have channel provisioning privileges/);

    // MEMBER Vikram (Must fail)
    bboxStore.switchRole('MEMBER');
    expect(() => {
      bboxStore.createGroup('#VFX-Breakout', 'Unauthorized group');
    }).toThrow(/Only CEO and HODs have channel provisioning privileges/);
  });

  // ------------------------------------------------------------------
  // 2. Message Immutability & Soft-Delete Governance
  // ------------------------------------------------------------------
  it('strictly forbids MEMBER from deleting messages (Immutable Record)', () => {
    // Switch to MEMBER Vikram
    const member = bboxStore.switchRole('MEMBER');
    expect(member.role).toBe('MEMBER');

    expect(() => {
      bboxStore.softDeleteMessage('m4444444-4444-4444-4444-444444444444', 'Accidental leak');
    }).toThrow(/Team Members cannot delete or redact published messages/);
  });

  it('allows CEO and HOD to soft-delete messages with mandatory audit reason and records event', () => {
    // Switch to CEO Rajesh
    bboxStore.switchRole('CEO');

    // Should fail if reason is too short or empty
    expect(() => {
      bboxStore.softDeleteMessage('m1111111-1111-1111-1111-111111111111', 'bad');
    }).toThrow(/requires a valid audit reason/);

    // Should succeed with valid audit reason
    const deletedMsg = bboxStore.softDeleteMessage(
      'm1111111-1111-1111-1111-111111111111',
      'Confidential pricing model revised by board'
    );

    expect(deletedMsg.is_deleted).toBe(true);
    expect(deletedMsg.deletion_reason).toBe('Confidential pricing model revised by board');
    expect(deletedMsg.deleted_by).toBe(bboxStore.getCurrentUser().id);

    // Verify immutable audit event
    const auditLogs = bboxStore.getAuditEvents();
    const deleteEvent = auditLogs.find((e) => e.action === 'MESSAGE_SOFT_DELETED');
    expect(deleteEvent).toBeDefined();
    expect((deleteEvent?.metadata as any).reason).toBe('Confidential pricing model revised by board');
  });

  // ------------------------------------------------------------------
  // 3. HR Confidentiality & Group Confinement (Critical Requirement #7)
  // ------------------------------------------------------------------
  it('strictly isolates HR from accessing unauthorized executive or departmental topics', () => {
    // Switch to HR Sunita
    const hrUser = bboxStore.switchRole('HR');
    expect(hrUser.role).toBe('HR');

    // Group #Executive-Ops (g1111111-1111-1111-1111-111111111111) — HR is NOT a member!
    expect(() => {
      bboxStore.getTopicsForGroup('g1111111-1111-1111-1111-111111111111');
    }).toThrow(/HR accounts are strictly restricted from accessing departmental conversations/);

    // Group #Finance-Accounts (g2222222-2222-2222-2222-222222222222) — HR is NOT a member!
    expect(() => {
      bboxStore.getTopicsForGroup('g2222222-2222-2222-2222-222222222222');
    }).toThrow(/HR accounts are strictly restricted from accessing departmental conversations/);

    // Group #HR-Internal (g5555555-5555-5555-5555-555555555555) — HR IS a member!
    const hrTopics = bboxStore.getTopicsForGroup('g5555555-5555-5555-5555-555555555555');
    expect(hrTopics.length).toBeGreaterThan(0);
    expect(hrTopics[0].title).toContain('Medical Insurance');
  });

  // ------------------------------------------------------------------
  // 4. Employee Removal: Verified CEO Approval Workflow (Critical Requirement #8)
  // ------------------------------------------------------------------
  it('allows HR to initiate offboarding, but holds it in pending state until verified by CEO', () => {
    // Step A: HR initiates offboarding for an employee
    bboxStore.switchRole('HR');
    const newRequest = bboxStore.initiateEmployeeRemoval(
      '07777777-7777-7777-7777-777777777777', // Deepak Joshi
      'Employee contract tenure concluded. Handover complete.'
    );

    expect(newRequest.status).toBe('pending_ceo_approval');
    expect(newRequest.ceo_verified_by).toBeUndefined();

    // Step B: HR attempts to verify/approve their own request (Must fail!)
    expect(() => {
      bboxStore.verifyCeoApproval(newRequest.id, true, 'HR self-approval attempt');
    }).toThrow(/Employee removal strictly requires verified CEO approval/);

    // Step C: HOD attempts to approve (Must fail!)
    bboxStore.switchRole('HOD');
    expect(() => {
      bboxStore.verifyCeoApproval(newRequest.id, true, 'HOD approval attempt');
    }).toThrow(/Employee removal strictly requires verified CEO approval/);

    // Step D: CEO Rajesh verifies and confirms approval
    bboxStore.switchRole('CEO');
    const approvedRequest = bboxStore.verifyCeoApproval(
      newRequest.id,
      true,
      'Approved after reviewing engineering transition plan'
    );

    expect(approvedRequest.status).toBe('approved');
    expect(approvedRequest.ceo_verified_by).toBe(bboxStore.getCurrentUser().id);
    expect(approvedRequest.ceo_verified_at).toBeDefined();

    // Verify audit event exists
    const auditLogs = bboxStore.getAuditEvents();
    const ceoApprovalEvent = auditLogs.find((e) => e.action === 'OFFBOARDING_VERIFIED_CEO');
    expect(ceoApprovalEvent).toBeDefined();
  });

  // ------------------------------------------------------------------
  // 5. Audit Log Visibility
  // ------------------------------------------------------------------
  it('restricts audit log visibility to CEO and HOD only', () => {
    bboxStore.switchRole('MEMBER');
    expect(() => {
      bboxStore.getAuditEvents();
    }).toThrow(/Audit logs and administrative event trails are restricted to CEO and Department Heads/);

    bboxStore.switchRole('CEO');
    const ceoLogs = bboxStore.getAuditEvents();
    expect(ceoLogs.length).toBeGreaterThan(0);
  });
});
