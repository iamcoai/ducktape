import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { archiveEmployeeForUser, syncEmployeeForUser } from '@/lib/actor-sync';

const createUserSchema = z.object({
  name: z.string().min(1).max(100),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  role: z.enum(['ADMIN', 'USER']).optional(),
});

const updateUserSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(100).optional(),
  email: z.string().email().optional(),
  password: z.string().min(8).max(128).optional(),
  role: z.enum(['ADMIN', 'USER']).optional(),
  canAccessKnowledge: z.boolean().optional(),
  aiEnabled: z.boolean().optional(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      avatar: true,
      role: true,
      canAccessKnowledge: true,
      aiEnabled: true,
      employee: {
        select: {
          id: true,
          name: true,
          status: true,
          departmentId: true,
          jobTitle: true,
        },
      },
      createdAt: true,
      updatedAt: true,
    },
    orderBy: { createdAt: 'asc' },
  });

  return NextResponse.json(users);
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json();
  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Validation error', details: parsed.error.errors }, { status: 400 });
  }
  const { name, email, password, role } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json({ error: 'Email already in use' }, { status: 409 });
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const createdUser = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      role: role || 'USER',
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
    },
  });

  await syncEmployeeForUser(prisma, {
    userId: createdUser.id,
    name: createdUser.name,
    email: createdUser.email,
    status: 'active',
  });

  const user = await prisma.user.findUnique({
    where: { id: createdUser.id },
    select: {
      id: true,
      name: true,
      email: true,
      avatar: true,
      role: true,
      canAccessKnowledge: true,
      aiEnabled: true,
      employee: {
        select: {
          id: true,
          name: true,
          status: true,
          departmentId: true,
          jobTitle: true,
        },
      },
      createdAt: true,
    },
  });

  return NextResponse.json(user, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json();
  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Validation error', details: parsed.error.errors }, { status: 400 });
  }
  const { id, name, email, password, role, canAccessKnowledge, aiEnabled } = parsed.data;

  const data: Record<string, unknown> = {};
  if (name !== undefined) data.name = name;
  if (email !== undefined) data.email = email;
  if (role !== undefined) data.role = role;
  if (canAccessKnowledge !== undefined) data.canAccessKnowledge = canAccessKnowledge;
  if (aiEnabled !== undefined) data.aiEnabled = aiEnabled;
  if (password) data.passwordHash = await bcrypt.hash(password, 12);

  const updatedUser = await prisma.user.update({
    where: { id },
    data,
    select: { id: true, name: true, email: true, avatar: true, role: true },
  });

  await syncEmployeeForUser(prisma, {
    userId: updatedUser.id,
    name: updatedUser.name,
    email: updatedUser.email,
    avatar: updatedUser.avatar,
    status: 'active',
  });

  const user = await prisma.user.findUnique({
    where: { id: updatedUser.id },
    select: {
      id: true,
      name: true,
      email: true,
      avatar: true,
      role: true,
      canAccessKnowledge: true,
      aiEnabled: true,
      employee: {
        select: {
          id: true,
          name: true,
          status: true,
          departmentId: true,
          jobTitle: true,
        },
      },
    },
  });

  return NextResponse.json(user);
}

export async function DELETE(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');

  if (!id) {
    return NextResponse.json({ error: 'id is required' }, { status: 400 });
  }

  // Don't allow deleting yourself
  if (id === session.user.id) {
    return NextResponse.json({ error: 'Cannot delete your own account' }, { status: 400 });
  }

  await archiveEmployeeForUser(prisma, id);
  await prisma.user.delete({ where: { id } });

  return NextResponse.json({ success: true });
}
