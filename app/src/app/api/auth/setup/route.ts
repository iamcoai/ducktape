import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request) {
  try {
    // Check if any user exists (setup should only work on first run)
    const existingUsers = await prisma.user.count();
    if (existingUsers > 0) {
      return NextResponse.json(
        { error: 'Setup already completed' },
        { status: 400 }
      );
    }

    const { name, email, password } = await req.json();

    if (!email || !password || password.length < 8) {
      return NextResponse.json(
        { error: 'Email and password (min 8 chars) are required' },
        { status: 400 }
      );
    }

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
    await prisma.agent.create({
      data: {
        name: 'Orchestrator',
        description: 'AI Chief of Staff — coordinates all specialist agents',
        systemPrompt:
          'You are the SOLARIF Orchestrator, an AI Chief of Staff. You manage specialist agents, decompose tasks, and coordinate execution.',
        model: 'openai/gpt-4o',
        userId: user.id,
      },
    });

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
