'use client';

import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import { bucketForMime, normalizeMime, safeStorageName, AttachmentBucket } from './file-rules';

export interface UploadedFile {
  bucket: AttachmentBucket;
  /** Object path inside the bucket (what storage RLS matches against attachments.storage_path) */
  path: string;
  fileName: string;
  mimeType: string;
  size: number;
  checksumSha256: string | null;
}

async function sha256Hex(file: Blob): Promise<string | null> {
  try {
    if (typeof crypto === 'undefined' || !crypto.subtle) return null;
    const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    return null;
  }
}

/** Uploads one file to the private Supabase bucket that matches its type. */
export async function uploadFileToStorage(
  supabase: SupabaseClient,
  file: File,
  topicId: string
): Promise<UploadedFile> {
  const mimeType = normalizeMime(file);
  const bucket = bucketForMime(mimeType);
  const unique = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID().slice(0, 8) : `${Math.random()}`.slice(2, 10);
  const path = `${topicId}/${Date.now()}-${unique}-${safeStorageName(file.name)}`;

  const [checksumSha256, { error }] = await Promise.all([
    sha256Hex(file),
    supabase.storage.from(bucket).upload(path, file, { contentType: mimeType, upsert: false }),
  ]);

  if (error) {
    throw new Error(`Couldn't upload "${file.name}": ${error.message}`);
  }
  return { bucket, path, fileName: file.name, mimeType, size: file.size, checksumSha256 };
}

const urlCache = new Map<string, { url: string; expires: number }>();
const SIGNED_URL_TTL = 60 * 30; // 30 minutes

/** True for paths the browser can load directly (demo/blob/data/external URLs). */
export function isDirectUrl(path?: string | null) {
  return !!path && /^(https?:|blob:|data:)/.test(path);
}

/**
 * Returns a URL for viewing (or downloading) an attachment.
 * Private storage paths are exchanged for a short-lived signed URL; access is
 * still enforced by the storage RLS policies.
 */
export async function resolveAttachmentUrl(
  att: { storage_path?: string; bucket_name?: string; file_name?: string },
  opts: { download?: boolean } = {}
): Promise<string | null> {
  const path = att.storage_path;
  if (!path) return null;
  if (isDirectUrl(path)) return path;
  if (!att.bucket_name) return null;

  const key = `${att.bucket_name}/${path}${opts.download ? '#dl' : ''}`;
  const hit = urlCache.get(key);
  if (hit && hit.expires > Date.now()) return hit.url;

  const supabase = createClient();
  const { data, error } = await supabase.storage
    .from(att.bucket_name)
    .createSignedUrl(path, SIGNED_URL_TTL, opts.download ? { download: att.file_name || true } : undefined);
  if (error || !data?.signedUrl) return null;

  urlCache.set(key, { url: data.signedUrl, expires: Date.now() + (SIGNED_URL_TTL - 60) * 1000 });
  return data.signedUrl;
}

/** Triggers a browser download for an attachment. Returns false if it couldn't be resolved. */
export async function downloadAttachment(att: { storage_path?: string; bucket_name?: string; file_name?: string }) {
  const url = await resolveAttachmentUrl(att, { download: true });
  if (!url) return false;
  const a = document.createElement('a');
  a.href = url;
  a.download = att.file_name || 'download';
  a.rel = 'noopener';
  if (!isDirectUrl(att.storage_path) || att.storage_path?.startsWith('http')) a.target = '_blank';
  document.body.appendChild(a);
  a.click();
  a.remove();
  return true;
}
