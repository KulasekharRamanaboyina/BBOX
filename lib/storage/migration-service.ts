import crypto from 'crypto';
import { IStorageProvider } from './provider-interface';
import { bboxStorageManager } from './storage-manager';
import {
  StorageProviderType,
  MigrationReport,
  MigrationFileRecord,
  StorageFileMetadata,
} from '../../types/storage';

/**
 * 5M BBOX File Migration Service
 * Allows safe, non-destructive migration of attachments from Google Drive
 * to future storage destinations (e.g. Supabase Storage / S3 / R2).
 * Verifies SHA-256 file checksums, preserves attachment UUIDs, and updates metadata mappings.
 */
export class FileMigrationService {
  /**
   * Migrate all or selected files from source provider to target provider
   */
  public async migrateFiles(
    targetProvider: IStorageProvider,
    attachmentIds?: string[]
  ): Promise<MigrationReport> {
    const allFiles = bboxStorageManager.getAllMetadata();
    const filesToMigrate = attachmentIds
      ? allFiles.filter((f) => attachmentIds.includes(f.id))
      : allFiles;

    const records: MigrationFileRecord[] = [];
    let successCount = 0;
    let failedCount = 0;
    let totalBytesMigrated = 0;

    for (const file of filesToMigrate) {
      try {
        // 1. Fetch file stream directly from existing source provider
        const sourceData = await bboxStorageManager.getAttachmentStream(file.id, {
          id: 'migration_system_daemon',
          role: 'CEO', // Internal migration daemon runs with executive storage rights
          email: 'system.migration@apexhorizon.in',
          full_name: 'Migration Daemon',
          display_name: 'Migration Daemon',
          phone: '',
          designation: 'System Operator',
          city: 'Mumbai',
          availability_status: 'available',
          created_at: '',
          updated_at: '',
        });

        // 2. Validate Source SHA-256 Checksum
        const sourceChecksum = crypto.createHash('sha256').update(sourceData.buffer).digest('hex');
        if (file.checksumSha256 && file.checksumSha256 !== sourceChecksum) {
          throw new Error(`INTEGRITY ERROR: Source checksum mismatch for ${file.fileName}`);
        }

        // 3. Upload to target provider
        const uploadRes = await targetProvider.uploadFile(sourceData.buffer, {
          fileName: file.fileName,
          mimeType: file.mimeType,
          topicId: file.topicId,
          uploaderId: file.uploaderId,
          departmentId: file.departmentId,
        });

        // 4. Verify Target Checksum matches Source Checksum
        const targetChecksumMatches = uploadRes.checksumSha256 === sourceChecksum;
        if (!targetChecksumMatches) {
          throw new Error(`MIGRATION INTEGRITY ERROR: Target checksum did not match source.`);
        }

        // 5. Update Storage Manager metadata mapping while preserving original attachment UUID
        file.storageProvider = targetProvider.providerType;
        file.providerFileId = uploadRes.providerFileId;
        file.updatedAt = new Date().toISOString();

        records.push({
          attachmentId: file.id,
          sourceProvider: 'google_drive_primary',
          sourceFileId: file.providerFileId,
          targetProvider: targetProvider.providerType,
          targetFileId: uploadRes.providerFileId,
          checksumSha256: sourceChecksum,
          verified: true,
          migratedAt: new Date().toISOString(),
        });

        successCount++;
        totalBytesMigrated += sourceData.buffer.length;
      } catch (err: any) {
        failedCount++;
        records.push({
          attachmentId: file.id,
          sourceProvider: file.storageProvider,
          sourceFileId: file.providerFileId,
          targetProvider: targetProvider.providerType,
          targetFileId: '',
          checksumSha256: file.checksumSha256,
          verified: false,
          migratedAt: new Date().toISOString(),
        });
      }
    }

    return {
      totalFiles: filesToMigrate.length,
      successCount,
      failedCount,
      totalBytesMigrated,
      verifiedIntegrity: failedCount === 0,
      records,
    };
  }
}

export const bboxMigrationService = new FileMigrationService();
