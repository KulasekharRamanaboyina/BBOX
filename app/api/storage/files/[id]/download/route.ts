import { NextRequest, NextResponse } from 'next/server';
import { bboxStorageManager } from '@/lib/storage/storage-manager';
import { bboxStore } from '@/lib/store';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const attachmentId = params.id;
    // Authenticated caller (demo uses current session profile, production validates Supabase JWT)
    const currentUser = bboxStore.getCurrentUser();

    // Stream directly from storage manager with strict RLS & group authorization
    const streamResult = await bboxStorageManager.getAttachmentStream(attachmentId, currentUser);

    const headers = new Headers();
    headers.set('Content-Type', streamResult.mimeType);
    headers.set('Content-Length', streamResult.fileSize.toString());
    headers.set(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(streamResult.fileName)}"`
    );
    headers.set('ETag', `"${streamResult.checksumSha256}"`);
    headers.set('Cache-Control', 'private, no-transform, max-age=3600');

    return new NextResponse(new Uint8Array(streamResult.buffer), {
      status: 200,
      headers,
    });
  } catch (err: any) {
    const status = err.message?.includes('ACCESS DENIED') || err.message?.includes('UNAUTHORIZED') ? 403 : 404;
    return NextResponse.json(
      { error: err.message || 'File access error' },
      { status }
    );
  }
}
