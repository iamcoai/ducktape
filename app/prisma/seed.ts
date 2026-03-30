import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  // Create admin user
  const passwordHash = await bcrypt.hash('admin123', 12);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@solarif.ai' },
    update: {},
    create: {
      name: 'Admin',
      email: 'admin@solarif.ai',
      passwordHash,
      role: 'ADMIN',
    },
  });

  // Create default Kanban board
  const board = await prisma.kanbanBoard.create({
    data: {
      name: 'Main Board',
      columns: {
        create: [
          { name: 'Backlog', order: 0 },
          { name: 'Todo', order: 1 },
          { name: 'In Progress', order: 2 },
          { name: 'Review', order: 3 },
          { name: 'Done', order: 4 },
        ],
      },
    },
  });

  // Create Orchestrator agent
  await prisma.agent.create({
    data: {
      name: 'Orchestrator',
      description: 'AI Chief of Staff — coordinates all specialist agents and delegates tasks',
      systemPrompt:
        'You are the SOLARIF Orchestrator, an AI Chief of Staff. You manage specialist agents, decompose complex tasks into subtasks, and coordinate their execution. Always provide clear delegation and summarize results.',
      model: 'openai/gpt-4o',
      userId: admin.id,
    },
  });

  // Create specialist agents
  const specialistAgents = [
    {
      name: 'Research Agent',
      description: 'Conducts web research, gathers data, and fact-checks information',
      systemPrompt: 'You are a research specialist. Your role is to find accurate, up-to-date information from various sources and present it in a clear, structured format.',
      model: 'openai/gpt-4o',
    },
    {
      name: 'Content Agent',
      description: 'Creates, edits, and refines written content in the brand tone of voice',
      systemPrompt: 'You are a content specialist. Create high-quality, engaging content that matches the brand voice and target audience. Focus on clarity and impact.',
      model: 'anthropic/claude-3.5-sonnet',
    },
    {
      name: 'Task Agent',
      description: 'Manages Kanban tasks, scheduling, and project coordination',
      systemPrompt: 'You are a task management specialist. Help organize work into actionable tasks, set priorities, and track progress effectively.',
      model: 'openai/gpt-4o-mini',
    },
    {
      name: 'Knowledge Agent',
      description: 'Manages the knowledge base and answers questions from stored documents',
      systemPrompt: 'You are a knowledge management specialist. Organize information, answer questions from the knowledge base, and help maintain documentation quality.',
      model: 'openai/gpt-4o',
    },
  ];

  const orchestrator = await prisma.agent.findFirst({
    where: { name: 'Orchestrator' },
  });

  for (const agent of specialistAgents) {
    await prisma.agent.create({
      data: {
        ...agent,
        userId: admin.id,
        parentId: orchestrator?.id,
      },
    });
  }

  // Create default brand config
  await prisma.brandConfig.create({
    data: {
      companyName: 'SOLARIF',
      primaryColor: '#0066FF',
      secondaryColor: '#1A1A2E',
      toneOfVoice: 'Professional, innovative, and approachable. Use clear language that empowers users.',
    },
  });

  // Create sample knowledge files
  const rootFolder = await prisma.knowledgeFile.create({
    data: {
      name: 'Getting Started',
      path: '/getting-started',
      type: 'FOLDER',
    },
  });

  await prisma.knowledgeFile.create({
    data: {
      name: 'Welcome to SOLARIF',
      path: '/getting-started/welcome',
      type: 'FILE',
      parentId: rootFolder.id,
      content:
        '# Welcome to SOLARIF\n\nSOLARIF is your AI Native Workspace. Here you can:\n\n- Chat with AI models via OpenRouter\n- Manage tasks on the Kanban board\n- Organize knowledge in the Knowledge Base\n- Create and orchestrate AI agents\n- Track usage and analytics\n\nGet started by exploring the sidebar navigation.',
      tags: 'welcome,guide',
    },
  });

  console.log('Seed data created successfully');
  console.log(`  Admin: admin@solarif.ai / admin123`);
  console.log(`  Board: ${board.id}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
