import { OrgRole } from '@/types';

export type StorageProviderType = 'google_drive_primary' | 'google_drive_backup' | 'supabase_storage' | 'cloudflare_r2';

export interface StorageFileMetadata {
  id: string; // Provider-independent 5M BBOX UUID
  fileName: string;
  mimeType: string;
  fileSize: number;
  checksumSha256: string;
  topicId: string;
  uploaderId: string;
  departmentId?: string;
  storageProvider: StorageProviderType;
  providerFileId: string;
  backupStorageProvider?: StorageProviderType;
  backupFileId?: string;
  backupSyncStatus: 'synced' | 'pending' | 'failed' | 'disabled';
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface StorageUploadOptions {
  fileName: string;
  mimeType: string;
  topicId: string;
  uploaderId: string;
  departmentId?: string;
  folderPath?: string;
}

export interface StorageUploadResult {
  providerFileId: string;
  storageProvider: StorageProviderType;
  fileSize: number;
  checksumSha256: string;
  backupFileId?: string;
  backupSyncStatus: 'synced' | 'pending' | 'failed' | 'disabled';
}

export interface StorageStreamResult {
  buffer: Buffer;
  mimeType: string;
  fileName: string;
  fileSize: number;
  checksumSha256: string;
}

export interface DepartmentStorageUsage {
  departmentId: string;
  departmentName: string;
  bytesUsed: number;
  fileCount: number;
}

export interface CostMonitoringStats {
  totalBytesUsed: number;
  totalFileCount: number;
  primaryProvider: string;
  primaryQuotaTotalBytes: number; // e.g. 15 GB for Google Drive Free tier
  primaryQuotaUsedBytes: number;
  backupConfigured: boolean;
  backupProvider?: string;
  backupSyncCount: number;
  pendingBackupCount: number;
  departmentBreakdown: DepartmentStorageUsage[];
  largestFiles: Array<{
    id: string;
    fileName: string;
    fileSize: number;
    department: string;
    uploadedAt: string;
  }>;
  storageWarning: boolean;
  warningMessage?: string;
}

export interface MigrationFileRecord {
  attachmentId: string;
  sourceProvider: StorageProviderType;
  sourceFileId: string;
  targetProvider: StorageProviderType;
  targetFileId: string;
  checksumSha256: string;
  verified: boolean;
  migratedAt: string;
}

export interface MigrationReport {
  totalFiles: number;
  successCount: number;
  failedCount: number;
  totalBytesMigrated: number;
  verifiedIntegrity: boolean;
  records: MigrationFileRecord[];
}
