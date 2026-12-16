import { describe, it, expect, beforeEach } from 'vitest';
import crypto from 'crypto';
import { bboxStorageManager } from '../lib/storage/storage-manager';
import { bboxMigrationService } from '../lib/storage/migration-service';
import { GoogleDriveStorageProvider } from '../lib/storage/google-drive-provider';
import { bboxStore } from '../lib/store';
import { formatUtcToLocal, getDeliveryIndicator } from '../lib/timezone';

describe('5M BBOX 2.0 — Phase 1 Storage & Remote Team Architecture Verification', () => {
  beforeEach(() => {
    bboxStore.resetToSeed();
  });

  // ------------------------------------------------------------------
  // 1. Google Drive Primary + Backup Storage Abstraction
  // ------------------------------------------------------------------
  it('uploads binary attachments to Google Drive primary and replicates to secondary backup with SHA-256', async () => {
    const ceo = bboxStore.switchRole('CEO');
    const testBuffer = Buffer.from('5M BBOX Enterprise Capex Model Spreadsheet Data for GPU Clusters');
    const expectedSha256 = crypto.createHash('sha256').update(testBuffer).digest('hex');

    const uploadMeta = await bboxStorageManager.uploadAttachment(
      testBuffer,
      {
        fileName: 'GPU_Capex_Model_Final.xlsx',
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        topicId: 't1111111-1111-1111-1111-111111111111', // Executive Topic
        uploaderId: ceo.id,
        departmentId: 'd3333333-3333-3333-3333-333333333333',
      },
      ceo
    );

    expect(uploadMeta.id).toBeDefined();
    expect(uploadMeta.storageProvider).toBe('google_drive_primary');
    expect(uploadMeta.providerFileId).toContain('gdrive_');
    expect(uploadMeta.backupStorageProvider).toBe('google_drive_backup');
    expect(uploadMeta.backupFileId).toContain('gdrive_bak_');
    expect(uploadMeta.checksumSha256).toBe(expectedSha256);
    expect(uploadMeta.backupSyncStatus).toBe('synced');
  });

  // ------------------------------------------------------------------
  // 2. Strict Security & Protected Streaming (HR Lateral Isolation)
  // ------------------------------------------------------------------
  it('strictly blocks HR from downloading or previewing unauthorized executive/finance documents', async () => {
    // att1 belongs to #Executive-Ops (t1111111-1111-1111-1111-111111111111)
    const executiveAttachmentId = 'att1';

    // HR User Sunita Nair
    const hrUser = bboxStore.switchRole('HR');
    expect(hrUser.role).toBe('HR');

    // Attempt download stream (Must be rejected!)
    await expect(
      bboxStorageManager.getAttachmentStream(executiveAttachmentId, hrUser)
    ).rejects.toThrow(/UNAUTHORIZED FILE ACCESS/);

    // Attempt preview stream (Must be rejected!)
    await expect(
      bboxStorageManager.getAttachmentPreview(executiveAttachmentId, hrUser)
    ).rejects.toThrow(/UNAUTHORIZED PREVIEW ACCESS/);

    // CEO Rajesh Singhania (Must succeed!)
    const ceo = bboxStore.switchRole('CEO');
    const ceoStream = await bboxStorageManager.getAttachmentStream(executiveAttachmentId, ceo);
    expect(ceoStream.buffer).toBeDefined();
    expect(ceoStream.fileSize).toBeGreaterThan(0);
  });

  // ------------------------------------------------------------------
  // 3. File Migration Readiness (Preserving UUIDs & SHA-256 Checksums)
  // ------------------------------------------------------------------
  it('safely migrates files from Google Drive to a future storage provider with checksum verification', async () => {
    // Create a mock future storage provider (e.g. Supabase Storage / R2 simulation)
    const targetProvider = new GoogleDriveStorageProvider({}, false);
    (targetProvider as any).providerType = 'supabase_storage';

    const report = await bboxMigrationService.migrateFiles(targetProvider, ['att1', 'att2']);

    expect(report.totalFiles).toBe(2);
    expect(report.successCount).toBe(2);
    expect(report.failedCount).toBe(0);
    expect(report.verifiedIntegrity).toBe(true);

    // Verify original attachment IDs were preserved
    const migratedIds = report.records.map((r) => r.attachmentId);
    expect(migratedIds).toContain('att1');
    expect(migratedIds).toContain('att2');

    // Verify metadata mapping updated
    const updatedMeta = bboxStorageManager.getMetadata('att1');
    expect(updatedMeta?.storageProvider).toBe('supabase_storage');
  });

  // ------------------------------------------------------------------
  // 4. Cost Monitoring & Quota Verification
  // ------------------------------------------------------------------
  it('calculates comprehensive storage metrics including department breakdown and largest files', async () => {
    const stats = await bboxStorageManager.getCostMonitoringStats();

    expect(stats.totalBytesUsed).toBeGreaterThan(0);
    expect(stats.totalFileCount).toBeGreaterThanOrEqual(3);
    expect(stats.primaryProvider).toContain('Google Drive');
    expect(stats.backupConfigured).toBe(true);
    expect(stats.departmentBreakdown.length).toBeGreaterThan(0);
    expect(stats.largestFiles.length).toBeGreaterThan(0);
  });

  // ------------------------------------------------------------------
  // 5. Multi-City Remote Team Timezone & Delivery Statuses
  // ------------------------------------------------------------------
  it('converts UTC timestamps accurately to local timezones and manages delivery indicators', () => {
    const utcTimestamp = '2026-11-17T08:00:00.000Z';

    const formattedIST = formatUtcToLocal(utcTimestamp, {
      timezone: 'Asia/Kolkata',
      includeDate: true,
    });
    expect(formattedIST).toContain('17 Nov 2026');
    expect(formattedIST).toContain('01:30 pm');

    const formattedGMT = formatUtcToLocal(utcTimestamp, {
      timezone: 'Europe/London',
      includeDate: true,
    });
    expect(formattedGMT).toContain('08:00 am');

    // Delivery Indicators
    expect(getDeliveryIndicator('sent').iconType).toBe('single_tick');
    expect(getDeliveryIndicator('delivered').iconType).toBe('double_tick');
    expect(getDeliveryIndicator('read').iconType).toBe('double_blue_tick');
  });
});
