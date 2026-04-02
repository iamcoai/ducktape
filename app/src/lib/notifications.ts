import { prisma } from '@/lib/prisma';

/**
 * Create a notification for a user.
 */
export async function createNotification(params: {
  type: string;
  userId: string;
  title: string;
  body?: string;
  link?: string;
  actorId?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await prisma.notification.create({
    data: {
      type: params.type,
      userId: params.userId,
      title: params.title,
      body: params.body || null,
      link: params.link || null,
      actorId: params.actorId || null,
      metadata: params.metadata ? JSON.stringify(params.metadata) : null,
    },
  });
}

/**
 * Get unread notification count for a user.
 */
export async function getUnreadCount(userId: string): Promise<number> {
  return prisma.notification.count({
    where: { userId, read: false },
  });
}
