/**
 * Build Orchestrator — entry point for agent build tasks.
 *
 * Pattern: Multica service/task.go EnqueueTaskForIssue().
 * triggerBuild() coordinates: workspace → scoped tools → prompt → task → heartbeat.
 *
 * Flow:
 *   1. Create or reuse git worktree
 *   2. Create AgentTask with originKind='build' + workDir + branchName
 *   3. Heartbeat picks it up → runs with scoped tools + build prompt
 *   4. On completion: auto-commit, create Approval for human review
 */
import { prisma } from '@/lib/prisma';
import { createWorkspace, workspaceExists, commitWorkspace, getWorkspaceDiff } from './workspace-manager';
import { buildPromptSupplement, type BuildPromptContext } from './prompt-supplement';

export interface TriggerBuildParams {
  agentId: string;
  kanbanTaskId: string;
  requesterId: string;
  projectId?: string;
}

export interface TriggerBuildResult {
  agentTaskId: string;
  workDir: string;
  branchName: string;
  isResumed: boolean;
}

/**
 * Trigger a build task for an agent on a kanban task.
 *
 * Creates workspace + AgentTask. The heartbeat service picks it up
 * and runs it with scoped tools.
 */
export async function triggerBuild(params: TriggerBuildParams): Promise<TriggerBuildResult> {
  const { agentId, kanbanTaskId, requesterId, projectId } = params;

  // 1. Get the agent + kanban task
  const [agent, kanbanTask] = await Promise.all([
    prisma.agent.findUniqueOrThrow({ where: { id: agentId } }),
    prisma.kanbanTask.findUniqueOrThrow({
      where: { id: kanbanTaskId },
      include: {
        column: {
          include: {
            board: {
              include: {
                project: {
                  select: { id: true, name: true, description: true, contact: { select: { name: true } } },
                },
              },
            },
          },
        },
      },
    }),
  ]);

  const project = kanbanTask.column?.board?.project ?? null;

  // 2. Check for existing build task (session resumption — Multica pattern)
  const existingTask = await prisma.agentTask.findFirst({
    where: {
      agentId,
      kanbanTaskId,
      originKind: 'build',
      status: { in: ['QUEUED', 'RUNNING'] },
    },
  });

  if (existingTask) {
    console.log(`[orchestrator] Existing build task found: ${existingTask.id}, reusing`);
    return {
      agentTaskId: existingTask.id,
      workDir: existingTask.workDir || '',
      branchName: existingTask.branchName || '',
      isResumed: true,
    };
  }

  // 3. Create workspace (or reuse from previous incomplete run)
  const workspace = await createWorkspace(agent.name, kanbanTaskId);
  console.log(`[orchestrator] Workspace: ${workspace.workDir} (reused: ${workspace.isReused})`);

  // 4. Build the prompt supplement
  const promptCtx: BuildPromptContext = {
    agentName: agent.name,
    agentTitle: agent.title || agent.role,
    taskTitle: kanbanTask.title,
    taskDescription: kanbanTask.description,
    projectName: project?.name || null,
    projectDescription: project?.description || null,
    customerName: project?.contact?.name || null,
    workDir: workspace.workDir,
    availableTools: ['write_file', 'edit_file', 'read_file', 'bash', 'list_files'],
  };
  const buildPrompt = buildPromptSupplement(promptCtx);

  // 5. Create the AgentTask with build metadata
  const agentTask = await prisma.agentTask.create({
    data: {
      task: kanbanTask.title,
      label: `build:${agent.name}:${kanbanTask.title.slice(0, 50)}`,
      description: kanbanTask.description,
      agentId,
      requesterId,
      kanbanTaskId,
      projectId: projectId || project?.id || undefined,
      originKind: 'build',
      status: 'QUEUED',
      input: buildPrompt,
      workDir: workspace.workDir,
      branchName: workspace.branchName,
    },
  });

  console.log(`[orchestrator] Build task created: ${agentTask.id} for ${agent.name} on "${kanbanTask.title}"`);

  // 6. Update agent status to signal heartbeat
  await prisma.agent.update({
    where: { id: agentId },
    data: { status: 'QUEUED' },
  });

  return {
    agentTaskId: agentTask.id,
    workDir: workspace.workDir,
    branchName: workspace.branchName,
    isResumed: false,
  };
}

/**
 * Complete a build task — auto-commit + create Approval for human review.
 * Called by heartbeat-service after the agent finishes.
 */
export async function completeBuild(agentTaskId: string): Promise<{
  commitHash: string | null;
  files: string[];
  diff: string;
}> {
  const task = await prisma.agentTask.findUniqueOrThrow({
    where: { id: agentTaskId },
    include: { agent: true },
  });

  if (!task.workDir) {
    console.warn(`[orchestrator] No workDir for task ${agentTaskId}`);
    return { commitHash: null, files: [], diff: '' };
  }

  // 1. Auto-commit all changes
  const commitHash = await commitWorkspace(
    task.workDir,
    `feat: ${task.task} (by ${task.agent.name})`,
    task.agent.name
  );

  // 2. Get diff for approval card
  const { files, diff } = await getWorkspaceDiff(task.workDir);

  // 3. Create Approval for human review (if there were changes)
  if (files.length > 0) {
    await prisma.approval.create({
      data: {
        type: 'MODULE_INSTALL',
        status: 'PENDING',
        payload: JSON.stringify({
          agentTaskId,
          agentName: task.agent.name,
          taskTitle: task.task,
          workDir: task.workDir,
          branchName: task.branchName,
          commitHash,
          files,
          diffPreview: diff.slice(0, 5000),
        }),
        requestedByAgentId: task.agentId,
      },
    });
    console.log(`[orchestrator] Approval created for ${files.length} changed files`);
  }

  // 4. Create notification
  await prisma.notification.create({
    data: {
      userId: task.requesterId,
      title: `Build klaar: ${task.task}`,
      body: `${task.agent.name} heeft ${files.length} bestanden aangemaakt/gewijzigd. Review in je Inbox.`,
      type: 'AGENT_UPDATE',
    },
  });

  return { commitHash, files, diff };
}
