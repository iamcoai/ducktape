import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { parseBody, CrmStageCreateSchema } from '@/lib/validate';

/**
 * GET /api/crm/stages — List all pipeline stages
 */
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const stages = await prisma.crmStage.findMany({
      orderBy: { sequence: 'asc' },
      include: {
        _count: { select: { leads: true } },
      },
    });

    // If no stages exist, seed default stages (from Odoo crm_stage_data.xml)
    if (stages.length === 0) {
      const defaultStages = [
        { name: 'Nieuw', sequence: 1, color: '#6366F1', isWon: false },
        { name: 'Gekwalificeerd', sequence: 2, color: '#F59E0B', isWon: false },
        { name: 'Offerte', sequence: 3, color: '#3B82F6', isWon: false },
        { name: 'Onderhandeling', sequence: 4, color: '#8B5CF6', isWon: false },
        { name: 'Gewonnen', sequence: 70, color: '#10B981', isWon: true },
      ];

      for (const stage of defaultStages) {
        await prisma.crmStage.create({ data: stage });
      }

      const seeded = await prisma.crmStage.findMany({
        orderBy: { sequence: 'asc' },
        include: { _count: { select: { leads: true } } },
      });
      return NextResponse.json(seeded);
    }

    return NextResponse.json(stages);
  } catch (error) {
    console.error('[CRM_STAGES_GET]', error);
    return NextResponse.json({ error: 'Fout bij ophalen fases' }, { status: 500 });
  }
}

/**
 * POST /api/crm/stages — Create a new pipeline stage
 */
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const parsed = parseBody(CrmStageCreateSchema, await req.json());
    if (!parsed.success) return parsed.response;

    const data = parsed.data;

    // Auto-determine sequence if not provided
    let sequence = data.sequence;
    if (sequence === undefined) {
      const maxStage = await prisma.crmStage.findFirst({
        orderBy: { sequence: 'desc' },
        select: { sequence: true },
      });
      sequence = (maxStage?.sequence ?? 0) + 1;
    }

    const stage = await prisma.crmStage.create({
      data: {
        name: data.name,
        sequence,
        isWon: data.isWon ?? false,
        color: data.color ?? '#6366F1',
        fold: data.fold ?? false,
        rottingThresholdDays: data.rottingThresholdDays ?? 0,
        requirements: data.requirements ?? null,
      },
    });

    return NextResponse.json(stage, { status: 201 });
  } catch (error) {
    console.error('[CRM_STAGES_POST]', error);
    return NextResponse.json({ error: 'Fout bij aanmaken fase' }, { status: 500 });
  }
}
