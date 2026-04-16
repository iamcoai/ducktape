/**
 * Module Activator — merge agent-built code into the live app.
 *
 * Called when a build approval is APPROVED. Takes the agent's worktree
 * branch and merges it into main (or the target branch).
 *
 * This is where COCREATORS goes beyond Multica — they don't have post-review
 * activation. We do: approve → merge → live.
 */
import { exec as execCb } from 'child_process';
import { promisify } from 'util';
import { prisma } from '@/lib/prisma';

const exec = promisify(execCb);

export interface ActivateResult {
  merged: boolean;
  mergeCommit: string | null;
  conflicts: string[];
  error: string | null;
}

/**
 * Activate a module by merging the agent's branch into the target branch.
 *
 * Steps:
 * 1. Verify the branch exists
 * 2. Try a fast-forward merge first (cleanest)
 * 3. If FF fails, try a regular merge
 * 4. If merge conflicts → report them, don't force
 * 5. Update the Approval status
 */
export async function activateModule(approvalId: string): Promise<ActivateResult> {
  const approval = await prisma.approval.findUniqueOrThrow({
    where: { id: approvalId },
  });

  let payload: {
    agentTaskId: string;
    agentName: string;
    taskTitle: string;
    workDir: string;
    branchName: string;
    commitHash: string | null;
    files: string[];
  };

  try {
    payload = JSON.parse(approval.payload);
  } catch {
    return { merged: false, mergeCommit: null, conflicts: [], error: 'Kon approval payload niet parsen' };
  }

  const { branchName, agentName, taskTitle } = payload;
  const targetBranch = 'main';

  // Get repo root
  let repoRoot: string;
  try {
    const { stdout } = await exec('git rev-parse --show-toplevel', { cwd: process.cwd() });
    repoRoot = stdout.trim();
  } catch {
    return { merged: false, mergeCommit: null, conflicts: [], error: 'Kon git repo root niet vinden' };
  }

  // 1. Verify branch exists
  try {
    await exec(`git rev-parse --verify "${branchName}"`, { cwd: repoRoot });
  } catch {
    return { merged: false, mergeCommit: null, conflicts: [], error: `Branch "${branchName}" bestaat niet` };
  }

  // 2. Stash any local changes on the target branch
  try {
    await exec(`git stash`, { cwd: repoRoot });
  } catch { /* no changes to stash — fine */ }

  // 3. Checkout target branch
  try {
    await exec(`git checkout ${targetBranch}`, { cwd: repoRoot });
  } catch (err) {
    return { merged: false, mergeCommit: null, conflicts: [], error: `Kon niet naar ${targetBranch} switchen: ${err instanceof Error ? err.message : String(err)}` };
  }

  // 4. Try merge
  try {
    const mergeMsg = `feat: activate "${taskTitle}" by ${agentName}\n\nApproval: ${approvalId}\nBranch: ${branchName}`;
    const { stdout } = await exec(
      `git merge "${branchName}" --no-ff -m "${mergeMsg.replace(/"/g, '\\"')}"`,
      { cwd: repoRoot }
    );

    // Extract merge commit hash
    const commitMatch = stdout.match(/([a-f0-9]{7,40})/);
    const mergeCommit = commitMatch?.[0] || null;

    console.log(`[activator] Merged ${branchName} → ${targetBranch}: ${mergeCommit}`);

    // 5. Pop stash if we stashed
    try { await exec('git stash pop', { cwd: repoRoot }); } catch { /* nothing stashed */ }

    return { merged: true, mergeCommit, conflicts: [], error: null };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);

    // Check for merge conflicts
    if (errMsg.includes('CONFLICT') || errMsg.includes('Automatic merge failed')) {
      // Get conflicting files
      let conflicts: string[] = [];
      try {
        const { stdout } = await exec('git diff --name-only --diff-filter=U', { cwd: repoRoot });
        conflicts = stdout.trim().split('\n').filter(Boolean);
      } catch { /* can't get conflict list */ }

      // Abort the merge — don't leave the repo in a conflicted state
      try { await exec('git merge --abort', { cwd: repoRoot }); } catch { /* already clean */ }
      try { await exec('git stash pop', { cwd: repoRoot }); } catch { /* nothing stashed */ }

      console.warn(`[activator] Merge conflicts in ${branchName}: ${conflicts.join(', ')}`);
      return { merged: false, mergeCommit: null, conflicts, error: 'Merge conflicts — handmatige review nodig' };
    }

    // Other error
    try { await exec('git merge --abort', { cwd: repoRoot }); } catch { /* clean up */ }
    try { await exec('git stash pop', { cwd: repoRoot }); } catch { /* nothing stashed */ }

    return { merged: false, mergeCommit: null, conflicts: [], error: errMsg.slice(0, 500) };
  }
}
