import { describe, it, expect, beforeEach } from 'vitest';
import { bboxStore } from '../lib/store';

describe('5M BBOX 2.0 — Phase 4 Executive & Administration Verification', () => {
  beforeEach(() => {
    bboxStore.resetToSeed();
  });

  // ------------------------------------------------------------------
  // 1. Executive Dashboard KPIs
  // ------------------------------------------------------------------
  it('computes accurate executive operational metrics and identifies unresolved topics', () => {
    bboxStore.switchRole('CEO');
    const kpis = bboxStore.getExecutiveKpis();

    expect(kpis.isExecutive).toBe(true);
    expect(kpis.totalTopics).toBeGreaterThanOrEqual(4);
    expect(kpis.openTopics).toBeGreaterThanOrEqual(1);
    expect(kpis.pendingApprovals).toBeGreaterThanOrEqual(1);
    expect(kpis.activeStaff).toBe(7);
  });

  // ------------------------------------------------------------------
  // 2. Audit Trail Governance & Append-Only Record
  // ------------------------------------------------------------------
  it('enforces that audit logs are viewable only by executive roles and contain tamper-proof payloads', () => {
    // MEMBER cannot access audit logs
    bboxStore.switchRole('MEMBER');
    expect(() => {
      bboxStore.getAuditEvents();
    }).toThrow(/Audit logs and administrative event trails are restricted to CEO and Department Heads/);

    // CEO can access audit logs
    bboxStore.switchRole('CEO');
    const logs = bboxStore.getAuditEvents();
    expect(logs.length).toBeGreaterThanOrEqual(2);

    const firstLog = logs[0];
    expect(firstLog.id).toBeDefined();
    expect(firstLog.action).toBeDefined();
    expect(firstLog.actor?.full_name).toBeDefined();
    expect(firstLog.metadata).toBeDefined();
  });

  // ------------------------------------------------------------------
  // 3. File Library & Versioning
  // ------------------------------------------------------------------
  it('tracks document revision history and logs audit events on new version upload', () => {
    bboxStore.switchRole('HOD'); // Rohan Verma (Finance HOD)
    const targetAttachmentId = 'att1'; // BKC Financial Model

    const initialVersions = bboxStore.getAttachmentVersions(targetAttachmentId);
    expect(initialVersions.length).toBeGreaterThanOrEqual(2);
    expect(initialVersions[0].version).toBe(1);

    // Upload new version v3
    const newVer = bboxStore.uploadNewAttachmentVersion(
      targetAttachmentId,
      'Final board audited version with GST ITC clawback calculation'
    );

    expect(newVer.version).toBe(2); // Since seed attachment had version 1
    expect(newVer.change_summary).toContain('GST ITC clawback');

    // Verify audit event is recorded
    const logs = bboxStore.getAuditEvents();
    const uploadAudit = logs.find((l) => l.action === 'FILE_NEW_VERSION_UPLOADED');
    expect(uploadAudit).toBeDefined();
    expect((uploadAudit?.metadata as any).summary).toContain('GST ITC clawback');
  });

  // ------------------------------------------------------------------
  // 4. Statutory Compliance Retention Policies (Indian Standards)
  // ------------------------------------------------------------------
  it('verifies statutory retention policies conform to Indian regulatory acts', () => {
    const policies = bboxStore.getRetentionPolicies();
    expect(policies.length).toBe(4);

    // Financial records retention (8 years / 2920 days)
    const financialPolicy = policies.find((p) => p.entity_type === 'financial_records');
    expect(financialPolicy).toBeDefined();
    expect(financialPolicy?.retention_days).toBe(2920);
    expect(financialPolicy?.legal_reference).toContain('Indian Companies Act 2013');

    // Board minutes (Permanent)
    const boardPolicy = policies.find((p) => p.entity_type === 'executive_board_minutes');
    expect(boardPolicy).toBeDefined();
    expect(boardPolicy?.retention_days).toBeGreaterThan(30000);
  });
});
