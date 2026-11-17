import { NextRequest, NextResponse } from 'next/server';
import { bboxStorageManager } from '@/lib/storage/storage-manager';
import { bboxStore } from '@/lib/store';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const attachmentId = params.id;
    const currentUser = bboxStore.getCurrentUser();

    const previewBuffer = await bboxStorageManager.getAttachmentPreview(attachmentId, currentUser);
    const meta = bboxStorageManager.getMetadata(attachmentId);

    const headers = new Headers();
    headers.set('Content-Type', meta?.mimeType || 'application/octet-stream');
    headers.set('Content-Length', previewBuffer.length.toString());
    headers.set('Cache-Control', 'private, max-age=86400');

    return new NextResponse(new Uint8Array(previewBuffer), {
      status: 200,
      headers,
    });
  } catch (err: any) {
    const status = err.message?.includes('ACCESS DENIED') || err.message?.includes('UNAUTHORIZED') ? 403 : 404;
    return NextResponse.json(
      { error: err.message || 'Preview generation failed' },
      { status }
    );
  }
}
