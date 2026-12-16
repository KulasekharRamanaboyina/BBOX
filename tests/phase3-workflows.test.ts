import { describe, it, expect, beforeEach } from 'vitest';
import { bboxStore } from '../lib/store';

describe('5M BBOX 2.0 — Phase 3 Official Workflows Verification', () => {
  beforeEach(() => {
    bboxStore.resetToSeed();
  });

  // ------------------------------------------------------------------
  // 1. Approval Centre & Configurable Approval Authority
  // ------------------------------------------------------------------
  it('enforces multi-step approval workflow and verifies configurable authority', () => {
    const topicId = 't1111111-1111-1111-1111-111111111111'; // Bandra Expansion Topic

    // Step A: Rohan (Finance HOD) creates a 2-step approval request
    bboxStore.switchRole('HOD');
    const newRequest = bboxStore.createApprovalRequest(
      topicId,
      'Vendor Contract Escrow Sign-off for Redington',
      'Net-45 payment milestone verification',
      [
        {
          approverId: 'b2222222-2222-2222-2222-222222222222', // Priya Sharma (HOD Eng)
          requiredRole: 'HOD',
          stepOrder: 1,
        },
        {
          approverId: 'a1111111-1111-1111-1111-111111111111', // Rajesh Singhania (CEO)
          requiredRole: 'CEO',
          stepOrder: 2,
        },
      ]
    );

    expect(newRequest.status).toBe('pending');
    expect(newRequest.steps?.length).toBe(2);

    const step1Id = newRequest.steps![0].id;
    const step2Id = newRequest.steps![1].id;

    // Step B: MEMBER (Vikram) attempts to approve Step 1 (Must fail!)
    bboxStore.switchRole('MEMBER');
    expect(() => {
      bboxStore.processApprovalStep(step1Id, 'approved', 'Unauthorized member approval attempt');
    }).toThrow(/You do not have approval authority for this step/);

    // Step C: Designated Approver (Priya Sharma - HOD) approves Step 1
    bboxStore.switchRole('HOD');
    const step1Result = bboxStore.processApprovalStep(
      step1Id,
      'approved',
      'Technical architecture validated.'
    );
    expect(step1Result.steps![0].status).toBe('approved');
    // Parent should still be pending since Step 2 is pending
    expect(step1Result.status).toBe('pending');

    // Step D: CEO (Rajesh Singhania) approves Step 2
    bboxStore.switchRole('CEO');
    const finalResult = bboxStore.processApprovalStep(
      step2Id,
      'approved',
      'Final executive financial sign-off granted.'
    );
    expect(finalResult.status).toBe('approved');

    // Automatic official decision ratification
    const topicDecisions = bboxStore.getDecisionsForTopic(topicId);
    expect(topicDecisions.some((d) => d.title.includes('Vendor Contract Escrow'))).toBe(true);
  });

  // ------------------------------------------------------------------
  // 2. Official Ratified Decisions
  // ------------------------------------------------------------------
  it('pins official ratified decisions to topics and resolves topic status', () => {
    bboxStore.switchRole('CEO');
    const topicId = 't2222222-2222-2222-2222-222222222222'; // Diwali VFX

    const decision = bboxStore.ratifyDecision(
      topicId,
      'AWS Spot Node Render Quota Allocation Approved',
      'Allocated 16 concurrent spot GPU nodes for Shot #42 final delivery.'
    );

    expect(decision.id).toBeDefined();
    expect(decision.status).toBe('ratified');
    expect(decision.decider?.role).toBe('CEO');

    // Verify topic status updated to 'resolved'
    const topic = bboxStore.getTopicsForGroup('g3333333-3333-3333-3333-333333333333').find((t) => t.id === topicId);
    expect(topic?.status).toBe('resolved');
  });

  // ------------------------------------------------------------------
  // 3. Tasks & "My Actions"
  // ------------------------------------------------------------------
  it('supports creating, assigning, and completing tasks linked to topics', () => {
    bboxStore.switchRole('HOD'); // Priya Sharma
    const vfxMemberId = 'e5555555-5555-5555-5555-555555555555'; // Vikram

    const newTask = bboxStore.createTask(
      't2222222-2222-2222-2222-222222222222',
      vfxMemberId,
      'Optimize Houdini particle cache compression ratio',
      'high',
      '2026-11-20T18:00:00Z'
    );

    expect(newTask.id).toBeDefined();
    expect(newTask.status).toBe('todo');

    // Switch to Vikram (MEMBER) -> check "My Actions"
    bboxStore.switchRole('MEMBER');
    const myActions = bboxStore.getMyActions();
    expect(myActions.some((a) => a.id === newTask.id)).toBe(true);

    // Complete the task
    const completed = bboxStore.updateTaskStatus(newTask.id, 'completed');
    expect(completed.status).toBe('completed');
    expect(completed.completed_at).toBeDefined();
  });

  // ------------------------------------------------------------------
  // 4. Notifications Engine
  // ------------------------------------------------------------------
  it('generates real-time notifications for task assignments and marks as read', () => {
    bboxStore.switchRole('MEMBER'); // Vikram
    const unreadBefore = bboxStore.getNotifications();
    expect(unreadBefore.length).toBeGreaterThanOrEqual(1);

    const targetNotif = unreadBefore[0];
    bboxStore.markNotificationAsRead(targetNotif.id);

    const updatedList = bboxStore.getNotifications();
    const updated = updatedList.find((n) => n.id === targetNotif.id);
    expect(updated?.read).toBe(true);
  });
});
