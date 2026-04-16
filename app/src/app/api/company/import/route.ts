import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { resolveNativePaperclipCompany } from '@/lib/paperclip-native';

type ImportPayload = {
  brandConfig?: Record<string, unknown> | null;
  agents?: Array<Record<string, unknown>>;
  departments?: Array<Record<string, unknown>>;
  projects?: Array<Record<string, unknown>>;
  goals?: Array<Record<string, unknown>>;
  routines?: Array<Record<string, unknown>>;
  skills?: Array<Record<string, unknown>>;
};

function buildPrefix(seed: string) {
  return seed
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 3) || 'PRJ';
}

async function uniqueProjectPrefix(seed: string) {
  const base = buildPrefix(seed);
  let prefix = base;
  let counter = 1;
  while (await prisma.project.findFirst({ where: { prefix } })) {
    counter += 1;
    prefix = `${base}${counter}`;
  }
  return prefix;
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const payload = (await req.json()) as unknown;
  const data: ImportPayload =
    payload && typeof payload === 'object' && 'data' in payload
      ? ((payload as { data?: ImportPayload }).data ?? {})
      : (payload as ImportPayload);

  const company = await resolveNativePaperclipCompany();
  const userId = session.user.id;

  const agentIdMap = new Map<string, string>();
  const goalIdMap = new Map<string, string>();
  const departmentIdMap = new Map<string, string>();

  if (data.brandConfig && typeof data.brandConfig === 'object') {
    const existing = await prisma.brandConfig.findFirst();
    if (existing) {
      await prisma.brandConfig.update({
        where: { id: existing.id },
        data: {
          companyName: String(data.brandConfig.companyName ?? existing.companyName),
          logo: data.brandConfig.logo ? String(data.brandConfig.logo) : existing.logo,
          primaryColor: data.brandConfig.primaryColor ? String(data.brandConfig.primaryColor) : existing.primaryColor,
          secondaryColor: data.brandConfig.secondaryColor ? String(data.brandConfig.secondaryColor) : existing.secondaryColor,
          toneOfVoice: data.brandConfig.toneOfVoice ? String(data.brandConfig.toneOfVoice) : existing.toneOfVoice,
          branch: data.brandConfig.branch ? String(data.brandConfig.branch) : existing.branch,
          region: data.brandConfig.region ? String(data.brandConfig.region) : existing.region,
          coreValues: data.brandConfig.coreValues ? String(data.brandConfig.coreValues) : existing.coreValues,
          services: data.brandConfig.services ? String(data.brandConfig.services) : existing.services,
          targetAudience: data.brandConfig.targetAudience ? String(data.brandConfig.targetAudience) : existing.targetAudience,
          employeeCount: typeof data.brandConfig.employeeCount === 'number' ? data.brandConfig.employeeCount : existing.employeeCount,
          businessProfile: data.brandConfig.businessProfile ? String(data.brandConfig.businessProfile) : existing.businessProfile,
        },
      });
    } else {
      await prisma.brandConfig.create({
        data: {
          companyName: String(data.brandConfig.companyName ?? 'COCREATORS'),
          logo: data.brandConfig.logo ? String(data.brandConfig.logo) : null,
          primaryColor: data.brandConfig.primaryColor ? String(data.brandConfig.primaryColor) : '#0066FF',
          secondaryColor: data.brandConfig.secondaryColor ? String(data.brandConfig.secondaryColor) : '#1A1A2E',
          toneOfVoice: data.brandConfig.toneOfVoice ? String(data.brandConfig.toneOfVoice) : null,
          branch: data.brandConfig.branch ? String(data.brandConfig.branch) : null,
          region: data.brandConfig.region ? String(data.brandConfig.region) : null,
          coreValues: data.brandConfig.coreValues ? String(data.brandConfig.coreValues) : null,
          services: data.brandConfig.services ? String(data.brandConfig.services) : null,
          targetAudience: data.brandConfig.targetAudience ? String(data.brandConfig.targetAudience) : null,
          employeeCount: typeof data.brandConfig.employeeCount === 'number' ? data.brandConfig.employeeCount : null,
          businessProfile: data.brandConfig.businessProfile ? String(data.brandConfig.businessProfile) : null,
        },
      });
    }
  }

  if (Array.isArray(data.departments)) {
    for (const dept of data.departments) {
      if (!dept || typeof dept !== 'object') continue;
      const name = typeof dept.name === 'string' ? dept.name : null;
      const slug = typeof dept.slug === 'string' ? dept.slug : null;
      if (!name || !slug) continue;
      const existing = await prisma.department.findFirst({ where: { slug } });
      if (existing) {
        departmentIdMap.set(String(dept.id ?? slug), existing.id);
        continue;
      }
      const created = await prisma.department.create({
        data: {
          name,
          slug,
          description: typeof dept.description === 'string' ? dept.description : null,
          icon: typeof dept.icon === 'string' ? dept.icon : 'Building2',
          color: typeof dept.color === 'string' ? dept.color : '#6366F1',
          order: typeof dept.order === 'number' ? dept.order : 0,
        },
      });
      departmentIdMap.set(String(dept.id ?? slug), created.id);
    }
  }

  if (Array.isArray(data.agents)) {
    for (const agent of data.agents) {
      if (!agent || typeof agent !== 'object') continue;
      const name = typeof agent.name === 'string' ? agent.name : null;
      if (!name) continue;
      const existing = await prisma.agent.findFirst({ where: { name, userId } });
      if (existing) {
        agentIdMap.set(String(agent.id ?? name), existing.id);
        continue;
      }
      const created = await prisma.agent.create({
        data: {
          name,
          description: typeof agent.description === 'string' ? agent.description : null,
          systemPrompt: typeof agent.systemPrompt === 'string' ? agent.systemPrompt : `You are ${name}.`,
          model: typeof agent.model === 'string' ? agent.model : 'openai/gpt-4o',
          tools: typeof agent.tools === 'string' ? agent.tools : null,
          role: typeof agent.role === 'string' ? agent.role : 'general',
          title: typeof agent.title === 'string' ? agent.title : null,
          icon: typeof agent.icon === 'string' ? agent.icon : null,
          capabilities: typeof agent.capabilities === 'string' ? agent.capabilities : null,
          adapterType: typeof agent.adapterType === 'string' ? agent.adapterType : 'process',
          adapterConfig: typeof agent.adapterConfig === 'string' ? agent.adapterConfig : null,
          companyId: company.id,
          userId,
        },
      });
      agentIdMap.set(String(agent.id ?? name), created.id);
    }

    // Update reportsTo relationships
    for (const agent of data.agents) {
      if (!agent || typeof agent !== 'object') continue;
      const originalId = String(agent.id ?? '');
      const newId = agentIdMap.get(originalId);
      const reportsTo = typeof agent.reportsTo === 'string' ? agent.reportsTo : null;
      if (!newId || !reportsTo) continue;
      const newReportsTo = agentIdMap.get(reportsTo);
      if (!newReportsTo) continue;
      await prisma.agent.update({
        where: { id: newId },
        data: { reportsTo: newReportsTo },
      });
    }
  }

  if (Array.isArray(data.goals)) {
    for (const goal of data.goals) {
      if (!goal || typeof goal !== 'object') continue;
      const title = typeof goal.title === 'string' ? goal.title : null;
      if (!title) continue;
      const created = await prisma.goal.create({
        data: {
          companyId: company.id,
          title,
          description: typeof goal.description === 'string' ? goal.description : null,
          level: typeof goal.level === 'string' ? goal.level : 'TASK',
          status: typeof goal.status === 'string' ? goal.status : 'planned',
          ownerAgentId: typeof goal.ownerAgentId === 'string' ? agentIdMap.get(goal.ownerAgentId) ?? null : null,
        },
      });
      goalIdMap.set(String(goal.id ?? title), created.id);
    }

    for (const goal of data.goals) {
      if (!goal || typeof goal !== 'object') continue;
      const originalId = String(goal.id ?? '');
      const newId = goalIdMap.get(originalId);
      const parentId = typeof goal.parentId === 'string' ? goal.parentId : null;
      if (!newId || !parentId) continue;
      const newParent = goalIdMap.get(parentId);
      if (!newParent) continue;
      await prisma.goal.update({
        where: { id: newId },
        data: { parentId: newParent },
      });
    }
  }

  if (Array.isArray(data.routines)) {
    for (const routine of data.routines) {
      if (!routine || typeof routine !== 'object') continue;
      const title = typeof routine.title === 'string' ? routine.title : null;
      if (!title) continue;
      const assigneeAgentId = typeof routine.assigneeAgentId === 'string'
        ? agentIdMap.get(routine.assigneeAgentId) ?? null
        : null;
      if (!assigneeAgentId) continue;
      const created = await prisma.routine.create({
        data: {
          companyId: company.id,
          title,
          description: typeof routine.description === 'string' ? routine.description : null,
          assigneeAgentId,
          goalId: typeof routine.goalId === 'string' ? goalIdMap.get(routine.goalId) ?? null : null,
          priority: typeof routine.priority === 'string' ? routine.priority : 'medium',
          cronExpression: typeof routine.cronExpression === 'string' ? routine.cronExpression : null,
          concurrencyPolicy: typeof routine.concurrencyPolicy === 'string' ? routine.concurrencyPolicy : 'coalesce_if_active',
          catchUpPolicy: typeof routine.catchUpPolicy === 'string' ? routine.catchUpPolicy : 'skip_missed',
          status: typeof routine.status === 'string' ? routine.status : 'active',
        },
      });

      if (Array.isArray(routine.triggers)) {
        for (const trigger of routine.triggers) {
          if (!trigger || typeof trigger !== 'object') continue;
          await prisma.routineTrigger.create({
            data: {
              companyId: company.id,
              routineId: created.id,
              kind: typeof trigger.kind === 'string' ? trigger.kind : 'cron',
              label: typeof trigger.label === 'string' ? trigger.label : null,
              enabled: typeof trigger.enabled === 'boolean' ? trigger.enabled : true,
              cronExpression: typeof trigger.cronExpression === 'string' ? trigger.cronExpression : null,
              timezone: typeof trigger.timezone === 'string' ? trigger.timezone : 'UTC',
            },
          });
        }
      }
    }
  }

  if (Array.isArray(data.projects)) {
    for (const project of data.projects) {
      if (!project || typeof project !== 'object') continue;
      const name = typeof project.name === 'string' ? project.name : null;
      if (!name) continue;
      const deptIdRaw = typeof project.departmentId === 'string' ? project.departmentId : null;
      const deptId = deptIdRaw ? departmentIdMap.get(deptIdRaw) : null;
      if (!deptId) continue;
      const prefix = await uniqueProjectPrefix(typeof project.prefix === 'string' ? project.prefix : name);
      await prisma.project.create({
        data: {
          name,
          description: typeof project.description === 'string' ? project.description : null,
          prefix,
          status: typeof project.status === 'string' ? project.status : 'ACTIVE',
          privacyVisibility: typeof project.privacyVisibility === 'string' ? project.privacyVisibility : 'portal',
          color: typeof project.color === 'string' ? project.color : '#3B82F6',
          icon: typeof project.icon === 'string' ? project.icon : 'Folder',
          tags: typeof project.tags === 'string' ? project.tags : '',
          departmentId: deptId,
          ownerId: userId,
          managerId: userId,
          labelTasks: typeof project.labelTasks === 'string' ? project.labelTasks : 'Tasks',
          allowTaskDependencies: Boolean(project.allowTaskDependencies),
          allowMilestones: Boolean(project.allowMilestones),
          allowTimesheets: Boolean(project.allowTimesheets),
          allowRecurringTasks: Boolean(project.allowRecurringTasks),
          allocatedHours: typeof project.allocatedHours === 'number' ? project.allocatedHours : 0,
        },
      });
    }
  }

  if (Array.isArray(data.skills)) {
    for (const skill of data.skills) {
      if (!skill || typeof skill !== 'object') continue;
      const key = typeof skill.key === 'string' ? skill.key : null;
      const name = typeof skill.name === 'string' ? skill.name : null;
      const slug = typeof skill.slug === 'string' ? skill.slug : null;
      if (!key || !name || !slug) continue;
      await prisma.companySkill.upsert({
        where: { companyId_key: { companyId: company.id, key } },
        update: {
          name,
          slug,
          description: typeof skill.description === 'string' ? skill.description : null,
          markdown: typeof skill.markdown === 'string' ? skill.markdown : '',
          companyId: company.id,
        },
        create: {
          companyId: company.id,
          key,
          slug,
          name,
          description: typeof skill.description === 'string' ? skill.description : null,
          markdown: typeof skill.markdown === 'string' ? skill.markdown : '',
          sourceType: 'import',
          trustLevel: 'markdown_only',
          compatibility: 'compatible',
        },
      });
    }
  }

  return NextResponse.json({ ok: true });
}
