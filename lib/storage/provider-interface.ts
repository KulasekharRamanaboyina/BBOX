import {
  StorageProviderType,
  StorageUploadOptions,
  StorageUploadResult,
  StorageStreamResult,
  StorageFileMetadata,
} from '@/types/storage';

export interface IStorageProvider {
  /**
   * The unique type identifier of this storage provider
   */
  readonly providerType: StorageProviderType;

  /**
   * Upload binary data to company-controlled storage destination
   */
  uploadFile(buffer: Buffer, options: StorageUploadOptions): Promise<{
    providerFileId: string;
    fileSize: number;
    checksumSha256: string;
  }>;

  /**
   * Download binary data stream from storage provider
   */
  downloadFile(providerFileId: string): Promise<StorageStreamResult>;

  /**
   * Soft-delete or archive binary file in storage
   */
  deleteFile(providerFileId: string): Promise<boolean>;

  /**
   * Check connection and fetch master account storage quota
   */
  getQuota(): Promise<{ totalBytes: number; usedBytes: number }>;

  /**
   * Generate low-bandwidth friendly preview buffer
   */
  generatePreview(providerFileId: string, maxDimension?: number): Promise<Buffer>;
}
