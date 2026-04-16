/**
 * Workspace Manager — git worktree provisioning for agent build tasks.
 *
 * Pattern: Multica repocache/cache.go CreateWorktree() (lines 279-376).
 * Each agent task gets an isolated git worktree on its own branch.
 * Worktrees survive server restarts (they're just directories + git branches).
 *
 * Recovery: workDir + branchName are persisted in AgentTask. On restart,
 * the orchestrator checks if the worktree still exists and reuses it.
 *
 * Cleanup: worktrees are NEVER auto-removed. Admin decides when to prune.
 * Branches are kept for review/audit even after task completion.
 */
import { exec as execCb } from 'child_process';
import { promisify } from 'util';
import { existsSync, mkdirSync } from 'fs';
import path from 'path';

const exec = promisify(execCb);

// Root directory for all build workspaces (relative to app/)
const WORKSPACES_ROOT = path.resolve(process.cwd(), 'build-workspaces');

export interface WorkspaceInfo {
  workDir: string;      // absolute path to the worktree
  branchName: string;   // git branch name
  repoRoot: string;     // root of the main git repo
  isReused: boolean;    // true if we reused an existing worktree
}

/**
 * Sanitize a string for use in branch names and directory names.
 */
function sanitize(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').slice(0, 40);
}

/**
 * Get the root of the git repo (the cocreators/ directory, not app/).
 */
async function getRepoRoot(): Promise<string> {
  const { stdout } = await exec('git rev-parse --show-toplevel', { cwd: process.cwd() });
  return stdout.trim();
}

/**
 * Create an isolated git worktree for an agent build task.
 *
 * Branch naming: agent/{characterName}/{shortTaskId}
 * Directory: build-workspaces/{characterName}-{shortTaskId}/
 *
 * If the worktree already exists (resumption after crash), reuse it.
 */
export async function createWorkspace(
  agentName: string,
  taskId: string,
  opts?: { baseBranch?: string }
): Promise<WorkspaceInfo> {
  const repoRoot = await getRepoRoot();
  const baseBranch = opts?.baseBranch || 'main';
  const shortId = taskId.slice(-8);
  const safeName = sanitize(agentName);

  const branchName = `agent/${safeName}/${shortId}`;
  const dirName = `${safeName}-${shortId}`;
  const workDir = path.join(WORKSPACES_ROOT, dirName);

  // Ensure workspaces root exists
  if (!existsSync(WORKSPACES_ROOT)) {
    mkdirSync(WORKSPACES_ROOT, { recursive: true });
  }

  // Check if worktree already exists (resumption after crash)
  if (existsSync(workDir)) {
    console.log(`[workspace] Reusing existing worktree: ${workDir} (branch: ${branchName})`);

    // Reset to clean state (Multica pattern: git reset --hard + git clean -fd)
    try {
      await exec(`git -C "${workDir}" reset --hard`, { cwd: repoRoot });
      await exec(`git -C "${workDir}" clean -fd`, { cwd: repoRoot });
    } catch {
      // Non-fatal — worktree might be in a broken state, we'll try to use it anyway
    }

    return { workDir, branchName, repoRoot, isReused: true };
  }

  // Fetch latest before creating worktree (non-fatal if offline)
  try {
    await exec(`git fetch origin ${baseBranch}`, { cwd: repoRoot, timeout: 10000 });
  } catch {
    console.log('[workspace] Fetch failed (offline?) — using local HEAD');
  }

  // Determine base ref
  let baseRef = baseBranch;
  try {
    await exec(`git rev-parse origin/${baseBranch}`, { cwd: repoRoot });
    baseRef = `origin/${baseBranch}`;
  } catch {
    // origin doesn't exist, use local branch
  }

  // Create the worktree with a new branch
  // Multica pattern: git worktree add -b <branch> <path> <baseRef>
  try {
    await exec(
      `git worktree add -b "${branchName}" "${workDir}" "${baseRef}"`,
      { cwd: repoRoot }
    );
    console.log(`[workspace] Created worktree: ${workDir} (branch: ${branchName}, base: ${baseRef})`);
  } catch (err) {
    // Branch might already exist from a previous incomplete run
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('already exists')) {
      // Try without -b (checkout existing branch)
      await exec(
        `git worktree add "${workDir}" "${branchName}"`,
        { cwd: repoRoot }
      );
      console.log(`[workspace] Created worktree with existing branch: ${workDir} (branch: ${branchName})`);
    } else {
      throw err;
    }
  }

  // Exclude agent context files from git tracking (Multica pattern)
  const excludeFile = path.join(workDir, '.git', 'info', 'exclude');
  try {
    const { writeFileSync } = await import('fs');
    const excludes = [
      '.agent_context',
      'CLAUDE.md',
      'AGENTS.md',
      '.claude/',
      'build-manifest.json',
    ].join('\n');
    writeFileSync(excludeFile, excludes + '\n', { flag: 'a' });
  } catch {
    // Non-fatal
  }

  return { workDir, branchName, repoRoot, isReused: false };
}

/**
 * Check if a workspace exists and is valid.
 */
export function workspaceExists(workDir: string): boolean {
  return existsSync(workDir) && existsSync(path.join(workDir, '.git'));
}

/**
 * Commit all changes in a workspace with a descriptive message.
 * Called after agent completes a task to ensure work is persisted in git.
 */
export async function commitWorkspace(
  workDir: string,
  message: string,
  agentName: string
): Promise<string | null> {
  try {
    // Stage all changes
    await exec('git add -A', { cwd: workDir });

    // Check if there's anything to commit
    const { stdout: status } = await exec('git status --porcelain', { cwd: workDir });
    if (!status.trim()) return null; // Nothing to commit

    // Commit with agent attribution
    const { stdout } = await exec(
      `git commit -m "${message.replace(/"/g, '\\"')}" --author="${agentName} <agent@cocreators.ai>"`,
      { cwd: workDir }
    );

    const commitMatch = stdout.match(/\[[\w/]+ ([a-f0-9]+)\]/);
    const commitHash = commitMatch?.[1] || null;
    console.log(`[workspace] Committed: ${commitHash} in ${workDir}`);
    return commitHash;
  } catch (err) {
    console.error('[workspace] Commit failed:', err instanceof Error ? err.message : err);
    return null;
  }
}

/**
 * Get a diff summary of all changes in a workspace relative to its base.
 * Used for the Inbox approval card.
 */
export async function getWorkspaceDiff(workDir: string): Promise<{
  files: string[];
  stats: string;
  diff: string;
}> {
  try {
    const { stdout: files } = await exec('git diff --name-only HEAD~1 2>/dev/null || git diff --name-only HEAD', { cwd: workDir });
    const { stdout: stats } = await exec('git diff --stat HEAD~1 2>/dev/null || git diff --stat HEAD', { cwd: workDir });
    const { stdout: diff } = await exec('git diff HEAD~1 2>/dev/null || git diff HEAD', { cwd: workDir });

    return {
      files: files.trim().split('\n').filter(Boolean),
      stats: stats.trim(),
      diff: diff.slice(0, 10000), // Cap at 10KB for display
    };
  } catch {
    return { files: [], stats: '', diff: '' };
  }
}

/**
 * Remove a workspace (admin action, never automatic).
 * Multica pattern: git worktree remove --force + git branch -D
 */
export async function removeWorkspace(workDir: string, branchName: string): Promise<void> {
  const repoRoot = await getRepoRoot();

  try {
    await exec(`git worktree remove --force "${workDir}"`, { cwd: repoRoot });
  } catch {
    console.warn(`[workspace] Failed to remove worktree: ${workDir}`);
  }

  try {
    await exec(`git branch -D "${branchName}"`, { cwd: repoRoot });
  } catch {
    console.warn(`[workspace] Failed to delete branch: ${branchName}`);
  }

  console.log(`[workspace] Removed: ${workDir} (branch: ${branchName})`);
}

/**
 * List all active workspaces (for admin overview).
 */
export async function listWorkspaces(): Promise<Array<{ path: string; branch: string }>> {
  try {
    const repoRoot = await getRepoRoot();
    const { stdout } = await exec('git worktree list --porcelain', { cwd: repoRoot });
    const entries: Array<{ path: string; branch: string }> = [];

    const lines = stdout.split('\n');
    let currentPath = '';
    for (const line of lines) {
      if (line.startsWith('worktree ')) currentPath = line.slice(9);
      if (line.startsWith('branch ') && currentPath.includes('build-workspaces')) {
        entries.push({ path: currentPath, branch: line.slice(7) });
      }
    }
    return entries;
  } catch {
    return [];
  }
}
