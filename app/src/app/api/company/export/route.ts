import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { resolveNativePaperclipCompany } from '@/lib/paperclip-native';

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const company = await resolveNativePaperclipCompany();

  const [
    brandConfig,
    agents,
    departments,
    projects,
    goals,
    routines,
    skills,
  ] = await Promise.all([
    prisma.brandConfig.findFirst(),
    prisma.agent.findMany({
      where: { companyId: company.id },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.department.findMany({ orderBy: { order: 'asc' } }),
    prisma.project.findMany({ where: { } }),
    prisma.goal.findMany({ where: { companyId: company.id } }),
    prisma.routine.findMany({
      where: { companyId: company.id },
      include: { triggers: true },
    }),
    prisma.companySkill.findMany({ where: { companyId: company.id } }),
  ]);

  return NextResponse.json({
    exportedAt: new Date().toISOString(),
    company: {
      id: company.id,
      name: company.name,
    },
    brandConfig,
    agents,
    departments,
    projects,
    goals,
    routines,
    skills,
  });
}
