import { NextResponse } from 'next/server';
import { bboxStorageManager } from '@/lib/storage/storage-manager';

export async function GET() {
  try {
    const stats = await bboxStorageManager.getCostMonitoringStats();
    return NextResponse.json(stats, { status: 200 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to fetch storage cost metrics' },
      { status: 500 }
    );
  }
}
