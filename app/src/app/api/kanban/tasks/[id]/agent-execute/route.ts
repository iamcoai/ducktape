import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { createTask, startTask, completeTask, failTask } from '@/lib/task-tracker';
import { getModelForUser } from '@/lib/provider-routing';
import { queryKnowledgeForAgent } from '@/lib/knowledge-query';
import { processDocument } from '@/lib/knowledge-processor';
import { streamText } from 'ai';
import { emitTaskMessage, emitTaskStatus } from '@/lib/socket/task-events';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id: kanbanTaskId } = await params;
  const body = await req.json();
  const { agentId } = body;

  // Get the kanban task — include the column → board → project chain so we
  // can pass project context (name, description, project-scoped knowledge)
  // to the agent. This is the Stage 2 sync wiring.
  const kanbanTask = await prisma.kanbanTask.findUnique({
    where: { id: kanbanTaskId },
    include: {
      column: {
        include: {
          board: {
            include: {
              project: {
                select: {
                  id: true,
                  name: true,
                  description: true,
                  prefix: true,
                  contact: { select: { id: true, name: true, isCompany: true } },
                },
              },
            },
          },
        },
      },
    },
  });
  if (!kanbanTask) {
    return NextResponse.json({ error: 'Task not found' }, { status: 404 });
  }

  const project = kanbanTask.column?.board?.project ?? null;

  // Get the agent
  const targetAgentId = agentId || kanbanTask.agentId;
  if (!targetAgentId) {
    return NextResponse.json({ error: 'No agent assigned to this task' }, { status: 400 });
  }

  const agent = await prisma.agent.findUnique({ where: { id: targetAgentId } });
  if (!agent) {
    return NextResponse.json({ error: 'Agent not found' }, { status: 404 });
  }

  // Create tracked task
  const taskId = await createTask({
    task: kanbanTask.title,
    agentId: agent.id,
    requesterId: session.user.id,
    kanbanTaskId,
    label: `${agent.name}: ${kanbanTask.title}`,
    input: `${kanbanTask.title}\n\n${kanbanTask.description || ''}`,
  });

  await startTask(taskId);
  emitTaskStatus(taskId, agent.id, 'RUNNING');

  // Update agent status
  await prisma.agent.update({
    where: { id: agent.id },
    data: { status: 'RUNNING' },
  });

  try {
    // Stage 1+2 sync: query the knowledge base scoped to *this project* if
    // the task lives in a project. The project owner controls the
    // ProjectKnowledgeFile whitelist; agents only see what is on it. If
    // no project context is available, fall back to the agent's own
    // knowledge configuration (legacy behaviour).
    const knowledgeResults = await queryKnowledgeForAgent(agent.id, kanbanTask.title, {
      limit: 5,
      userId: session.user.id,
      projectId: project?.id,
    });
    let systemPrompt = agent.systemPrompt;

    // Inject project context first so the agent knows what it's working on.
    if (project) {
      const projectBlock = [
        `## Project context`,
        `Je werkt op project **${project.name}** (prefix: ${project.prefix}).`,
        project.description ? `Doel: ${project.description}` : null,
        project.contact ? `Klant: ${project.contact.name}` : null,
      ]
        .filter(Boolean)
        .join('\n');
      systemPrompt = `${systemPrompt}\n\n${projectBlock}`;
    }

    if (knowledgeResults.length > 0) {
      const ctx = knowledgeResults
        .map(r => `--- ${r.source} [${r.category}] ---\n${r.abstract}\n\n${r.content}\n--- End ---`)
        .join('\n\n');
      const header = project
        ? `## Project kennis\nDe volgende documenten zijn door de project-eigenaar gekoppeld aan dit project:`
        : `## Bedrijfskennis\nGebruik onderstaande documenten als context:`;
      systemPrompt = `${systemPrompt}\n\n${header}\n\n${ctx}`;
    }

    const { model: aiModel } = await getModelForUser(session.user.id, agent.model);

    const prompt = `Voer de volgende taak uit:\n\nTitel: ${kanbanTask.title}\n${kanbanTask.description ? `Beschrijving: ${kanbanTask.description}` : ''}`;

    const result = await streamText({
      model: aiModel,
      system: systemPrompt,
      prompt,
      temperature: agent.temperature,
      maxOutputTokens: agent.maxTokens,
    });

    let output = '';
    for await (const chunk of result.textStream) {
      output += chunk;
      // Emit text chunks periodically (every ~200 chars to avoid flooding)
      if (output.length % 200 < chunk.length) {
        emitTaskMessage(taskId, agent.id, 'text', { content: chunk });
      }
    }

    await completeTask(taskId, output);
    emitTaskStatus(taskId, agent.id, 'SUCCEEDED', { output: output.slice(0, 500) });
    await prisma.agent.update({ where: { id: agent.id }, data: { status: 'IDLE' } });

    // Build knowledge attribution footer
    const usedDocs = knowledgeResults.length > 0
      ? `\n\n---\n*Gebruikte kennisdocumenten: ${knowledgeResults.map(r => r.source).join(', ')}*`
      : '';

    // Log as comment on the kanban task
    await prisma.taskComment.create({
      data: {
        content: `**Agent ${agent.name} resultaat:**\n\n${output}${usedDocs}`,
        taskId: kanbanTaskId,
        authorId: session.user.id,
        agentId: agent.id,
      },
    });

    // Log activity
    await prisma.taskActivity.create({
      data: {
        taskId: kanbanTaskId,
        userId: session.user.id,
        agentId: agent.id,
        action: 'AGENT_COMPLETED',
      },
    });

    // Save agent output to knowledge base (auto-create "Agent Resultaten" folder)
    await saveAgentOutputToKnowledge(`${agent.name} — ${kanbanTask.title}`, output);

    return NextResponse.json({ success: true, taskId, output });
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : 'Execution failed';
    await failTask(taskId, errorMsg);
    emitTaskStatus(taskId, agent.id, 'FAILED', { error: errorMsg });
    await prisma.agent.update({ where: { id: agent.id }, data: { status: 'ERROR' } });

    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}

/**
 * Save agent task output as a knowledge file under "Agent Resultaten" folder.
 * Creates the folder if it does not exist. Swallows errors so agent execution never fails.
 */
async function saveAgentOutputToKnowledge(
  title: string,
  content: string
): Promise<void> {
  try {
    // Only save outputs of substance (> 100 chars)
    if (!content || content.trim().length < 100) return;

    // Find or create the "Agent Resultaten" root folder
    let folder = await prisma.knowledgeFile.findFirst({
      where: { type: 'FOLDER', name: 'Agent Resultaten', parentId: null },
    });
    if (!folder) {
      folder = await prisma.knowledgeFile.create({
        data: {
          name: 'Agent Resultaten',
          path: '/Agent Resultaten',
          type: 'FOLDER',
          parentId: null,
          tags: '',
          content: null,
        },
      });
    }

    const safeName = title.slice(0, 80).replace(/[\/\\:*?"<>|]/g, '-');
    const path = `${folder.path}/${safeName}`;
    const meta = processDocument(safeName, content, path);

    await prisma.knowledgeFile.create({
      data: {
        name: safeName,
        path,
        type: 'FILE',
        parentId: folder.id,
        content,
        tags: 'agent,resultaat',
        abstract: meta.abstract,
        keywords: meta.keywords,
        category: 'agent-output',
        language: meta.language,
        wordCount: meta.wordCount,
      },
    });
  } catch {
    // Non-critical — never fail agent execution because of this
  }
}
