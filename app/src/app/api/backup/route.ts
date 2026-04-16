import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { createBackup, restoreBackup } from '@/lib/backup-restore';
import { logAudit } from '@/lib/session-audit';

/**
 * GET /api/backup — Create and download a full workspace backup as JSON.
 * Admin only.
 */
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = session.user.id;
    const backup = await createBackup(userId);

    // Log the backup action
    await logAudit({
      userId,
      action: 'BACKUP_CREATE',
      summary: `Backup aangemaakt (${backup.manifest.entityCounts.agents} agents, ${backup.manifest.entityCounts.knowledgeFiles} documenten, ${backup.manifest.entityCounts.projects} projecten)`,
      metadata: { entityCounts: backup.manifest.entityCounts },
    });

    // Return as downloadable JSON
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `cocreators-backup-${timestamp}.json`;

    return new NextResponse(JSON.stringify(backup, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error('[api/backup] GET error:', error);
    return NextResponse.json(
      { error: 'Backup aanmaken mislukt' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/backup — Restore from an uploaded backup JSON.
 * Admin only. Body must be a valid BackupPayload.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = session.user.id;
    const body = await req.json();

    // Validate backup structure
    if (!body.manifest || !body.data) {
      return NextResponse.json(
        { error: 'Ongeldig backup formaat: manifest of data ontbreekt' },
        { status: 400 }
      );
    }

    if (!body.manifest.version || !body.manifest.createdAt) {
      return NextResponse.json(
        { error: 'Ongeldig backup formaat: manifest mist verplichte velden (version, createdAt)' },
        { status: 400 }
      );
    }

    const result = await restoreBackup(userId, body);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error, restoredCounts: result.restoredCounts },
        { status: 500 }
      );
    }

    // Log the restore action
    await logAudit({
      userId,
      action: 'BACKUP_RESTORE',
      summary: `Backup hersteld van ${body.manifest.createdAt} (${Object.values(result.restoredCounts).reduce((a, b) => a + b, 0)} records)`,
      metadata: {
        backupVersion: body.manifest.version,
        backupCreatedAt: body.manifest.createdAt,
        restoredCounts: result.restoredCounts,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Backup succesvol hersteld',
      restoredCounts: result.restoredCounts,
    });
  } catch (error) {
    console.error('[api/backup] POST error:', error);
    return NextResponse.json(
      { error: 'Backup herstellen mislukt' },
      { status: 500 }
    );
  }
}
