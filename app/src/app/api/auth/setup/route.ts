import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const setupSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  email: z.string().email(),
  password: z.string().min(8).max(128),
});

export async function POST(req: NextRequest) {
  // Rate limit: max 10 setup attempts per IP per hour
  const ip = getClientIp(req);
  const rl = checkRateLimit(`setup:${ip}`, { limit: 10, windowMs: 60 * 60 * 1000 });
  if (!rl.success) {
    return NextResponse.json(
      { error: 'Te veel pogingen. Probeer het later opnieuw.' },
      { status: 429 }
    );
  }

  try {
    // Check if any user exists (setup should only work on first run)
    const existingUsers = await prisma.user.count();
    if (existingUsers > 0) {
      return NextResponse.json(
        { error: 'Setup already completed' },
        { status: 400 }
      );
    }

    const body = await req.json();
    const parsed = setupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation error', details: parsed.error.errors },
        { status: 400 }
      );
    }
    const { name, email, password } = parsed.data;

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: 'ADMIN',
      },
    });

    // Create default Kanban board
    await prisma.kanbanBoard.create({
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

    // Create default Orchestrator agent
    const orchestrator = await prisma.agent.create({
      data: {
        name: 'Orchestrator',
        description: 'AI Chief of Staff — coordinates all specialist agents',
        systemPrompt:
          'You are the SOLARIF Orchestrator, an AI Chief of Staff. You manage specialist agents, decompose tasks, and coordinate execution.',
        model: 'openai/gpt-4o',
        userId: user.id,
      },
    });

    // Create specialist agents
    const specialistAgents = [
      {
        name: 'Research Agent',
        description: 'Conducts web research, gathers data, and fact-checks information',
        systemPrompt: 'You are a research specialist. Find accurate, up-to-date information and present it in a clear, structured format.',
        model: 'openai/gpt-4o',
      },
      {
        name: 'Content Agent',
        description: 'Creates, edits, and refines written content in the brand tone of voice',
        systemPrompt: 'You are a content specialist. Create high-quality, engaging content that matches the brand voice and target audience.',
        model: 'anthropic/claude-3.5-sonnet',
      },
      {
        name: 'Task Agent',
        description: 'Manages Kanban tasks, scheduling, and project coordination',
        systemPrompt: 'You are a task management specialist. Help organize work into actionable tasks, set priorities, and track progress.',
        model: 'openai/gpt-4o-mini',
      },
    ];

    for (const agent of specialistAgents) {
      await prisma.agent.create({
        data: { ...agent, userId: user.id, parentId: orchestrator.id },
      });
    }

    // Create default brand config
    await prisma.brandConfig.create({
      data: {
        companyName: 'SOLARIF',
        primaryColor: '#0066FF',
        secondaryColor: '#1A1A2E',
        toneOfVoice: 'Professioneel, innovatief en toegankelijk. Gebruik heldere taal die gebruikers versterkt.',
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
          ownerId: user.id,
          color: '#8B5CF6',
        },
      });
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
      await prisma.projectMember.upsert({
        where: { projectId_userId: { projectId: project.id, userId: user.id } },
        update: {},
        create: { projectId: project.id, userId: user.id, role: 'OWNER' },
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
          ownerId: user.id,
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
        where: { projectId_userId: { projectId: project.id, userId: user.id } },
        update: {},
        create: { projectId: project.id, userId: user.id, role: 'OWNER' },
      });
    }

    return NextResponse.json({
      success: true,
      user: { id: user.id, email: user.email, role: user.role },
    });
  } catch (error) {
    console.error('Setup error:', error);
    return NextResponse.json(
      { error: 'Setup failed' },
      { status: 500 }
    );
  }
}
