import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { parseBody, CrmLeadCreateSchema } from '@/lib/validate';
import {
  deriveCrmWonStatus,
  maybeResolveCrmContact,
  normalizeCrmEmail,
} from '@/lib/crm';

/**
 * GET /api/crm — List CRM leads with filters
 * Query params: stageId, userId, priority, wonStatus, type, search, limit, offset
 */
export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const url = req.nextUrl;
    const stageId = url.searchParams.get('stageId');
    const userId = url.searchParams.get('userId');
    const priority = url.searchParams.get('priority');
    const wonStatus = url.searchParams.get('wonStatus');
    const type = url.searchParams.get('type');
    const search = url.searchParams.get('search');
    const limit = Math.min(parseInt(url.searchParams.get('limit') || '200'), 500);
    const offset = parseInt(url.searchParams.get('offset') || '0');

    const where: Record<string, unknown> = { active: true };
    if (stageId) where.stageId = stageId;
    if (userId) where.userId = userId;
    if (priority) where.priority = priority;
    if (wonStatus) where.wonStatus = wonStatus;
    if (type) where.type = type;
    if (search) {
      where.OR = [
        { name: { contains: search } },
        { contactName: { contains: search } },
        { partnerName: { contains: search } },
        { email: { contains: search } },
      ];
    }

    const [leads, total, users] = await Promise.all([
      prisma.crmLead.findMany({
        where,
        include: {
          stage: true,
          lostReason: true,
          _count: { select: { activities: true } },
        },
        orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
        take: limit,
        skip: offset,
      }),
      prisma.crmLead.count({ where }),
      prisma.user.findMany({
        select: { id: true, name: true, email: true, role: true },
      }),
    ]);

    const userMap = new Map(users.map((user) => [user.id, user]));

    return NextResponse.json({
      leads: leads.map((lead) => ({
        ...lead,
        owner: userMap.get(lead.userId) ?? null,
      })),
      total,
    });
  } catch (error) {
    console.error('[CRM_GET]', error);
    return NextResponse.json({ error: 'Fout bij ophalen leads' }, { status: 500 });
  }
}

/**
 * POST /api/crm — Create a new CRM lead
 */
export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const parsed = parseBody(CrmLeadCreateSchema, await req.json());
    if (!parsed.success) return parsed.response;

    const data = parsed.data;

    // Verify stage exists
    const stage = await prisma.crmStage.findUnique({ where: { id: data.stageId } });
    if (!stage) {
      return NextResponse.json({ error: 'Fase niet gevonden' }, { status: 404 });
    }

    const probability = stage.isWon ? 100 : (data.probability ?? 10);
    const automatedProbability = probability;
    const active = true;
    const wonStatus = deriveCrmWonStatus({
      active,
      probability,
      isWonStage: stage.isWon,
    });
    const now = new Date();

    // Many2one takes precedence: if the user explicitly picked a partner via
    // the selector, use that. Otherwise auto-resolve from the text fields.
    let contactId: string | null = data.contactId ?? null;
    if (contactId) {
      const partner = await prisma.contact.findUnique({ where: { id: contactId } });
      if (!partner) {
        return NextResponse.json({ error: 'Contact niet gevonden' }, { status: 404 });
      }
      // Backfill denormalized names from the picked contact where the caller
      // didn't specify them
      if (!data.contactName && !partner.isCompany) {
        data.contactName = partner.name;
      }
      if (!data.partnerName && partner.isCompany) {
        data.partnerName = partner.name;
      }
      if (!data.email && partner.email) data.email = partner.email;
      if (!data.phone && partner.phone) data.phone = partner.phone;
    } else {
      contactId = await maybeResolveCrmContact({
        userId: session.user.id,
        contactName: data.contactName,
        partnerName: data.partnerName,
        email: data.email,
        phone: data.phone,
      });
    }

    const lead = await prisma.crmLead.create({
      data: {
        name: data.name,
        type: data.type ?? 'lead',
        stageId: data.stageId,
        priority: data.priority ?? '0',
        tags: data.tags ?? '',
        expectedRevenue: data.expectedRevenue ?? 0,
        probability,
        automatedProbability,
        recurringRevenue: data.recurringRevenue ?? 0,
        recurringPlanMonths: data.recurringPlanMonths ?? 0,
        contactId: contactId ?? null,
        contactName: data.contactName ?? null,
        partnerName: data.partnerName ?? null,
        email: data.email ?? null,
        emailNormalized: normalizeCrmEmail(data.email),
        phone: data.phone ?? null,
        mobile: data.mobile ?? null,
        website: data.website ?? null,
        function: data.function ?? null,
        street: data.street ?? null,
        street2: data.street2 ?? null,
        city: data.city ?? null,
        zip: data.zip ?? null,
        state: data.state ?? null,
        country: data.country ?? null,
        source: data.source ?? null,
        medium: data.medium ?? null,
        campaign: data.campaign ?? null,
        dateDeadline: data.dateDeadline ? new Date(data.dateDeadline) : null,
        description: data.description ?? null,
        referred: data.referred ?? null,
        active,
        wonStatus,
        userId: session.user.id,
        dateOpen: now,
        dateLastActivity: now,
        dateLastStageUpdate: now,
      },
      include: { stage: true },
    });

    return NextResponse.json(lead, { status: 201 });
  } catch (error) {
    console.error('[CRM_POST]', error);
    return NextResponse.json({ error: 'Fout bij aanmaken lead' }, { status: 500 });
  }
}
