import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';

type PrismaLike = typeof prisma;

function randomPassword() {
  return crypto.randomBytes(24).toString('hex');
}

export async function syncEmployeeForUser(
  db: PrismaLike,
  params: {
    userId: string;
    name?: string | null;
    email: string;
    avatar?: string | null;
    status?: 'active' | 'archived';
  }
) {
  const existing =
    (await db.employee.findFirst({ where: { userId: params.userId } })) ??
    (await db.employee.findFirst({
      where: {
        email: params.email,
        OR: [{ userId: null }, { userId: params.userId }],
      },
    }));

  if (existing) {
    return db.employee.update({
      where: { id: existing.id },
      data: {
        userId: params.userId,
        name: params.name ?? existing.name,
        email: params.email,
        avatar: params.avatar ?? existing.avatar,
        status: params.status ?? existing.status,
      },
    });
  }

  return db.employee.create({
    data: {
      userId: params.userId,
      name: params.name ?? params.email,
      email: params.email,
      avatar: params.avatar ?? null,
      status: params.status ?? 'active',
    },
  });
}

export async function syncUserForEmployee(
  db: PrismaLike,
  params: {
    employeeId: string;
    userId?: string | null;
    name: string;
    email?: string | null;
    avatar?: string | null;
    status?: 'active' | 'archived';
  }
) {
  let user =
    (params.userId
      ? await db.user.findUnique({ where: { id: params.userId } })
      : null) ??
    (params.email
      ? await db.user.findUnique({ where: { email: params.email } }).catch(() => null)
      : null);

  if (user) {
    user = await db.user.update({
      where: { id: user.id },
      data: {
        name: params.name,
        ...(params.email ? { email: params.email } : {}),
        ...(params.avatar !== undefined ? { avatar: params.avatar } : {}),
      },
    });
  } else if (params.email) {
    user = await db.user.create({
      data: {
        name: params.name,
        email: params.email,
        passwordHash: await bcrypt.hash(randomPassword(), 12),
        role: 'USER',
      },
    });
  }

  if (!user) return null;

  await db.employee.update({
    where: { id: params.employeeId },
    data: {
      userId: user.id,
      ...(params.avatar !== undefined ? { avatar: params.avatar } : {}),
      ...(params.status ? { status: params.status } : {}),
    },
  });

  return user;
}

export async function archiveEmployeeForUser(db: PrismaLike, userId: string) {
  const employee = await db.employee.findFirst({ where: { userId } });
  if (!employee) return null;

  return db.employee.update({
    where: { id: employee.id },
    data: {
      userId: null,
      status: 'archived',
    },
  });
}
