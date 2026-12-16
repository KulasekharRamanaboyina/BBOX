/**
 * Client-safe upload rules for chat attachments.
 * Kept in step with the Supabase bucket config in
 * supabase/migrations/20261128000002_storage_buckets.sql.
 */

export type AttachmentBucket = 'documents' | 'chat-attachments';

export const IMAGE_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const;

export const DOCUMENT_MIME = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'text/csv',
] as const;

const EXT_TO_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  txt: 'text/plain',
  csv: 'text/csv',
};

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_DOC_BYTES = 25 * 1024 * 1024; // 25 MB
export const MAX_FILES_PER_MESSAGE = 10;

/** `accept` attribute values for the file pickers */
export const ACCEPT_IMAGES = IMAGE_MIME.join(',');
export const ACCEPT_ALL = [...IMAGE_MIME, ...DOCUMENT_MIME, ...Object.keys(EXT_TO_MIME).map((e) => `.${e}`)].join(',');

export const ALLOWED_TYPES_LABEL = 'images (JPG, PNG, WebP, GIF), PDF, Word (.docx), Excel (.xlsx), TXT or CSV';

function extOf(name: string) {
  const i = name.lastIndexOf('.');
  return i >= 0 ? name.slice(i + 1).toLowerCase() : '';
}

/**
 * Browsers report some types inconsistently (e.g. CSV as application/vnd.ms-excel on
 * Windows, or an empty type). Prefer the extension when it maps to a known type.
 */
export function normalizeMime(file: { name: string; type: string }): string {
  const byExt = EXT_TO_MIME[extOf(file.name)];
  if (byExt) return byExt;
  return file.type || 'application/octet-stream';
}

export function isImageMime(mime: string) {
  return (IMAGE_MIME as readonly string[]).includes(mime);
}

export function bucketForMime(mime: string): AttachmentBucket {
  return isImageMime(mime) ? 'chat-attachments' : 'documents';
}

export function formatBytes(bytes: number) {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Returns a friendly error message, or null when the file can be uploaded. */
export function validateUpload(file: { name: string; type: string; size: number }): string | null {
  const mime = normalizeMime(file);
  if (mime.startsWith('video/')) {
    return `"${file.name}" is a video. Videos can't be shared in 5M BBOX.`;
  }
  const allowed = isImageMime(mime) || (DOCUMENT_MIME as readonly string[]).includes(mime);
  if (!allowed) {
    return `"${file.name}" isn't a supported file type. You can share ${ALLOWED_TYPES_LABEL}.`;
  }
  const limit = isImageMime(mime) ? MAX_IMAGE_BYTES : MAX_DOC_BYTES;
  if (file.size > limit) {
    return `"${file.name}" is ${formatBytes(file.size)}. The limit for ${isImageMime(mime) ? 'images' : 'documents'} is ${formatBytes(limit)}.`;
  }
  if (file.size === 0) {
    return `"${file.name}" is empty.`;
  }
  return null;
}

export function safeStorageName(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-120);
}
