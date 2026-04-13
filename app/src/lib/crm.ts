import { prisma } from '@/lib/prisma';
import { resolveContact } from '@/lib/contact-sync';

type LeadForMerge = {
  id: string;
  name: string;
  type: string;
  active: boolean;
  stageId: string;
  priority: string;
  tags: string;
  expectedRevenue: number;
  probability: number;
  automatedProbability: number;
  recurringRevenue: number;
  recurringPlanMonths: number;
  contactId: string | null;
  contactName: string | null;
  partnerName: string | null;
  email: string | null;
  emailNormalized: string | null;
  phone: string | null;
  mobile: string | null;
  website: string | null;
  function: string | null;
  street: string | null;
  street2: string | null;
  city: string | null;
  zip: string | null;
  state: string | null;
  country: string | null;
  userId: string;
  teamId: string | null;
  source: string | null;
  medium: string | null;
  campaign: string | null;
  dateOpen: Date | null;
  dateClosed: Date | null;
  dateConversion: Date | null;
  dateDeadline: Date | null;
  dateLastActivity: Date | null;
  dateLastStageUpdate: Date | null;
  wonStatus: string;
  lostReasonId: string | null;
  description: string | null;
  referred: string | null;
  createdAt: Date;
  updatedAt: Date;
  stage: {
    sequence: number;
    isWon: boolean;
  };
};

function firstNonEmpty<T>(...values: Array<T | null | undefined>): T | null {
  for (const value of values) {
    if (value !== null && value !== undefined && value !== '') return value;
  }
  return null;
}

function unionCommaSeparated(values: Array<string | null | undefined>): string {
  const parts = new Set<string>();
  for (const value of values) {
    if (!value) continue;
    for (const item of value.split(',')) {
      const trimmed = item.trim();
      if (trimmed) parts.add(trimmed);
    }
  }
  return Array.from(parts).join(', ');
}

function appendMergeNotes(leads: LeadForMerge[]): string | null {
  const notes = leads
    .map((lead) => lead.description?.trim())
    .filter((note): note is string => Boolean(note));
  if (notes.length === 0) return null;
  return Array.from(new Set(notes)).join('\n\n---\n\n');
}

function countNonEmpty(values: Array<string | null | undefined>) {
  return values.filter((value) => Boolean(value && value.trim())).length;
}

type SimpleDomainClause = [string, string, unknown];

function parseSimpleDomain(domain?: string | null): SimpleDomainClause[] {
  if (!domain) return [];
  try {
    const normalized = domain
      .replace(/\(/g, '[')
      .replace(/\)/g, ']')
      .replace(/'/g, '"')
      .trim();
    const parsed = JSON.parse(normalized);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SimpleDomainClause =>
        Array.isArray(item) && item.length === 3 && typeof item[0] === 'string' && typeof item[1] === 'string'
    );
  } catch {
    return [];
  }
}

function matchesSimpleDomain(
  lead: {
    probability: number;
    priority: string;
    phone: string | null;
    country: string | null;
    tags: string;
    userId: string;
  },
  domain?: string | null
) {
  const clauses = parseSimpleDomain(domain);
  if (clauses.length === 0) return true;

  const tagSet = new Set(
    lead.tags
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean)
  );

  return clauses.every(([field, operator, value]) => {
    const currentValue =
      field === 'probability' ? lead.probability :
      field === 'priority' ? lead.priority :
      field === 'phone' ? lead.phone :
      field === 'country_id' || field === 'country' ? lead.country :
      field === 'user_id' ? lead.userId :
      field === 'tag_ids' ? Array.from(tagSet) :
      undefined;

    if (field === 'tag_ids' && operator === 'in' && Array.isArray(value)) {
      return value.some((tag) => tagSet.has(String(tag)));
    }
    if (operator === '>=' && typeof currentValue === 'number') {
      return currentValue >= Number(value);
    }
    if (operator === '=' || operator === '==') {
      return currentValue === value;
    }
    if (operator === '!=' ) {
      return currentValue !== value;
    }
    if (operator === 'in' && Array.isArray(value)) {
      return value.includes(currentValue);
    }
    return true;
  });
}

export function normalizeCrmEmail(email?: string | null): string | null {
  if (!email) return null;
  const trimmed = email.trim().toLowerCase();
  if (!trimmed) return null;

  const angleMatch = trimmed.match(/<([^>]+)>/);
  const normalized = angleMatch?.[1]?.trim() || trimmed;
  return normalized || null;
}

export function deriveCrmWonStatus(input: {
  active: boolean;
  probability: number;
  isWonStage: boolean;
}): 'won' | 'lost' | 'pending' {
  if (input.probability === 100 && input.isWonStage) return 'won';
  if (!input.active && input.probability === 0) return 'lost';
  return 'pending';
}

export function isAutomatedProbability(probability: number, automatedProbability: number) {
  return Math.abs(probability - automatedProbability) < 0.01;
}

export async function maybeResolveCrmContact(input: {
  userId: string;
  contactName?: string | null;
  partnerName?: string | null;
  email?: string | null;
  phone?: string | null;
}): Promise<string | null> {
  const name = input.contactName ?? input.partnerName;
  if (!name) return null;
  try {
    return await resolveContact({
      name,
      email: input.email,
      phone: input.phone,
      userId: input.userId,
      isCustomer: true,
    });
  } catch (error) {
    console.warn('[crm] resolveContact failed:', error);
    return null;
  }
}

export async function findDuplicateLeads(params: {
  leadId?: string;
  contactId?: string | null;
  email?: string | null;
  partnerName?: string | null;
  includeLost?: boolean;
}) {
  const filters: Array<Record<string, unknown>> = [];
  if (params.contactId) filters.push({ contactId: params.contactId });
  const normalizedEmail = normalizeCrmEmail(params.email);
  if (normalizedEmail) filters.push({ emailNormalized: normalizedEmail });
  if (params.partnerName) filters.push({ partnerName: params.partnerName });
  if (filters.length === 0) return [];

  return prisma.crmLead.findMany({
    where: {
      OR: filters,
      ...(params.leadId ? { NOT: { id: params.leadId } } : {}),
      ...(params.includeLost
        ? {
            NOT: { wonStatus: 'won' },
          }
        : {
            active: true,
            wonStatus: 'pending',
          }),
    },
    include: {
      stage: true,
    },
    orderBy: [{ probability: 'desc' }, { createdAt: 'asc' }],
    take: 20,
  });
}

export async function enrichCrmLeadProbability(params: {
  leadId: string;
  stageId?: string;
  userId?: string;
}) {
  const lead = await prisma.crmLead.findUnique({
    where: { id: params.leadId },
    include: {
      stage: true,
      activities: {
        where: { done: false },
        orderBy: { dueDate: 'asc' },
        take: 1,
      },
    },
  });

  if (!lead) {
    throw new Error('Lead niet gevonden');
  }

  const stageId = params.stageId ?? lead.stageId;
  const stage = await (
    stageId === lead.stageId
      ? Promise.resolve(lead.stage)
      : prisma.crmStage.findUnique({ where: { id: stageId } })
  );

  if (!stage) {
    throw new Error('CRM fase niet gevonden');
  }

  let probability = lead.probability;
  let automatedProbability = lead.automatedProbability;
  let active = lead.active;

  if (stage.isWon) {
    probability = 100;
    automatedProbability = 100;
    active = true;
  } else if (!active && probability === 0) {
    automatedProbability = 0;
  } else if (isAutomatedProbability(lead.probability, lead.automatedProbability)) {
    automatedProbability = lead.automatedProbability || lead.probability || 0;
    probability = automatedProbability;
  }

  const wonStatus = deriveCrmWonStatus({
    active,
    probability,
    isWonStage: stage.isWon,
  });

  return prisma.crmLead.update({
    where: { id: lead.id },
    data: {
      probability,
      automatedProbability,
      stageId: stage.id,
      userId: params.userId ?? lead.userId,
      dateLastActivity: new Date(),
      dateOpen: lead.dateOpen ?? new Date(),
      dateLastStageUpdate: stage.id !== lead.stageId ? new Date() : lead.dateLastStageUpdate,
      emailNormalized: normalizeCrmEmail(lead.email),
      active,
      wonStatus,
      dateClosed:
        wonStatus === 'pending' ? null : lead.dateClosed ?? new Date(),
    },
    include: {
      stage: true,
      lostReason: true,
      activities: { orderBy: { dueDate: 'asc' } },
      _count: { select: { activities: true } },
    },
  });
}

export async function pickBestCrmAssignee() {
  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      _count: { select: { saleOrders: true } },
    },
    orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
  });

  if (users.length === 0) {
    throw new Error('Geen gebruikers beschikbaar voor toewijzing');
  }

  const activeLoads = await prisma.crmLead.groupBy({
    by: ['userId'],
    where: { active: true, wonStatus: 'pending' },
    _count: { _all: true },
  });

  const loadMap = new Map(activeLoads.map((item) => [item.userId, item._count._all]));

  return [...users].sort((a, b) => {
    const loadDiff = (loadMap.get(a.id) ?? 0) - (loadMap.get(b.id) ?? 0);
    if (loadDiff !== 0) return loadDiff;
    const roleDiff = Number(b.role === 'ADMIN') - Number(a.role === 'ADMIN');
    if (roleDiff !== 0) return roleDiff;
    return (a.name ?? a.email).localeCompare(b.name ?? b.email);
  })[0];
}

export async function assignCrmLeadByTeam(leadId: string) {
  const lead = await prisma.crmLead.findUnique({
    where: { id: leadId },
    include: {
      stage: true,
    },
  });
  if (!lead) {
    throw new Error('Lead niet gevonden');
  }
  if (lead.wonStatus !== 'pending' || !lead.active) {
    throw new Error('Alleen actieve niet-gewonnen leads kunnen automatisch worden toegewezen');
  }

  const teams = await prisma.crmTeam.findMany({
    where: {
      active: true,
      assignmentEnabled: true,
      assignmentOptout: false,
      ...(lead.type === 'lead' ? { useLeads: true } : { useOpportunities: true }),
    },
    include: {
      members: {
        where: { assignmentOptout: false },
        include: {
          user: true,
        },
      },
    },
    orderBy: { createdAt: 'asc' },
  });

  const candidateTeams = teams.filter((team) => matchesSimpleDomain(lead, team.assignmentDomain));
  for (const team of candidateTeams) {
    const eligibleMembers = team.members.filter((member) => {
      const quota = Math.round(member.assignmentMax / 30);
      if (quota <= 0) return false;
      if (!matchesSimpleDomain(lead, member.assignmentDomain)) return false;
      return member.leadDayCount < quota;
    });

    if (eligibleMembers.length === 0) continue;

    eligibleMembers.sort((a, b) => {
      const dayDiff = a.leadDayCount - b.leadDayCount;
      if (dayDiff !== 0) return dayDiff;
      const monthDiff = a.leadMonthCount - b.leadMonthCount;
      if (monthDiff !== 0) return monthDiff;
      return (a.user.name ?? a.user.email).localeCompare(b.user.name ?? b.user.email);
    });

    const selected = eligibleMembers[0];
    const now = new Date();

    const updatedLead = await prisma.$transaction(async (tx) => {
      await tx.crmTeamMember.update({
        where: { crmTeamId_userId: { crmTeamId: team.id, userId: selected.userId } },
        data: {
          leadDayCount: { increment: 1 },
          leadMonthCount: { increment: 1 },
        },
      });

      return tx.crmLead.update({
        where: { id: lead.id },
        data: {
          userId: selected.userId,
          teamId: team.id,
          dateOpen: lead.dateOpen ?? now,
          dateLastActivity: now,
        },
        include: {
          stage: true,
          lostReason: true,
          activities: { orderBy: { dueDate: 'asc' } },
          _count: { select: { activities: true } },
          team: true,
          user: { select: { id: true, name: true, email: true, role: true } },
        },
      });
    });

    return updatedLead;
  }

  return null;
}

function selectMergeMaster(leads: LeadForMerge[]): LeadForMerge {
  return [...leads].sort((a, b) => {
    const typeDiff = Number(b.type === 'opportunity') - Number(a.type === 'opportunity');
    if (typeDiff !== 0) return typeDiff;

    const wonDiff = Number(b.stage.isWon) - Number(a.stage.isWon);
    if (wonDiff !== 0) return wonDiff;

    const stageDiff = b.stage.sequence - a.stage.sequence;
    if (stageDiff !== 0) return stageDiff;

    const probabilityDiff = b.probability - a.probability;
    if (probabilityDiff !== 0) return probabilityDiff;

    return a.createdAt.getTime() - b.createdAt.getTime();
  })[0];
}

function selectAddressSource(leads: LeadForMerge[]) {
  return [...leads].sort((a, b) => {
    const addressDiff =
      countNonEmpty([b.street, b.street2, b.city, b.zip, b.state, b.country]) -
      countNonEmpty([a.street, a.street2, a.city, a.zip, a.state, a.country]);
    if (addressDiff !== 0) return addressDiff;

    const typeDiff = Number(b.type === 'opportunity') - Number(a.type === 'opportunity');
    if (typeDiff !== 0) return typeDiff;

    const wonDiff = Number(b.stage.isWon) - Number(a.stage.isWon);
    if (wonDiff !== 0) return wonDiff;

    const stageDiff = b.stage.sequence - a.stage.sequence;
    if (stageDiff !== 0) return stageDiff;

    const probabilityDiff = b.probability - a.probability;
    if (probabilityDiff !== 0) return probabilityDiff;

    return a.createdAt.getTime() - b.createdAt.getTime();
  })[0];
}

export async function mergeCrmLeads(ids: string[]) {
  const uniqueIds = Array.from(new Set(ids));
  if (uniqueIds.length < 2) {
    throw new Error('Selecteer minimaal 2 leads om te mergen');
  }
  if (uniqueIds.length > 5) {
    throw new Error('Om dataverlies te voorkomen kunnen maximaal 5 leads tegelijk gemerged worden');
  }

  const leads = await prisma.crmLead.findMany({
    where: {
      id: { in: uniqueIds },
      wonStatus: { not: 'won' },
    },
    include: { stage: { select: { sequence: true, isWon: true } } },
  });

  if (leads.length < 2) {
    throw new Error('Onvoldoende leads gevonden om te mergen');
  }

  const master = selectMergeMaster(leads);
  const others = leads.filter((lead) => lead.id !== master.id);
  const addressSource = selectAddressSource(leads);

  const mergedDescription = appendMergeNotes(leads);
  const mergedTags = unionCommaSeparated(leads.map((lead) => lead.tags));

  const anyWon = leads.some((lead) => lead.wonStatus === 'won' || lead.stage.isWon);
  const allLost = leads.every((lead) => lead.wonStatus === 'lost');
  const bestStage = [...leads].sort((a, b) => b.stage.sequence - a.stage.sequence)[0];
  const preserveLostReason = !master.probability;
  const lostReasonId = preserveLostReason
    ? firstNonEmpty(...leads.map((lead) => lead.lostReasonId))
    : null;

  const updateData = {
    type: leads.some((lead) => lead.type === 'opportunity') ? 'opportunity' : master.type,
    stageId: anyWon ? master.stageId : bestStage.stageId,
    priority: String(
      Math.max(...leads.map((lead) => Number.parseInt(lead.priority || '0', 10) || 0))
    ),
    tags: mergedTags,
    expectedRevenue: Math.max(...leads.map((lead) => lead.expectedRevenue || 0)),
    probability: anyWon ? 100 : master.probability,
    automatedProbability: anyWon ? 100 : master.automatedProbability,
    recurringRevenue: Math.max(...leads.map((lead) => lead.recurringRevenue || 0)),
    recurringPlanMonths: Math.max(...leads.map((lead) => lead.recurringPlanMonths || 0)),
    contactId: firstNonEmpty(...leads.map((lead) => lead.contactId)),
    contactName: firstNonEmpty(...leads.map((lead) => lead.contactName)),
    partnerName: firstNonEmpty(...leads.map((lead) => lead.partnerName)),
    email: firstNonEmpty(...leads.map((lead) => lead.email)),
    phone: firstNonEmpty(...leads.map((lead) => lead.phone)),
    mobile: firstNonEmpty(...leads.map((lead) => lead.mobile)),
    website: firstNonEmpty(...leads.map((lead) => lead.website)),
    function: firstNonEmpty(...leads.map((lead) => lead.function)),
    street: addressSource.street,
    street2: addressSource.street2,
    city: addressSource.city,
    zip: addressSource.zip,
    state: addressSource.state,
    country: addressSource.country,
    userId: firstNonEmpty(...leads.map((lead) => lead.userId)) ?? master.userId,
    teamId: firstNonEmpty(...leads.map((lead) => lead.teamId)),
    source: firstNonEmpty(...leads.map((lead) => lead.source)),
    medium: firstNonEmpty(...leads.map((lead) => lead.medium)),
    campaign: firstNonEmpty(...leads.map((lead) => lead.campaign)),
    dateOpen: firstNonEmpty(...leads.map((lead) => lead.dateOpen)),
    dateClosed: firstNonEmpty(...leads.map((lead) => lead.dateClosed)),
    dateConversion: firstNonEmpty(...leads.map((lead) => lead.dateConversion)),
    dateDeadline: firstNonEmpty(...leads.map((lead) => lead.dateDeadline)),
    dateLastActivity: new Date(),
    dateLastStageUpdate: new Date(),
    wonStatus: anyWon ? 'won' : allLost ? 'lost' : 'pending',
    lostReasonId,
    description: mergedDescription,
    emailNormalized: firstNonEmpty(...leads.map((lead) => lead.emailNormalized)),
  };

  return prisma.$transaction(async (tx) => {
    await tx.crmLead.update({
      where: { id: master.id },
      data: updateData,
    });

    await tx.crmActivity.updateMany({
      where: { leadId: { in: others.map((lead) => lead.id) } },
      data: { leadId: master.id },
    });

    await tx.crmLead.updateMany({
      where: { id: { in: others.map((lead) => lead.id) } },
      data: {
        active: false,
        description: 'Samengevoegd in andere lead/opportunity',
      },
    });

    return tx.crmLead.findUniqueOrThrow({
      where: { id: master.id },
      include: {
        stage: true,
        lostReason: true,
        activities: { orderBy: { dueDate: 'asc' } },
      },
    });
  });
}
