import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const [users, activeLoads, teams] = await Promise.all([
      prisma.user.findMany({
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
        },
        orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
      }),
      prisma.crmLead.groupBy({
        by: ['userId'],
        where: { active: true, wonStatus: 'pending' },
        _count: { _all: true },
      }),
      prisma.crmTeam.findMany({
        where: { active: true },
        include: {
          members: {
            include: {
              user: {
                select: { id: true, name: true, email: true, role: true },
              },
            },
            orderBy: { createdAt: 'asc' },
          },
        },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    const loadMap = new Map(activeLoads.map((item) => [item.userId, item._count._all]));

    return NextResponse.json({
      assignees: users.map((user) => ({
        ...user,
        activeLeadCount: loadMap.get(user.id) ?? 0,
      })),
      teams: teams.map((team) => ({
        id: team.id,
        name: team.name,
        assignmentEnabled: team.assignmentEnabled,
        assignmentOptout: team.assignmentOptout,
        assignmentDomain: team.assignmentDomain,
        useLeads: team.useLeads,
        useOpportunities: team.useOpportunities,
        leader: team.userId
          ? users.find((user) => user.id === team.userId) ?? null
          : null,
        members: team.members.map((member) => ({
          id: member.id,
          userId: member.userId,
          name: member.user.name,
          email: member.user.email,
          role: member.user.role,
          assignmentOptout: member.assignmentOptout,
          assignmentMax: member.assignmentMax,
          assignmentDomain: member.assignmentDomain,
          assignmentDomainPreferred: member.assignmentDomainPreferred,
          leadDayCount: member.leadDayCount,
          leadMonthCount: member.leadMonthCount,
        })),
      })),
    });
  } catch (error) {
    console.error('[CRM_META_GET]', error);
    return NextResponse.json({ error: 'Fout bij ophalen CRM metadata' }, { status: 500 });
  }
}
