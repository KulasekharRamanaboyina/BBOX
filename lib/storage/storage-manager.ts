import crypto from 'crypto';
import { IStorageProvider } from './provider-interface';
import { GoogleDriveStorageProvider } from './google-drive-provider';
import {
  StorageFileMetadata,
  StorageUploadOptions,
  StorageUploadResult,
  StorageStreamResult,
  CostMonitoringStats,
  StorageProviderType,
} from '../../types/storage';
import { Profile } from '../../types';
import { BBOX_GOVERNANCE } from '../permissions';
import { bboxStore } from '../store';

/**
 * BBOX Unified Storage Architecture Manager
 * Enforces server-side authorization, Google Drive primary + backup redundancy,
 * protected streaming, and provider-agnostic migration mappings.
 */
export class StorageManager {
  private primaryProvider: IStorageProvider;
  private backupProvider: IStorageProvider | null = null;
  private metadataRegistry = new Map<string, StorageFileMetadata>();

  constructor() {
    // 1. Initialize Primary Company Google Drive Provider
    this.primaryProvider = new GoogleDriveStorageProvider(
      {
        rootFolderId: process.env.GOOGLE_DRIVE_ROOT_FOLDER_ID,
      },
      false
    );

    // 2. Initialize Optional Secondary Backup Google Drive Provider
    this.backupProvider = new GoogleDriveStorageProvider(
      {
        rootFolderId: process.env.GOOGLE_DRIVE_BACKUP_FOLDER_ID,
        isBackupProvider: true,
      },
      true
    );

    this.seedBaselineMetadata();
  }

  private seedBaselineMetadata() {
    const seedFilesData = [
      {
        id: 'att1',
        fileName: 'BKC_Server_Farm_Capex_Financial_Model_Q3.xlsx',
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        topicId: 't1111111-1111-1111-1111-111111111111', // Executive Capex Topic
        uploaderId: 'c3333333-3333-3333-3333-333333333333', // Rohan Verma
        departmentId: 'd3333333-3333-3333-3333-333333333333', // Finance
        providerFileId: 'gdrive_bkc_capex_model_xlsx_primary',
        backupFileId: 'gdrive_bak_bkc_capex_model_xlsx_sec',
        content: 'BBOX Official BKC Server Farm Capex Financial Model Spreadsheet Buffer Content',
      },
      {
        id: 'att2',
        fileName: 'voice_note_shot_42_geometry_cache.webm',
        mimeType: 'audio/webm',
        topicId: 't2222222-2222-2222-2222-222222222222', // VFX Shot 42 Topic
        uploaderId: 'e5555555-5555-5555-5555-555555555555', // Vikram Malhotra
        departmentId: 'd5555555-5555-5555-5555-555555555555', // VFX
        providerFileId: 'gdrive_vfx_shot42_voice_primary',
        backupFileId: 'gdrive_bak_vfx_shot42_voice_sec',
        content: 'BBOX Official Voice Note Audio Stream Buffer 48s Geometry Cache',
      },
      {
        id: 'att3',
        fileName: 'Shot_42_Diwali_Particles_4K_Final.png',
        mimeType: 'image/png',
        topicId: 't2222222-2222-2222-2222-222222222222',
        uploaderId: 'e5555555-5555-5555-5555-555555555555',
        departmentId: 'd5555555-5555-5555-5555-555555555555',
        providerFileId: 'gdrive_shot42_preview_png_primary',
        backupFileId: 'gdrive_bak_shot42_preview_png_sec',
        content: 'BBOX Official 4K Preview PNG Frame Buffer Diwali Fireworks',
      },
    ];

    for (const item of seedFilesData) {
      const buffer = Buffer.from(item.content);
      const checksumSha256 = crypto.createHash('sha256').update(buffer).digest('hex');

      // Populate file buffer in primary provider
      (this.primaryProvider as any).fileStore.set(item.providerFileId, {
        buffer,
        meta: {
          fileName: item.fileName,
          mimeType: item.mimeType,
          topicId: item.topicId,
          uploaderId: item.uploaderId,
          departmentId: item.departmentId,
        },
        checksum: checksumSha256,
      });

      // Populate in registry
      this.metadataRegistry.set(item.id, {
        id: item.id,
        fileName: item.fileName,
        mimeType: item.mimeType,
        fileSize: buffer.length,
        checksumSha256,
        topicId: item.topicId,
        uploaderId: item.uploaderId,
        departmentId: item.departmentId,
        storageProvider: 'google_drive_primary',
        providerFileId: item.providerFileId,
        backupStorageProvider: 'google_drive_backup',
        backupFileId: item.backupFileId,
        backupSyncStatus: 'synced',
        version: 1,
        createdAt: '2026-11-17T11:15:00Z',
        updatedAt: '2026-11-17T11:15:00Z',
      });
    }
  }

  /**
   * Upload binary to primary Google Drive and replicate to backup Google Drive
   * Strictly enforces caller authorization against topic & department membership
   */
  public async uploadAttachment(
    buffer: Buffer,
    options: StorageUploadOptions,
    caller: Profile
  ): Promise<StorageFileMetadata> {
    // 1. Authorize caller against target topic
    const topic = bboxStore['topics']?.find((t) => t.id === options.topicId);
    const groupId = topic?.group_id;

    if (groupId) {
      const isMember = bboxStore.isUserGroupMember(groupId, caller.id);
      const perm = BBOX_GOVERNANCE.canAccessGroupContent(caller.role, isMember);
      if (!perm.allowed) {
        throw new Error(`STORAGE ACCESS DENIED: ${perm.reason}`);
      }
    }

    // 2. Upload to Primary Company Google Drive
    const primaryResult = await this.primaryProvider.uploadFile(buffer, options);

    // 3. Replicate to Secondary Backup Google Drive (Dual-Drive Redundancy)
    let backupFileId: string | undefined;
    let backupSyncStatus: StorageFileMetadata['backupSyncStatus'] = 'disabled';

    if (this.backupProvider) {
      try {
        const backupResult = await this.backupProvider.uploadFile(buffer, options);
        backupFileId = backupResult.providerFileId;
        backupSyncStatus = 'synced';
      } catch (err) {
        console.warn('Backup Google Drive sync deferred:', err);
        backupSyncStatus = 'pending';
      }
    }

    // 4. Generate provider-independent BBOX attachment UUID
    const attachmentId = `att_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

    const metadata: StorageFileMetadata = {
      id: attachmentId,
      fileName: options.fileName,
      mimeType: options.mimeType,
      fileSize: buffer.length,
      checksumSha256: primaryResult.checksumSha256,
      topicId: options.topicId,
      uploaderId: caller.id,
      departmentId: options.departmentId,
      storageProvider: 'google_drive_primary',
      providerFileId: primaryResult.providerFileId,
      backupStorageProvider: this.backupProvider ? 'google_drive_backup' : undefined,
      backupFileId,
      backupSyncStatus,
      version: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    this.metadataRegistry.set(attachmentId, metadata);
    return metadata;
  }

  /**
   * Protected download stream: Validates caller permission and streams file from Google Drive
   * CRITICAL: HR is strictly blocked from downloading unjoined departmental documents!
   */
  public async getAttachmentStream(
    attachmentId: string,
    caller: Profile
  ): Promise<StorageStreamResult> {
    const meta = this.metadataRegistry.get(attachmentId);
    if (!meta) {
      throw new Error(`Attachment ${attachmentId} not found in storage registry`);
    }

    // Check caller permission against topic's group
    const topic = bboxStore['topics']?.find((t) => t.id === meta.topicId);
    const groupId = topic?.group_id;

    if (groupId) {
      const isMember = bboxStore.isUserGroupMember(groupId, caller.id);
      const perm = BBOX_GOVERNANCE.canAccessGroupContent(caller.role, isMember);
      if (!perm.allowed) {
        throw new Error(`UNAUTHORIZED FILE ACCESS: ${perm.reason}`);
      }
    }

    // Stream directly from primary Google Drive
    return this.primaryProvider.downloadFile(meta.providerFileId);
  }

  /**
   * Protected low-bandwidth preview stream
   */
  public async getAttachmentPreview(
    attachmentId: string,
    caller: Profile
  ): Promise<Buffer> {
    const meta = this.metadataRegistry.get(attachmentId);
    if (!meta) {
      throw new Error(`Attachment ${attachmentId} not found`);
    }

    const topic = bboxStore['topics']?.find((t) => t.id === meta.topicId);
    const groupId = topic?.group_id;
    if (groupId) {
      const isMember = bboxStore.isUserGroupMember(groupId, caller.id);
      const perm = BBOX_GOVERNANCE.canAccessGroupContent(caller.role, isMember);
      if (!perm.allowed) {
        throw new Error(`UNAUTHORIZED PREVIEW ACCESS: ${perm.reason}`);
      }
    }

    return this.primaryProvider.generatePreview(meta.providerFileId);
  }

  public getMetadata(attachmentId: string): StorageFileMetadata | undefined {
    return this.metadataRegistry.get(attachmentId);
  }

  public getAllMetadata(): StorageFileMetadata[] {
    return Array.from(this.metadataRegistry.values());
  }

  /**
   * Cost Monitoring & Google Drive Quota Metrics (Requirement #6)
   */
  public async getCostMonitoringStats(): Promise<CostMonitoringStats> {
    const files = Array.from(this.metadataRegistry.values());
    const quota = await this.primaryProvider.getQuota();

    let totalBytes = 0;
    const deptMap = new Map<string, { name: string; bytes: number; count: number }>();

    for (const f of files) {
      totalBytes += f.fileSize;
      const deptId = f.departmentId || 'general';
      const existing = deptMap.get(deptId) || {
        name: deptId === 'd3333333-3333-3333-3333-333333333333' ? 'Finance & Accounts' : deptId === 'd5555555-5555-5555-5555-555555555555' ? 'VFX & Production' : 'General & Ops',
        bytes: 0,
        count: 0,
      };
      existing.bytes += f.fileSize;
      existing.count += 1;
      deptMap.set(deptId, existing);
    }

    const departmentBreakdown = Array.from(deptMap.entries()).map(([id, val]) => ({
      departmentId: id,
      departmentName: val.name,
      bytesUsed: val.bytes,
      fileCount: val.count,
    }));

    const sortedFiles = [...files].sort((a, b) => b.fileSize - a.fileSize);
    const largestFiles = sortedFiles.slice(0, 5).map((f) => ({
      id: f.id,
      fileName: f.fileName,
      fileSize: f.fileSize,
      department: f.departmentId === 'd3333333-3333-3333-3333-333333333333' ? 'Finance' : 'VFX/Production',
      uploadedAt: f.createdAt,
    }));

    const syncedBackups = files.filter((f) => f.backupSyncStatus === 'synced').length;
    const pendingBackups = files.filter((f) => f.backupSyncStatus === 'pending').length;

    const usedRatio = quota.usedBytes / quota.totalBytes;
    const storageWarning = usedRatio > 0.8;

    return {
      totalBytesUsed: totalBytes,
      totalFileCount: files.length,
      primaryProvider: 'Google Drive (Company Master)',
      primaryQuotaTotalBytes: quota.totalBytes,
      primaryQuotaUsedBytes: quota.usedBytes,
      backupConfigured: true,
      backupProvider: 'Google Drive Secondary (Dual-Redundancy)',
      backupSyncCount: syncedBackups,
      pendingBackupCount: pendingBackups,
      departmentBreakdown,
      largestFiles,
      storageWarning,
      warningMessage: storageWarning ? 'Master Google Drive storage exceeds 80% capacity.' : undefined,
    };
  }
}

// Global Singleton Instance
export const bboxStorageManager = new StorageManager();
