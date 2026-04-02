import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { createTask, startTask, completeTask, failTask } from '@/lib/task-tracker';
import { getModelForUser } from '@/lib/provider-routing';
import { queryKnowledgeForAgent } from '@/lib/knowledge-query';
import { streamText } from 'ai';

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

  // Get the kanban task
  const kanbanTask = await prisma.kanbanTask.findUnique({
    where: { id: kanbanTaskId },
  });
  if (!kanbanTask) {
    return NextResponse.json({ error: 'Task not found' }, { status: 404 });
  }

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

  // Update agent status
  await prisma.agent.update({
    where: { id: agent.id },
    data: { status: 'RUNNING' },
  });

  try {
    // Build prompt with knowledge
    const agentTools = agent.tools ? JSON.parse(agent.tools) : {};
    const hasKnowledge = agentTools.knowledgeIds?.length > 0 || agentTools.knowledgeMode === 'auto';
    let systemPrompt = agent.systemPrompt;

    if (hasKnowledge) {
      const results = await queryKnowledgeForAgent(agent.id, kanbanTask.title, {
        limit: 5,
        userId: session.user.id,
      });
      if (results.length > 0) {
        const ctx = results.map(r => `--- ${r.source} ---\n${r.content}\n--- End ---`).join('\n\n');
        systemPrompt = `${agent.systemPrompt}\n\n## Bedrijfskennis\n${ctx}`;
      }
    }

    const { model: aiModel } = await getModelForUser(session.user.id, agent.model);

    const prompt = `Voer de volgende taak uit:\n\nTitel: ${kanbanTask.title}\n${kanbanTask.description ? `Beschrijving: ${kanbanTask.description}` : ''}`;

    const result = await streamText({
      model: aiModel,
      system: systemPrompt,
      prompt,
      temperature: agent.temperature,
      maxTokens: agent.maxTokens,
    });

    let output = '';
    for await (const chunk of result.textStream) {
      output += chunk;
    }

    await completeTask(taskId, output);
    await prisma.agent.update({ where: { id: agent.id }, data: { status: 'IDLE' } });

    // Log as comment on the kanban task
    await prisma.taskComment.create({
      data: {
        content: `**Agent ${agent.name} resultaat:**\n\n${output}`,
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

    return NextResponse.json({ success: true, taskId, output });
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : 'Execution failed';
    await failTask(taskId, errorMsg);
    await prisma.agent.update({ where: { id: agent.id }, data: { status: 'ERROR' } });

    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
