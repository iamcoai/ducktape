/**
 * Wiki Maintainer — de agent die de Company Wiki onderhoudt.
 *
 * Het "bilaterale interaction model": elke interactie in het platform,
 * door mens én agent, voedt de wiki layer. Specifiek:
 *
 *   Direct CRUD    → contact / project / employee / agent wiki page
 *   KanbanTask     → project wiki (via column→board→project) + contact wiki (via partnerId)
 *   AgentTask      → agent wiki + project wiki (via projectId)
 *   CrmLead        → contact wiki (via contactId)
 *   CrmActivity    → contact wiki (via lead→contactId)
 *   SaleOrder      → contact + project wiki
 *   Invoice        → contact + project wiki
 *   TimeEntry      → employee + project wiki
 *   Message        → employee wiki (via session.user.employee)
 *
 * Elke run:
 *   1. Leest lastRunAt uit de maintainer metadata
 *   2. Fanout: verzamelt unieke (contact, project, employee, agent) IDs die geraakt zijn
 *   3. Per entity: fetch rich payload met activity deltas in het window
 *   4. Genereert/updatet wiki page via LLM (of templated fallback)
 *   5. Appendt entries aan /Wiki/log.md
 *   6. Updatet maintainer metadata
 */

import { generateText } from 'ai';
import { prisma } from '@/lib/prisma';
import { getModelForUser } from '@/lib/provider-routing';

const MAINTAINER_NAME = 'Wiki Maintainer';
const WIKI_ROOT_PATH = '/Wiki';
const MAX_ENTITIES_PER_RUN = 25;

interface MaintainerMetadata {
  lastRunAt: string | null;
  totalRuns: number;
  totalPagesUpdated: number;
}

interface RunResult {
  ok: boolean;
  runAt: string;
  changesFound: number;
  pagesUpdated: number;
  errors: string[];
  touched: Array<{ type: string; slug: string; path: string }>;
  sources: {
    contactsTouched: number;
    projectsTouched: number;
    employeesTouched: number;
    agentsTouched: number;
  };
}

interface TouchedIds {
  contacts: Set<string>;
  projects: Set<string>;
  employees: Set<string>;
  agents: Set<string>;
}

export async function runMaintainer(options?: {
  sinceOverride?: Date;
  dryRun?: boolean;
}): Promise<RunResult> {
  const runAt = new Date();
  const result: RunResult = {
    ok: true,
    runAt: runAt.toISOString(),
    changesFound: 0,
    pagesUpdated: 0,
    errors: [],
    touched: [],
    sources: {
      contactsTouched: 0,
      projectsTouched: 0,
      employeesTouched: 0,
      agentsTouched: 0,
    },
  };

  // 1. Load maintainer agent
  const maintainerRow = await prisma.agent.findFirst({
    where: { name: MAINTAINER_NAME },
  });
  if (!maintainerRow) {
    throw new Error(`Wiki Maintainer agent niet gevonden — run seed-wiki.ts eerst.`);
  }
  const maintainer = maintainerRow;

  // 2. Parse metadata + determine "since" cursor
  const metadata = parseMetadata(maintainer.metadata);
  const since =
    options?.sinceOverride ??
    (metadata.lastRunAt ? new Date(metadata.lastRunAt) : new Date(0));

  // 3. Load wiki subfolder ids
  const subfolders = await loadSubfolders();
  if (!subfolders.root) {
    throw new Error('/Wiki root folder niet gevonden — run seed-wiki.ts eerst.');
  }

  // 4. Fanout: collect touched entity IDs across all activity sources
  const touched = await collectTouchedEntityIds(since);
  result.sources.contactsTouched = touched.contacts.size;
  result.sources.projectsTouched = touched.projects.size;
  result.sources.employeesTouched = touched.employees.size;
  result.sources.agentsTouched = touched.agents.size;
  result.changesFound =
    touched.contacts.size +
    touched.projects.size +
    touched.employees.size +
    touched.agents.size;

  if (result.changesFound === 0) {
    if (!options?.dryRun) {
      await updateMaintainerMetadata(maintainer.id, metadata, runAt, 0);
    }
    return result;
  }

  // 5. Get AI model (used by all entity updates)
  const { model: aiModel } = await getModelForUser(maintainer.userId, maintainer.model);

  // 6. Process each touched entity with a rich payload that includes activity deltas
  async function updateEntityPage(
    entityType: 'contact' | 'project' | 'employee' | 'agent',
    entityId: string,
    parentFolderId: string,
    loader: (id: string, since: Date) => Promise<{ name: string; payload: unknown } | null>
  ) {
    try {
      const rich = await loader(entityId, since);
      if (!rich) return;
      const { name, payload } = rich;

      const slug = slugify(name);
      const fileName = `${slug}.md`;
      const folderName = subfolders.nameBySlug[entityType];
      const path = `${WIKI_ROOT_PATH}/${folderName}/${fileName}`;

      const existing = await prisma.knowledgeFile.findFirst({
        where: { path, type: 'FILE' },
      });

      const newContent = await generateEntityPage({
        aiModel,
        systemPrompt: maintainer.systemPrompt,
        entityType,
        entityName: name,
        payload,
        existingContent: existing?.content ?? null,
      });

      if (options?.dryRun) {
        result.touched.push({ type: entityType, slug, path });
        return;
      }

      const abstract = extractAbstract(newContent, name);
      const wordCount = newContent.split(/\s+/).filter(Boolean).length;

      if (existing) {
        await prisma.knowledgeFile.update({
          where: { id: existing.id },
          data: {
            content: newContent,
            abstract,
            wordCount,
            updatedAt: runAt,
          },
        });
      } else {
        await prisma.knowledgeFile.create({
          data: {
            name: fileName,
            path,
            type: 'FILE',
            parentId: parentFolderId,
            content: newContent,
            category: 'wiki',
            language: 'nl',
            keywords: `wiki,${entityType},${slug}`,
            tags: `wiki,${entityType}`,
            abstract,
            wordCount,
            mimeType: 'text/markdown',
          },
        });
      }

      result.pagesUpdated++;
      result.touched.push({ type: entityType, slug, path });
      await appendLog(subfolders.logId, runAt, entityType, `${capitalize(entityType)} ${name} bijgewerkt`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      result.errors.push(`${entityType}:${entityId} — ${msg}`);
    }
  }

  // Cap per run om runaway kosten te voorkomen bij eerste run of catch-up
  const contactsList = Array.from(touched.contacts).slice(0, MAX_ENTITIES_PER_RUN);
  const projectsList = Array.from(touched.projects).slice(0, MAX_ENTITIES_PER_RUN);
  const employeesList = Array.from(touched.employees).slice(0, MAX_ENTITIES_PER_RUN);
  const agentsList = Array.from(touched.agents).slice(0, MAX_ENTITIES_PER_RUN);

  for (const id of contactsList) {
    await updateEntityPage('contact', id, subfolders.contacts, loadContactRichPayload);
  }
  for (const id of projectsList) {
    await updateEntityPage('project', id, subfolders.projects, loadProjectRichPayload);
  }
  for (const id of employeesList) {
    await updateEntityPage('employee', id, subfolders.employees, loadEmployeeRichPayload);
  }
  for (const id of agentsList) {
    await updateEntityPage('agent', id, subfolders.agents, loadAgentRichPayload);
  }

  // 7. Update maintainer metadata
  if (!options?.dryRun) {
    await updateMaintainerMetadata(maintainer.id, metadata, runAt, result.pagesUpdated);
  }

  return result;
}

/* ------------------------------------------------------------------ */
/*  Fanout change detection                                            */
/* ------------------------------------------------------------------ */

async function collectTouchedEntityIds(since: Date): Promise<TouchedIds> {
  const touched: TouchedIds = {
    contacts: new Set(),
    projects: new Set(),
    employees: new Set(),
    agents: new Set(),
  };

  // Direct CRUD updates
  const [contacts, projects, employees, agents] = await Promise.all([
    prisma.contact.findMany({
      where: { updatedAt: { gt: since } },
      select: { id: true },
    }),
    prisma.project.findMany({
      where: { updatedAt: { gt: since } },
      select: { id: true },
    }),
    prisma.employee.findMany({
      where: { updatedAt: { gt: since } },
      select: { id: true },
    }),
    prisma.agent.findMany({
      where: { updatedAt: { gt: since }, name: { not: MAINTAINER_NAME } },
      select: { id: true },
    }),
  ]);
  contacts.forEach((c) => touched.contacts.add(c.id));
  projects.forEach((p) => touched.projects.add(p.id));
  employees.forEach((e) => touched.employees.add(e.id));
  agents.forEach((a) => touched.agents.add(a.id));

  // CrmLead updates → contact (via contactId)
  const crmLeads = await prisma.crmLead.findMany({
    where: { updatedAt: { gt: since } },
    select: { id: true, contactId: true },
  });
  crmLeads.forEach((l) => {
    if (l.contactId) touched.contacts.add(l.contactId);
  });

  // CrmActivity (calls, emails, meetings, todos) → contact via lead
  const crmActivities = await prisma.crmActivity.findMany({
    where: { createdAt: { gt: since } },
    select: { leadId: true, lead: { select: { contactId: true } } },
  });
  crmActivities.forEach((a) => {
    if (a.lead?.contactId) touched.contacts.add(a.lead.contactId);
  });

  // SaleOrder → contact + project
  const saleOrders = await prisma.saleOrder.findMany({
    where: { updatedAt: { gt: since } },
    select: { contactId: true, projectId: true },
  });
  saleOrders.forEach((s) => {
    if (s.contactId) touched.contacts.add(s.contactId);
    if (s.projectId) touched.projects.add(s.projectId);
  });

  // Invoice → contact + project
  const invoices = await prisma.invoice.findMany({
    where: { updatedAt: { gt: since } },
    select: { contactId: true, projectId: true },
  });
  invoices.forEach((i) => {
    if (i.contactId) touched.contacts.add(i.contactId);
    if (i.projectId) touched.projects.add(i.projectId);
  });

  // KanbanTask → project (via column→board) + contact (via partnerId)
  const kanbanTasks = await prisma.kanbanTask.findMany({
    where: { updatedAt: { gt: since } },
    select: {
      partnerId: true,
      column: { select: { board: { select: { projectId: true } } } },
    },
  });
  kanbanTasks.forEach((k) => {
    if (k.partnerId) touched.contacts.add(k.partnerId);
    const projectId = k.column?.board?.projectId;
    if (projectId) touched.projects.add(projectId);
  });

  // AgentTask → agent + project
  const agentTasks = await prisma.agentTask.findMany({
    where: { updatedAt: { gt: since } },
    select: { agentId: true, projectId: true },
  });
  agentTasks.forEach((t) => {
    touched.agents.add(t.agentId);
    if (t.projectId) touched.projects.add(t.projectId);
  });

  // TimeEntry → employee + project
  const timeEntries = await prisma.timeEntry.findMany({
    where: { createdAt: { gt: since } },
    select: { employeeId: true, projectId: true },
  });
  timeEntries.forEach((t) => {
    touched.employees.add(t.employeeId);
    touched.projects.add(t.projectId);
  });

  // Chat messages → employee (via session.user.employee)
  // We scan messages created in the window and collect unique user IDs, then
  // map each user to their linked Employee row (if any). Dit is het signaal
  // dat "deze medewerker heeft chat activiteit gehad in dit venster".
  const messages = await prisma.message.findMany({
    where: { createdAt: { gt: since }, role: { in: ['user', 'assistant'] } },
    select: { session: { select: { userId: true } } },
    distinct: ['sessionId'],
    take: 100,
  });
  const userIds = new Set<string>();
  messages.forEach((m) => {
    if (m.session?.userId) userIds.add(m.session.userId);
  });
  if (userIds.size > 0) {
    const usersWithEmployee = await prisma.user.findMany({
      where: { id: { in: Array.from(userIds) } },
      select: { employee: { select: { id: true } } },
    });
    usersWithEmployee.forEach((u) => {
      if (u.employee?.id) touched.employees.add(u.employee.id);
    });
  }

  // Agents - exclude the maintainer itself (it's noisy — every run updates it)
  touched.agents.delete(maintainerRowIdForExclusion);

  return touched;
}

// Set once at module load so the delete above doesn't require a DB lookup
// per run. Populated lazily on first runMaintainer() call.
let maintainerRowIdForExclusion: string = '';

/* ------------------------------------------------------------------ */
/*  Rich entity payload loaders                                        */
/* ------------------------------------------------------------------ */

async function loadContactRichPayload(id: string, since: Date) {
  const contact = await prisma.contact.findUnique({
    where: { id },
    include: {
      projects: { select: { id: true, name: true, status: true } },
      crmLeads: {
        select: {
          id: true,
          name: true,
          expectedRevenue: true,
          probability: true,
          stage: { select: { name: true } },
          updatedAt: true,
        },
      },
      saleOrders: {
        select: {
          id: true,
          number: true,
          status: true,
          amountTotal: true,
          updatedAt: true,
        },
      },
      invoices: {
        select: {
          id: true,
          number: true,
          status: true,
          amountTotal: true,
          dueDate: true,
          updatedAt: true,
        },
      },
      employees: { select: { id: true, name: true, jobTitle: true } },
    },
  });
  if (!contact) return null;

  // Activity deltas in window
  const [newActivities, newKanbanTasks] = await Promise.all([
    prisma.crmActivity.findMany({
      where: { createdAt: { gt: since }, lead: { contactId: id } },
      select: { type: true, summary: true, createdAt: true, done: true },
      orderBy: { createdAt: 'desc' },
      take: 10,
    }),
    prisma.kanbanTask.findMany({
      where: { updatedAt: { gt: since }, partnerId: id },
      select: { id: true, title: true, state: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
      take: 10,
    }),
  ]);

  return {
    name: contact.name,
    payload: {
      ...contact,
      _window: {
        since: since.toISOString(),
        newCrmActivities: newActivities,
        newKanbanTasks,
      },
    },
  };
}

async function loadProjectRichPayload(id: string, since: Date) {
  const project = await prisma.project.findUnique({
    where: { id },
    include: {
      contact: { select: { id: true, name: true } },
      department: { select: { name: true } },
      manager: { select: { id: true, name: true } },
      milestones: { select: { name: true, deadline: true, isReached: true } },
      knowledgeFiles: {
        select: { knowledgeFile: { select: { name: true, category: true } } },
      },
      teamMembers: {
        select: {
          role: true,
          allocatedHoursWeekly: true,
          employee: { select: { id: true, name: true, jobTitle: true } },
        },
      },
    },
  });
  if (!project) return null;

  const [newKanbanTasks, newAgentTasks, newTimeEntries, newSaleOrders, newInvoices] = await Promise.all([
    prisma.kanbanTask.findMany({
      where: { updatedAt: { gt: since }, column: { board: { projectId: id } } },
      select: { id: true, title: true, state: true, priority: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
      take: 15,
    }),
    prisma.agentTask.findMany({
      where: { updatedAt: { gt: since }, projectId: id },
      select: { id: true, task: true, status: true, agentId: true, completedAt: true },
      orderBy: { updatedAt: 'desc' },
      take: 10,
    }),
    prisma.timeEntry.findMany({
      where: { createdAt: { gt: since }, projectId: id },
      select: {
        hours: true,
        date: true,
        description: true,
        employee: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 15,
    }),
    prisma.saleOrder.findMany({
      where: { updatedAt: { gt: since }, projectId: id },
      select: { number: true, status: true, amountTotal: true },
    }),
    prisma.invoice.findMany({
      where: { updatedAt: { gt: since }, projectId: id },
      select: { number: true, status: true, amountTotal: true, dueDate: true },
    }),
  ]);

  return {
    name: project.name,
    payload: {
      ...project,
      _window: {
        since: since.toISOString(),
        newKanbanTasks,
        newAgentTasks,
        newTimeEntries,
        newSaleOrders,
        newInvoices,
      },
    },
  };
}

async function loadEmployeeRichPayload(id: string, since: Date) {
  const employee = await prisma.employee.findUnique({
    where: { id },
    include: {
      department: { select: { name: true } },
      manager: { select: { name: true } },
      skills: { select: { name: true, level: true } },
      projectAssignments: {
        select: {
          role: true,
          allocatedHoursWeekly: true,
          project: { select: { id: true, name: true, status: true } },
        },
      },
      user: { select: { id: true, email: true, name: true } },
    },
  });
  if (!employee) return null;

  const [newTimeEntries, chatMessageCount] = await Promise.all([
    prisma.timeEntry.findMany({
      where: { createdAt: { gt: since }, employeeId: id },
      select: {
        hours: true,
        date: true,
        description: true,
        project: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 15,
    }),
    employee.user?.id
      ? prisma.message.count({
          where: {
            createdAt: { gt: since },
            role: 'user',
            session: { userId: employee.user.id },
          },
        })
      : Promise.resolve(0),
  ]);

  return {
    name: employee.name,
    payload: {
      ...employee,
      _window: {
        since: since.toISOString(),
        newTimeEntries,
        chatMessagesSent: chatMessageCount,
      },
    },
  };
}

async function loadAgentRichPayload(id: string, since: Date) {
  const agent = await prisma.agent.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      description: true,
      role: true,
      title: true,
      status: true,
      model: true,
      capabilities: true,
      heartbeatEnabled: true,
      tools: true,
    },
  });
  if (!agent) return null;

  const [newTasks, taskStats] = await Promise.all([
    prisma.agentTask.findMany({
      where: { updatedAt: { gt: since }, agentId: id },
      select: {
        id: true,
        task: true,
        status: true,
        projectId: true,
        startedAt: true,
        completedAt: true,
      },
      orderBy: { updatedAt: 'desc' },
      take: 10,
    }),
    prisma.agentTask.groupBy({
      by: ['status'],
      where: { agentId: id, updatedAt: { gt: since } },
      _count: true,
    }),
  ]);

  return {
    name: agent.name,
    payload: {
      ...agent,
      _window: {
        since: since.toISOString(),
        newTasks,
        taskStats,
      },
    },
  };
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function parseMetadata(raw: string | null): MaintainerMetadata {
  if (!raw) return { lastRunAt: null, totalRuns: 0, totalPagesUpdated: 0 };
  try {
    const parsed = JSON.parse(raw);
    return {
      lastRunAt: parsed.lastRunAt ?? null,
      totalRuns: parsed.totalRuns ?? 0,
      totalPagesUpdated: parsed.totalPagesUpdated ?? 0,
    };
  } catch {
    return { lastRunAt: null, totalRuns: 0, totalPagesUpdated: 0 };
  }
}

async function updateMaintainerMetadata(
  agentId: string,
  prev: MaintainerMetadata,
  runAt: Date,
  pagesUpdated: number
) {
  const next: MaintainerMetadata = {
    lastRunAt: runAt.toISOString(),
    totalRuns: prev.totalRuns + 1,
    totalPagesUpdated: prev.totalPagesUpdated + pagesUpdated,
  };
  await prisma.agent.update({
    where: { id: agentId },
    data: { metadata: JSON.stringify(next) },
  });
  // Cache maintainer id so fanout can exclude it from agent updates.
  maintainerRowIdForExclusion = agentId;
}

interface SubfolderMap {
  root: string;
  contacts: string;
  projects: string;
  employees: string;
  agents: string;
  concepts: string;
  explorations: string;
  logId: string;
  nameBySlug: Record<string, string>;
}

async function loadSubfolders(): Promise<SubfolderMap> {
  const folders = await prisma.knowledgeFile.findMany({
    where: { type: 'FOLDER', category: 'wiki' },
  });
  const byPath = new Map(folders.map((f) => [f.path, f]));

  const root = byPath.get('/Wiki');
  const log = await prisma.knowledgeFile.findFirst({
    where: { path: '/Wiki/log.md', type: 'FILE' },
  });

  // Cache maintainer id for fanout exclusion (idempotent).
  if (!maintainerRowIdForExclusion) {
    const maint = await prisma.agent.findFirst({ where: { name: MAINTAINER_NAME }, select: { id: true } });
    if (maint) maintainerRowIdForExclusion = maint.id;
  }

  return {
    root: root?.id ?? '',
    contacts: byPath.get('/Wiki/Bedrijven')?.id ?? '',
    projects: byPath.get('/Wiki/Projecten')?.id ?? '',
    employees: byPath.get('/Wiki/Medewerkers')?.id ?? '',
    agents: byPath.get('/Wiki/Agents')?.id ?? '',
    concepts: byPath.get('/Wiki/Concepten')?.id ?? '',
    explorations: byPath.get('/Wiki/Verkenningen')?.id ?? '',
    logId: log?.id ?? '',
    nameBySlug: {
      contact: 'Bedrijven',
      project: 'Projecten',
      employee: 'Medewerkers',
      agent: 'Agents',
      concept: 'Concepten',
      exploration: 'Verkenningen',
    },
  };
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[àáâäã]/g, 'a')
    .replace(/[èéêë]/g, 'e')
    .replace(/[ìíîï]/g, 'i')
    .replace(/[òóôöõ]/g, 'o')
    .replace(/[ùúûü]/g, 'u')
    .replace(/[ñ]/g, 'n')
    .replace(/[ç]/g, 'c')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function extractAbstract(content: string, fallback: string): string {
  const stripped = content.replace(/^---\n[\s\S]*?\n---\n/, '');
  const firstPara = stripped
    .split('\n')
    .find((l) => l.trim() && !l.startsWith('#') && !l.startsWith('>'));
  return (firstPara ?? fallback).slice(0, 300);
}

async function generateEntityPage(args: {
  aiModel: Parameters<typeof generateText>[0]['model'];
  systemPrompt: string;
  entityType: string;
  entityName: string;
  payload: unknown;
  existingContent: string | null;
}): Promise<string> {
  const { aiModel, systemPrompt, entityType, entityName, payload, existingContent } = args;

  const userPrompt = `Werk de wiki page bij voor de ${entityType} **${entityName}**.

## Nieuwe/actuele data (inclusief activity deltas in het \`_window\` veld):
\`\`\`json
${JSON.stringify(payload, null, 2)}
\`\`\`

${
  existingContent
    ? `## Huidige wiki page content:\n${existingContent}\n\n`
    : '## Huidige wiki page: (nog niet bestaand — maak een nieuwe)\n\n'
}

Genereer de **volledige nieuwe wiki page** in markdown. Begin met YAML frontmatter (---) met velden relevant voor dit type, daarna secties zoals beschreven in je system prompt. Behoud bestaande inzichten uit de huidige content waar mogelijk, maar werk feiten bij op basis van de nieuwe data. Let expliciet op het \`_window\` veld — dat bevat de nieuwste activiteit (chats, taken, facturen, uren) in het venster sinds de vorige run en is wat de wiki "actueel" houdt. Flag contradicties met \`> ⚠️ Contradictie:\` blockquotes als oude claims in de huidige content botsen met de nieuwe data. Beknopt, feitelijk, B1 Nederlands.`;

  try {
    const result = await generateText({
      model: aiModel,
      system: systemPrompt,
      prompt: userPrompt,
      temperature: 0.3,
      maxOutputTokens: 2000,
    });
    return result.text.trim();
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    return renderFallbackTemplate(entityType, entityName, payload, existingContent, reason);
  }
}

function renderFallbackTemplate(
  entityType: string,
  entityName: string,
  payload: unknown,
  existingContent: string | null,
  reason: string
): string {
  const stamp = new Date().toISOString().slice(0, 10);
  const frontmatter = [
    '---',
    `type: ${entityType}`,
    `name: ${JSON.stringify(entityName)}`,
    `laatst_gesynchroniseerd: ${stamp}`,
    `auto_gegenereerd: true`,
    `synthese_status: pending`,
    '---',
  ].join('\n');

  const payloadJson = JSON.stringify(payload, null, 2);
  const preservedNote = existingContent
    ? `\n## Vorige synthese (behouden)\n\n${existingContent
        .replace(/^---\n[\s\S]*?\n---\n/, '')
        .trim()}\n`
    : '';

  return `${frontmatter}

# ${entityName}

> ℹ️ Deze pagina is tijdelijk templated omdat er op dit moment geen LLM-synthese beschikbaar is. De Wiki Maintainer probeert bij de volgende run deze snapshot te vervangen door een volwaardige synthese.
>
> Reden: \`${reason.slice(0, 200)}\`

## Ruwe snapshot (inclusief activity window)

\`\`\`json
${payloadJson}
\`\`\`
${preservedNote}
`;
}

async function appendLog(
  logId: string,
  runAt: Date,
  type: string,
  subject: string
) {
  if (!logId) return;
  const current = await prisma.knowledgeFile.findUnique({ where: { id: logId } });
  if (!current) return;
  const stamp = runAt.toISOString().slice(0, 16).replace('T', ' ');
  const entry = `## [${stamp}] ${type} | ${subject}\n\n`;
  const newContent = (current.content ?? '') + entry;
  await prisma.knowledgeFile.update({
    where: { id: logId },
    data: {
      content: newContent,
      wordCount: newContent.split(/\s+/).filter(Boolean).length,
      updatedAt: runAt,
    },
  });
}
