import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { listBackups } from '@/lib/backup-restore';

/**
 * GET /api/backup/list — List available backups on disk.
 * Admin only.
 */
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const backups = await listBackups();

    return NextResponse.json({
      backups: backups.map((b) => ({
        file: b.file,
        size: b.size,
        sizeHuman: formatBytes(b.size),
        createdAt: b.manifest.createdAt,
        version: b.manifest.version,
        entityCounts: b.manifest.entityCounts,
      })),
      count: backups.length,
    });
  } catch (error) {
    console.error('[api/backup/list] GET error:', error);
    return NextResponse.json(
      { error: 'Backup lijst ophalen mislukt' },
      { status: 500 }
    );
  }
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}
