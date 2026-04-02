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

  // Create 12 departments for MKB
  const departments = [
    { name: 'Sales', slug: 'sales', icon: 'Receipt', color: '#22C55E', order: 0 },
    { name: 'Marketing', slug: 'marketing', icon: 'Megaphone', color: '#8B5CF6', order: 1 },
    { name: 'Administratie', slug: 'administratie', icon: 'Building', color: '#64748B', order: 2 },
    { name: 'Finance', slug: 'finance', icon: 'Coins', color: '#10B981', order: 3 },
    { name: 'Growth', slug: 'growth', icon: 'TrendingUp', color: '#F97316', order: 4 },
    { name: 'PR', slug: 'pr', icon: 'Newspaper', color: '#06B6D4', order: 5 },
    { name: 'HR', slug: 'hr', icon: 'Users', color: '#EC4899', order: 6 },
    { name: 'Operations', slug: 'operations', icon: 'Settings', color: '#F59E0B', order: 7 },
    { name: 'Engineering', slug: 'engineering', icon: 'Code', color: '#3B82F6', order: 8 },
    { name: 'Klantenservice', slug: 'klantenservice', icon: 'Headphones', color: '#14B8A6', order: 9 },
    { name: 'Legal', slug: 'legal', icon: 'Scale', color: '#EF4444', order: 10 },
    { name: 'Product', slug: 'product', icon: 'Layout', color: '#7C3AED', order: 11 },
  ];

  for (const dept of departments) {
    await prisma.department.upsert({
      where: { slug: dept.slug },
      update: {},
      create: dept,
    });
  }

  // Create sample projects
  const marketingDept = await prisma.department.findUnique({ where: { slug: 'marketing' } });
  const engineeringDept = await prisma.department.findUnique({ where: { slug: 'engineering' } });

  if (marketingDept) {
    const project = await prisma.project.upsert({
      where: { prefix: 'MKT' },
      update: {},
      create: {
        name: 'Q2 Marketing Campagne',
        description: 'Social media + content marketing voor Q2',
        prefix: 'MKT',
        departmentId: marketingDept.id,
        ownerId: admin.id,
        color: '#8B5CF6',
      },
    });

    // Create board for this project
    await prisma.kanbanBoard.create({
      data: {
        name: 'MKT Board',
        projectId: project.id,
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

    // Add admin as project member
    await prisma.projectMember.upsert({
      where: { projectId_userId: { projectId: project.id, userId: admin.id } },
      update: {},
      create: { projectId: project.id, userId: admin.id, role: 'OWNER' },
    });
  }

  if (engineeringDept) {
    const project = await prisma.project.upsert({
      where: { prefix: 'ENG' },
      update: {},
      create: {
        name: 'Platform v2.0',
        description: 'Major platform upgrade met nieuwe features',
        prefix: 'ENG',
        departmentId: engineeringDept.id,
        ownerId: admin.id,
        color: '#3B82F6',
      },
    });

    await prisma.kanbanBoard.create({
      data: {
        name: 'ENG Board',
        projectId: project.id,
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

    await prisma.projectMember.upsert({
      where: { projectId_userId: { projectId: project.id, userId: admin.id } },
      update: {},
      create: { projectId: project.id, userId: admin.id, role: 'OWNER' },
    });
  }

  console.log('Seed data created successfully');
  console.log(`  Admin: admin@solarif.ai / admin123`);
  console.log(`  Board: ${board.id}`);
  console.log(`  Departments: ${departments.length}`);
  console.log(`  Projects: 2 (MKT, ENG)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
