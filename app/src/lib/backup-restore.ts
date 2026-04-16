import { prisma } from '@/lib/prisma';
import { writeFile, readFile, mkdir, readdir, stat } from 'fs/promises';
import { join } from 'path';
import { homedir } from 'os';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface BackupManifest {
  version: string;
  createdAt: string;
  dbName: string;
  userId: string;
  modules: Record<string, string>;
  entityCounts: {
    agents: number;
    knowledgeFiles: number;
    projects: number;
    chatSessions: number;
    tasks: number;
  };
}

export interface BackupPayload {
  manifest: BackupManifest;
  data: Record<string, unknown[]>;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const PLATFORM_VERSION = '0.1.0';

function defaultBackupDir(): string {
  const home = homedir();
  return join(home, '.cocreators', 'backups');
}

async function ensureDir(dir: string): Promise<void> {
  await mkdir(dir, { recursive: true });
}

// ---------------------------------------------------------------------------
// createBackup — export all user data as structured JSON
// ---------------------------------------------------------------------------

export async function createBackup(userId: string): Promise<BackupPayload> {
  // 1. Count entities for the manifest
  const [agentCount, knowledgeCount, projectCount, sessionCount, taskCount] =
    await Promise.all([
      prisma.agent.count({ where: { userId } }),
      prisma.knowledgeFile.count(),
      prisma.project.count({ where: { ownerId: userId } }),
      prisma.chatSession.count({ where: { userId } }),
      prisma.kanbanTask.count(),
    ]);

  // 2. Gather installed modules
  const modules = await prisma.platformModule.findMany({
    where: { state: 'installed' },
    select: { name: true, version: true },
  });
  const moduleMap: Record<string, string> = {};
  for (const m of modules) {
    moduleMap[m.name] = m.version;
  }

  // 3. Build manifest
  const manifest: BackupManifest = {
    version: PLATFORM_VERSION,
    createdAt: new Date().toISOString(),
    dbName: 'cocreators',
    userId,
    modules: moduleMap,
    entityCounts: {
      agents: agentCount,
      knowledgeFiles: knowledgeCount,
      projects: projectCount,
      chatSessions: sessionCount,
      tasks: taskCount,
    },
  };

  // 4. Export all data tables
  // We export everything — the user owns the workspace.
  // Provider connections are exported WITHOUT decrypted secrets (tokens replaced with placeholder).
  const data: Record<string, unknown[]> = {};

  data.agents = await prisma.agent.findMany({ where: { userId } });
  data.agentTasks = await prisma.agentTask.findMany({
    where: { requester: { id: userId } },
  });
  data.chatSessions = await prisma.chatSession.findMany({
    where: { userId },
  });
  data.chatFolders = await prisma.chatFolder.findMany({
    where: { userId },
  });
  data.messages = await prisma.message.findMany({
    where: { session: { userId } },
  });
  data.knowledgeFiles = await prisma.knowledgeFile.findMany();
  data.documentVersions = await prisma.documentVersion.findMany({
    where: { editedById: userId },
  });
  data.documentAuditLogs = await prisma.documentAuditLog.findMany({
    where: { userId },
  });
  data.messageDocumentTags = await prisma.messageDocumentTag.findMany({
    where: { message: { session: { userId } } },
  });
  data.kanbanBoards = await prisma.kanbanBoard.findMany();
  data.kanbanColumns = await prisma.kanbanColumn.findMany();
  data.kanbanTasks = await prisma.kanbanTask.findMany();
  data.projects = await prisma.project.findMany();
  data.projectMembers = await prisma.projectMember.findMany();
  data.departments = await prisma.department.findMany();
  data.taskComments = await prisma.taskComment.findMany();
  data.taskActivities = await prisma.taskActivity.findMany();
  data.checklistItems = await prisma.checklistItem.findMany();
  data.brandConfig = await prisma.brandConfig.findMany();
  data.appSettings = await prisma.appSettings.findMany();
  data.modelConfig = await prisma.modelConfig.findMany();
  data.notifications = await prisma.notification.findMany({
    where: { userId },
  });
  data.accessGrants = await prisma.accessGrant.findMany();
  data.goals = await prisma.goal.findMany();
  data.approvals = await prisma.approval.findMany();
  data.costEvents = await prisma.costEvent.findMany();
  data.routines = await prisma.routine.findMany();
  data.routineTriggers = await prisma.routineTrigger.findMany();
  data.heartbeatRuns = await prisma.heartbeatRun.findMany();
  data.wakeupRequests = await prisma.wakeupRequest.findMany();
  data.budgetPolicies = await prisma.budgetPolicy.findMany();
  data.approvalComments = await prisma.approvalComment.findMany();
  data.agentActivityLogs = await prisma.agentActivityLog.findMany();
  data.agentMemories = await prisma.agentMemory.findMany();
  data.agentCheckpoints = await prisma.agentCheckpoint.findMany({
    where: { userId },
  });
  data.sessionAuditEntries = await prisma.sessionAuditEntry.findMany({
    where: { userId },
  });
  data.usageLogs = await prisma.usageLog.findMany({
    where: { userId },
  });
  data.plugins = await prisma.plugin.findMany();
  data.mcpServers = await prisma.mcpServer.findMany();
  data.platformModules = await prisma.platformModule.findMany();
  data.branchTemplates = await prisma.branchTemplate.findMany();

  // Provider connections — strip encrypted secrets
  const rawConnections = await prisma.providerConnection.findMany({
    where: { userId },
  });
  data.providerConnections = rawConnections.map((conn) => ({
    ...conn,
    accessToken: conn.accessToken ? '[ENCRYPTED_REDACTED]' : null,
    refreshToken: conn.refreshToken ? '[ENCRYPTED_REDACTED]' : null,
  }));

  // ClientSandboxConfig
  const sandboxConfig = await prisma.clientSandboxConfig.findFirst({
    where: { userId },
  });
  data.clientSandboxConfig = sandboxConfig ? [sandboxConfig] : [];

  return { manifest, data };
}

// ---------------------------------------------------------------------------
// restoreBackup — replace all user data from a backup
// ---------------------------------------------------------------------------

export async function restoreBackup(
  userId: string,
  backup: BackupPayload
): Promise<{ success: boolean; error?: string; restoredCounts: Record<string, number> }> {
  const { manifest, data } = backup;

  // 1. Version compatibility check (major version must match)
  const currentMajor = PLATFORM_VERSION.split('.')[0];
  const backupMajor = manifest.version.split('.')[0];
  if (currentMajor !== backupMajor) {
    return {
      success: false,
      error: `Backup versie ${manifest.version} is niet compatibel met platform versie ${PLATFORM_VERSION}`,
      restoredCounts: {},
    };
  }

  // 2. Create an auto-backup of current state (so restore is reversible)
  try {
    await saveBackupToDisk(userId);
  } catch (err) {
    console.error('[backup-restore] Pre-restore backup failed:', err);
    // Continue anyway — the user explicitly asked to restore
  }

  const restoredCounts: Record<string, number> = {};

  try {
    // 3. Delete existing data and insert backup data in a transaction.
    // Order matters due to foreign key constraints.
    // We use sequential operations inside $transaction to respect FK ordering.
    await prisma.$transaction(async (tx) => {
      // --- DELETE phase (leaf tables first, parents last) ---
      await tx.approvalComment.deleteMany({});
      await tx.agentActivityLog.deleteMany({});
      await tx.agentMemory.deleteMany({});
      await tx.agentCheckpoint.deleteMany({ where: { userId } });
      await tx.sessionAuditEntry.deleteMany({ where: { userId } });
      await tx.costEvent.deleteMany({});
      await tx.routineTrigger.deleteMany({});
      await tx.routine.deleteMany({});
      await tx.heartbeatRun.deleteMany({});
      await tx.wakeupRequest.deleteMany({});
      await tx.budgetPolicy.deleteMany({});
      await tx.approval.deleteMany({});
      await tx.messageDocumentTag.deleteMany({
        where: { message: { session: { userId } } },
      });
      await tx.documentAuditLog.deleteMany({ where: { userId } });
      await tx.documentVersion.deleteMany({ where: { editedById: userId } });
      await tx.message.deleteMany({ where: { session: { userId } } });
      await tx.chatSession.deleteMany({ where: { userId } });
      await tx.chatFolder.deleteMany({ where: { userId } });
      await tx.notification.deleteMany({ where: { userId } });
      await tx.usageLog.deleteMany({ where: { userId } });
      await tx.checklistItem.deleteMany({});
      await tx.taskComment.deleteMany({});
      await tx.taskActivity.deleteMany({});
      await tx.agentTask.deleteMany({ where: { requesterId: userId } });
      await tx.kanbanTask.deleteMany({});
      await tx.kanbanColumn.deleteMany({});
      await tx.kanbanBoard.deleteMany({});
      await tx.projectMember.deleteMany({});
      await tx.project.deleteMany({});
      await tx.department.deleteMany({});
      await tx.goal.deleteMany({});
      await tx.knowledgeFile.deleteMany({});
      await tx.agent.deleteMany({ where: { userId } });
      await tx.providerConnection.deleteMany({ where: { userId } });
      await tx.clientSandboxConfig.deleteMany({ where: { userId } });
      await tx.accessGrant.deleteMany({});
      await tx.brandConfig.deleteMany({});
      await tx.appSettings.deleteMany({});
      await tx.modelConfig.deleteMany({});
      await tx.plugin.deleteMany({});
      await tx.mcpServer.deleteMany({});
      await tx.platformModule.deleteMany({});
      await tx.branchTemplate.deleteMany({});

      // --- INSERT phase (parents first, leaves last) ---

      // Helper: clean date strings back to Date objects
      function cleanRows(rows: unknown[] | undefined): Record<string, unknown>[] {
        if (!rows || rows.length === 0) return [];
        return rows.map((row) => {
          const r = { ...(row as Record<string, unknown>) };
          for (const [key, val] of Object.entries(r)) {
            if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(val)) {
              r[key] = new Date(val);
            }
          }
          return r;
        });
      }

      // Helper: insert rows via createMany and track counts.
      // We deleted all data above, so skipDuplicates is not needed.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      async function insertMany(tableName: string, model: any, rows: unknown[] | undefined): Promise<void> {
        const cleaned = cleanRows(rows);
        if (cleaned.length === 0) {
          restoredCounts[tableName] = 0;
          return;
        }
        const result = await model.createMany({ data: cleaned });
        restoredCounts[tableName] = result.count;
      }

      // Standalone / config tables
      await insertMany('departments', tx.department, data.departments);
      await insertMany('brandConfig', tx.brandConfig, data.brandConfig);
      await insertMany('appSettings', tx.appSettings, data.appSettings);
      await insertMany('modelConfig', tx.modelConfig, data.modelConfig);
      await insertMany('plugins', tx.plugin, data.plugins);
      await insertMany('mcpServers', tx.mcpServer, data.mcpServers);
      await insertMany('platformModules', tx.platformModule, data.platformModules);
      await insertMany('branchTemplates', tx.branchTemplate, data.branchTemplates);
      await insertMany('accessGrants', tx.accessGrant, data.accessGrants);

      // Knowledge files (parent-child: insert parents first — skipDuplicates handles ordering)
      await insertMany('knowledgeFiles', tx.knowledgeFile, data.knowledgeFiles);

      // Agents (need userId — they reference the current user)
      await insertMany('agents', tx.agent, data.agents);

      // Provider connections (skip redacted tokens)
      const connRows = (data.providerConnections as Array<Record<string, unknown>> | undefined)?.map((c) => ({
        ...c,
        accessToken: c.accessToken === '[ENCRYPTED_REDACTED]' ? null : c.accessToken,
        refreshToken: c.refreshToken === '[ENCRYPTED_REDACTED]' ? null : c.refreshToken,
      }));
      await insertMany('providerConnections', tx.providerConnection, connRows);

      // Client sandbox config
      await insertMany('clientSandboxConfig', tx.clientSandboxConfig, data.clientSandboxConfig);

      // Goals
      await insertMany('goals', tx.goal, data.goals);

      // Projects
      await insertMany('projects', tx.project, data.projects);
      await insertMany('projectMembers', tx.projectMember, data.projectMembers);

      // Kanban
      await insertMany('kanbanBoards', tx.kanbanBoard, data.kanbanBoards);
      await insertMany('kanbanColumns', tx.kanbanColumn, data.kanbanColumns);
      await insertMany('kanbanTasks', tx.kanbanTask, data.kanbanTasks);

      // Chat
      await insertMany('chatFolders', tx.chatFolder, data.chatFolders);
      await insertMany('chatSessions', tx.chatSession, data.chatSessions);
      await insertMany('messages', tx.message, data.messages);

      // Tasks & orchestration
      await insertMany('agentTasks', tx.agentTask, data.agentTasks);
      await insertMany('approvals', tx.approval, data.approvals);
      await insertMany('approvalComments', tx.approvalComment, data.approvalComments);
      await insertMany('costEvents', tx.costEvent, data.costEvents);
      await insertMany('routines', tx.routine, data.routines);
      await insertMany('routineTriggers', tx.routineTrigger, data.routineTriggers);
      await insertMany('heartbeatRuns', tx.heartbeatRun, data.heartbeatRuns);
      await insertMany('wakeupRequests', tx.wakeupRequest, data.wakeupRequests);
      await insertMany('budgetPolicies', tx.budgetPolicy, data.budgetPolicies);

      // Knowledge sub-tables
      await insertMany('documentVersions', tx.documentVersion, data.documentVersions);
      await insertMany('documentAuditLogs', tx.documentAuditLog, data.documentAuditLogs);
      await insertMany('messageDocumentTags', tx.messageDocumentTag, data.messageDocumentTags);

      // Task sub-tables
      await insertMany('checklistItems', tx.checklistItem, data.checklistItems);
      await insertMany('taskComments', tx.taskComment, data.taskComments);
      await insertMany('taskActivities', tx.taskActivity, data.taskActivities);

      // Agent sub-tables
      await insertMany('agentActivityLogs', tx.agentActivityLog, data.agentActivityLogs);
      await insertMany('agentMemories', tx.agentMemory, data.agentMemories);
      await insertMany('agentCheckpoints', tx.agentCheckpoint, data.agentCheckpoints);
      await insertMany('sessionAuditEntries', tx.sessionAuditEntry, data.sessionAuditEntries);

      // Logs
      await insertMany('notifications', tx.notification, data.notifications);
      await insertMany('usageLogs', tx.usageLog, data.usageLogs);
    }, { timeout: 60000 }); // 60s timeout for large workspaces

    return { success: true, restoredCounts };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error('[backup-restore] Restore failed:', msg);
    return { success: false, error: `Restore mislukt: ${msg}`, restoredCounts };
  }
}

// ---------------------------------------------------------------------------
// saveBackupToDisk — write backup JSON to file
// ---------------------------------------------------------------------------

export async function saveBackupToDisk(
  userId: string,
  backupDir?: string
): Promise<string> {
  const dir = backupDir || defaultBackupDir();
  await ensureDir(dir);

  const backup = await createBackup(userId);
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `cocreators-backup-${timestamp}.json`;
  const filePath = join(dir, filename);

  await writeFile(filePath, JSON.stringify(backup, null, 2), 'utf-8');

  return filePath;
}

// ---------------------------------------------------------------------------
// loadBackupFromDisk — read and parse a backup file
// ---------------------------------------------------------------------------

export async function loadBackupFromDisk(filePath: string): Promise<BackupPayload> {
  const raw = await readFile(filePath, 'utf-8');
  const parsed = JSON.parse(raw) as BackupPayload;

  if (!parsed.manifest || !parsed.data) {
    throw new Error('Ongeldig backup bestand: manifest of data ontbreekt');
  }
  if (!parsed.manifest.version || !parsed.manifest.createdAt) {
    throw new Error('Ongeldig backup bestand: manifest mist verplichte velden');
  }

  return parsed;
}

// ---------------------------------------------------------------------------
// listBackups — enumerate backups on disk
// ---------------------------------------------------------------------------

export async function listBackups(
  backupDir?: string
): Promise<Array<{ file: string; manifest: BackupManifest; size: number }>> {
  const dir = backupDir || defaultBackupDir();

  let files: string[];
  try {
    files = await readdir(dir);
  } catch {
    // Directory doesn't exist yet — no backups
    return [];
  }

  const backupFiles = files.filter(
    (f) => f.startsWith('cocreators-backup-') && f.endsWith('.json')
  );

  const results: Array<{ file: string; manifest: BackupManifest; size: number }> = [];

  for (const file of backupFiles) {
    const filePath = join(dir, file);
    try {
      const fileStat = await stat(filePath);
      const raw = await readFile(filePath, 'utf-8');
      const parsed = JSON.parse(raw) as BackupPayload;
      if (parsed.manifest) {
        results.push({
          file,
          manifest: parsed.manifest,
          size: fileStat.size,
        });
      }
    } catch {
      // Skip corrupt backup files
      continue;
    }
  }

  // Sort newest first
  results.sort((a, b) => b.manifest.createdAt.localeCompare(a.manifest.createdAt));

  return results;
}

// ---------------------------------------------------------------------------
// autoBackup — called before risky operations (max once per hour)
// ---------------------------------------------------------------------------

export async function autoBackup(userId: string): Promise<string | null> {
  const dir = defaultBackupDir();

  // Check if a backup was created in the last hour
  let files: string[];
  try {
    files = await readdir(dir);
  } catch {
    // No backups dir yet — create one
    files = [];
  }

  const oneHourAgo = Date.now() - 60 * 60 * 1000;
  const recentBackup = files
    .filter((f) => f.startsWith('cocreators-backup-') && f.endsWith('.json'))
    .some((f) => {
      try {
        // Extract timestamp from filename: cocreators-backup-2026-04-05T12-00-00-000Z.json
        const tsStr = f
          .replace('cocreators-backup-', '')
          .replace('.json', '')
          .replace(/-(\d{2})-(\d{2})-(\d{3})Z$/, ':$1:$2.$3Z')
          .replace(/T(\d{2})-/, 'T$1:');
        const ts = new Date(tsStr).getTime();
        return !isNaN(ts) && ts > oneHourAgo;
      } catch {
        return false;
      }
    });

  if (recentBackup) {
    return null; // Skip — recent backup exists
  }

  try {
    return await saveBackupToDisk(userId, dir);
  } catch (err) {
    console.error('[backup-restore] autoBackup failed:', err);
    return null;
  }
}
