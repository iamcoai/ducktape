import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const BOARD_COLUMNS = [
  { name: 'Backlog', order: 0 },
  { name: 'Todo', order: 1 },
  { name: 'In Progress', order: 2 },
  { name: 'Review', order: 3 },
  { name: 'Done', order: 4 },
];

async function main() {
  // Create admin user
  const passwordHash = await bcrypt.hash('admin123', 12);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@cocreators.ai' },
    update: {},
    create: {
      name: 'Admin',
      email: 'admin@cocreators.ai',
      passwordHash,
      role: 'ADMIN',
    },
  });

  // Create default Kanban board (idempotent)
  let board = await prisma.kanbanBoard.findFirst({ where: { name: 'Main Board', projectId: null } });
  if (!board) {
    board = await prisma.kanbanBoard.create({
      data: {
        name: 'Main Board',
        columns: { create: BOARD_COLUMNS },
      },
    });
  }

  // Create Orchestrator agent (idempotent)
  let orchestrator = await prisma.agent.findFirst({ where: { name: 'Orchestrator', userId: admin.id } });
  if (!orchestrator) {
    orchestrator = await prisma.agent.create({
      data: {
        name: 'Orchestrator',
        description: 'AI Chief of Staff — coordinates all specialist agents and delegates tasks',
        systemPrompt:
          'You are the COCREATORS Orchestrator, an AI Chief of Staff. You manage specialist agents, decompose complex tasks into subtasks, and coordinate their execution. Always provide clear delegation and summarize results.',
        model: 'openai/gpt-4o',
        userId: admin.id,
      },
    });
  }

  // Create specialist agents (idempotent)
  const specialistAgents = [
    {
      name: 'Research Agent',
      description: 'Conducts web research, gathers data, and fact-checks information',
      systemPrompt:
        'You are a research specialist. Your role is to find accurate, up-to-date information from various sources and present it in a clear, structured format.',
      model: 'openai/gpt-4o',
    },
    {
      name: 'Content Agent',
      description: 'Creates, edits, and refines written content in the brand tone of voice',
      systemPrompt:
        'You are a content specialist. Create high-quality, engaging content that matches the brand voice and target audience. Focus on clarity and impact.',
      model: 'anthropic/claude-3.5-sonnet',
    },
    {
      name: 'Task Agent',
      description: 'Manages Kanban tasks, scheduling, and project coordination',
      systemPrompt:
        'You are a task management specialist. Help organize work into actionable tasks, set priorities, and track progress effectively.',
      model: 'openai/gpt-4o-mini',
    },
    {
      name: 'Knowledge Agent',
      description: 'Manages the knowledge base and answers questions from stored documents',
      systemPrompt:
        'You are a knowledge management specialist. Organize information, answer questions from the knowledge base, and help maintain documentation quality.',
      model: 'openai/gpt-4o',
    },
  ];

  for (const agentData of specialistAgents) {
    const exists = await prisma.agent.findFirst({ where: { name: agentData.name, userId: admin.id } });
    if (!exists) {
      await prisma.agent.create({
        data: { ...agentData, userId: admin.id, parentId: orchestrator.id },
      });
    }
  }

  // Create default brand config (idempotent)
  const brandExists = await prisma.brandConfig.findFirst();
  if (!brandExists) {
    await prisma.brandConfig.create({
      data: {
        companyName: 'COCREATORS',
        primaryColor: '#0066FF',
        secondaryColor: '#1A1A2E',
        toneOfVoice: 'Professional, innovative, and approachable. Use clear language that empowers users.',
      },
    });
  }

  // Create sample knowledge files (idempotent)
  let rootFolder = await prisma.knowledgeFile.findFirst({ where: { path: '/getting-started' } });
  if (!rootFolder) {
    rootFolder = await prisma.knowledgeFile.create({
      data: {
        name: 'Getting Started',
        path: '/getting-started',
        type: 'FOLDER',
      },
    });
  }

  const welcomeExists = await prisma.knowledgeFile.findFirst({ where: { path: '/getting-started/welcome' } });
  if (!welcomeExists) {
    await prisma.knowledgeFile.create({
      data: {
        name: 'Welcome to COCREATORS',
        path: '/getting-started/welcome',
        type: 'FILE',
        parentId: rootFolder.id,
        content:
          '# Welcome to COCREATORS\n\nCOCREATORS is your AI Native Workspace. Here you can:\n\n- Chat with AI models via OpenRouter\n- Manage tasks on the Kanban board\n- Organize knowledge in the Knowledge Base\n- Create and orchestrate AI agents\n- Track usage and analytics\n\nGet started by exploring the sidebar navigation.',
        tags: 'welcome,guide',
      },
    });
  }

  // Create 12 departments for MKB (idempotent)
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

  // Create sample projects — one per key department (idempotent)
  const projectDefs = [
    {
      prefix: 'MKT',
      name: 'Q2 Marketing Campagne',
      description: 'Social media + content marketing voor Q2',
      deptSlug: 'marketing',
      color: '#8B5CF6',
    },
    {
      prefix: 'SAL',
      name: 'Sales Pipeline Q2',
      description: 'Leadgeneratie en klantacquisitie voor Q2',
      deptSlug: 'sales',
      color: '#22C55E',
    },
    {
      prefix: 'OPS',
      name: 'Operations Optimalisatie',
      description: 'Procesverbetering en efficiëntie in operaties',
      deptSlug: 'operations',
      color: '#F59E0B',
    },
    {
      prefix: 'ENG',
      name: 'Platform v2.0',
      description: 'Major platform upgrade met nieuwe features',
      deptSlug: 'engineering',
      color: '#3B82F6',
    },
  ];

  let projectCount = 0;
  for (const p of projectDefs) {
    const dept = await prisma.department.findUnique({ where: { slug: p.deptSlug } });
    if (!dept) continue;

    const project = await prisma.project.upsert({
      where: { prefix: p.prefix },
      update: {},
      create: {
        name: p.name,
        description: p.description,
        prefix: p.prefix,
        departmentId: dept.id,
        ownerId: admin.id,
        color: p.color,
      },
    });

    // Create board for project (idempotent)
    const boardExists = await prisma.kanbanBoard.findFirst({ where: { projectId: project.id } });
    if (!boardExists) {
      await prisma.kanbanBoard.create({
        data: {
          name: `${p.prefix} Board`,
          projectId: project.id,
          columns: { create: BOARD_COLUMNS },
        },
      });
    }

    // Add admin as project owner (idempotent)
    await prisma.projectMember.upsert({
      where: { projectId_userId: { projectId: project.id, userId: admin.id } },
      update: {},
      create: { projectId: project.id, userId: admin.id, role: 'OWNER' },
    });

    projectCount++;
  }

  console.log('Seed data created successfully');
  console.log(`  Admin: admin@cocreators.ai / admin123`);
  console.log(`  Board: ${board.id}`);
  console.log(`  Departments: ${departments.length}`);
  console.log(`  Projects: ${projectCount} (MKT, SAL, OPS, ENG)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
