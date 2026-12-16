import crypto from 'crypto';
import { IStorageProvider } from './provider-interface';
import { createServerSupabaseClient } from '../supabase/server';
import {
  StorageProviderType,
  StorageUploadOptions,
  StorageStreamResult,
} from '@/types/storage';

const MAX_DOC_BYTES = 25 * 1024 * 1024; // 25 MB
const MAX_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_VOICE_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_MIME_PREFIXES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.',
  'text/plain',
  'text/csv',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'audio/webm',
  'audio/mp4',
  'audio/ogg',
  'audio/wav',
  'audio/mpeg',
];

export function resolveBucketForMime(mimeType: string): 'documents' | 'chat-attachments' | 'voice-notes' {
  if (mimeType.startsWith('audio/')) return 'voice-notes';
  if (mimeType.startsWith('image/')) return 'chat-attachments';
  return 'documents';
}

export function validateFileForMvp(mimeType: string, byteLength: number): void {
  if (mimeType.startsWith('video/')) {
    throw new Error('Video files and production masters are excluded from 5M BBOX storage.');
  }

  const isAllowed = ALLOWED_MIME_PREFIXES.some((prefix) => mimeType.startsWith(prefix));
  if (!isAllowed) {
    throw new Error(`Unsupported file type: ${mimeType}`);
  }

  const bucket = resolveBucketForMime(mimeType);
  const limit =
    bucket === 'voice-notes'
      ? MAX_VOICE_BYTES
      : bucket === 'chat-attachments'
        ? MAX_IMAGE_BYTES
        : MAX_DOC_BYTES;

  if (byteLength > limit) {
    throw new Error(`File exceeds the ${Math.round(limit / (1024 * 1024))}MB MVP limit for ${bucket}.`);
  }
}

export class SupabaseStorageProvider implements IStorageProvider {
  readonly providerType: StorageProviderType = 'supabase_storage';

  async uploadFile(
    buffer: Buffer,
    options: StorageUploadOptions
  ): Promise<{ providerFileId: string; fileSize: number; checksumSha256: string }> {
    validateFileForMvp(options.mimeType, buffer.length);

    const bucket = resolveBucketForMime(options.mimeType);
    const safeName = options.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `${options.topicId}/${Date.now()}-${safeName}`;
    const checksumSha256 = crypto.createHash('sha256').update(buffer).digest('hex');

    const supabase = createServerSupabaseClient();
    const { error } = await supabase.storage.from(bucket).upload(storagePath, buffer, {
      contentType: options.mimeType,
      upsert: false,
    });

    if (error) {
      throw new Error(`Supabase Storage upload failed: ${error.message}`);
    }

    return {
      providerFileId: `${bucket}/${storagePath}`,
      fileSize: buffer.length,
      checksumSha256,
    };
  }

  async downloadFile(providerFileId: string): Promise<StorageStreamResult> {
    const [bucket, ...rest] = providerFileId.split('/');
    const path = rest.join('/');
    if (!bucket || !path) {
      throw new Error(`Invalid Supabase Storage path: ${providerFileId}`);
    }

    const supabase = createServerSupabaseClient();
    const { data, error } = await supabase.storage.from(bucket).download(path);

    if (error || !data) {
      throw new Error(`Supabase Storage download failed: ${error?.message || 'Not found'}`);
    }

    const arrayBuffer = await data.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const checksumSha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    return {
      buffer,
      mimeType: data.type || 'application/octet-stream',
      fileName: path.split('/').pop() || 'file',
      fileSize: arrayBuffer.byteLength,
      checksumSha256,
    };
  }

  async createSignedUrl(providerFileId: string, expiresInSeconds = 300): Promise<string> {
    const [bucket, ...rest] = providerFileId.split('/');
    const path = rest.join('/');
    const supabase = createServerSupabaseClient();
    const { data, error } = await supabase.storage
      .from(bucket)
      .createSignedUrl(path, expiresInSeconds);

    if (error || !data?.signedUrl) {
      throw new Error(`Failed to create signed URL: ${error?.message || 'Unknown error'}`);
    }
    return data.signedUrl;
  }

  async deleteFile(providerFileId: string): Promise<boolean> {
    const [bucket, ...rest] = providerFileId.split('/');
    const path = rest.join('/');
    const supabase = createServerSupabaseClient();
    const { error } = await supabase.storage.from(bucket).remove([path]);
    return !error;
  }

  async getQuota(): Promise<{ totalBytes: number; usedBytes: number }> {
    return { totalBytes: 1024 * 1024 * 1024, usedBytes: 0 };
  }

  async generatePreview(providerFileId: string): Promise<Buffer> {
    const result = await this.downloadFile(providerFileId);
    return result.buffer;
  }
}
