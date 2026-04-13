import { prisma } from '@/lib/prisma';

/**
 * Check if a user has a specific permission on a resource.
 * Admins have full access. Otherwise checks AccessGrant table.
 */
export async function hasAccess(
  userId: string,
  userRole: string,
  resourceType: string,
  resourceId: string,
  permission: 'read' | 'write' | 'execute'
): Promise<boolean> {
  if (userRole === 'ADMIN') return true;

  const grant = await prisma.accessGrant.findFirst({
    where: {
      resourceType,
      resourceId,
      permission,
      OR: [
        { principalType: 'user', principalId: userId },
        { principalType: 'role', principalId: userRole },
        { principalType: 'role', principalId: '*' },
      ],
    },
  });

  return !!grant;
}

/**
 * Get all resource IDs of a given type that a user can access.
 * Returns empty array for admins (meaning "no filter needed").
 *
 * For `resourceType='knowledgeFile'` we also union in any KnowledgeShare
 * with `type='user'` targeted at this user — this is the cycle 1 surface
 * from the myDrive integration where files can be shared 1:1 with a colleague.
 */
export async function getAccessibleResourceIds(
  userId: string,
  userRole: string,
  resourceType: string,
  permission: 'read' | 'write' | 'execute'
): Promise<string[]> {
  if (userRole === 'ADMIN') return [];

  const grants = await prisma.accessGrant.findMany({
    where: {
      resourceType,
      permission,
      OR: [
        { principalType: 'user', principalId: userId },
        { principalType: 'role', principalId: userRole },
        { principalType: 'role', principalId: '*' },
      ],
    },
    select: { resourceId: true },
  });
  const ids = new Set<string>(grants.map((g) => g.resourceId));

  if (resourceType === 'knowledgeFile' && permission === 'read') {
    const shares = await prisma.knowledgeShare.findMany({
      where: {
        type: 'user',
        sharedWithUserId: userId,
        OR: [
          { expiresAt: null },
          { expiresAt: { gt: new Date() } },
        ],
      },
      select: { fileId: true },
    });
    for (const s of shares) ids.add(s.fileId);
  }

  return [...ids];
}

/**
 * Set access grants for a resource (replaces all existing grants).
 */
export async function setAccessGrants(
  resourceType: string,
  resourceId: string,
  grants: Array<{
    principalType: string;
    principalId: string;
    permission: string;
  }>
): Promise<void> {
  await prisma.$transaction([
    prisma.accessGrant.deleteMany({
      where: { resourceType, resourceId },
    }),
    ...grants.map(g =>
      prisma.accessGrant.create({
        data: {
          resourceType,
          resourceId,
          principalType: g.principalType,
          principalId: g.principalId,
          permission: g.permission,
        },
      })
    ),
  ]);
}
