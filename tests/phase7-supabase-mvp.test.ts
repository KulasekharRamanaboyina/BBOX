import { describe, it, expect } from 'vitest';
import {
  resolveBucketForMime,
  validateFileForMvp,
} from '../lib/storage/supabase-storage-provider';
import { BBoxRepository } from '../lib/data/bbox-repository';

describe('Phase 7: Supabase MVP Storage & Governance', () => {
  it('routes documents, images, and voice notes to private Supabase buckets', () => {
    expect(resolveBucketForMime('application/pdf')).toBe('documents');
    expect(resolveBucketForMime('image/png')).toBe('chat-attachments');
    expect(resolveBucketForMime('audio/webm')).toBe('voice-notes');
  });

  it('rejects large production video files and oversized uploads', () => {
    expect(() => validateFileForMvp('video/mp4', 1024)).toThrow(
      /Video files and production masters are excluded/
    );
    expect(() => validateFileForMvp('audio/webm', 15 * 1024 * 1024)).toThrow(
      /exceeds the 10MB MVP limit/
    );
    expect(() => validateFileForMvp('application/pdf', 2 * 1024 * 1024)).not.toThrow();
  });

  it('exposes BBoxRepository methods for persistence and offboarding', () => {
    expect(typeof BBoxRepository).toBe('function');
  });
});
