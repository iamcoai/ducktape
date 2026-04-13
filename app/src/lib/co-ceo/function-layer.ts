/**
 * Co-CEO Function Calling Layer — HUMAN IN THE LOOP via Inbox.
 *
 * Pattern: OpenClaw/Paperclip.
 * NIETS wordt direct uitgevoerd. Alles gaat door Approval → Inbox → Goedkeuring.
 *
 * Flow:
 *   1. Alex beslist welke actie nodig is
 *   2. Function layer maakt een Approval (PENDING) + AgentTask (QUEUED) + Notification
 *   3. Gebruiker ziet het in de Inbox
 *   4. Gebruiker keurt goed → actie wordt uitgevoerd
 *   5. Alles wordt getracked: CostEvent per LLM call, input/output per taak
 */
import { prisma } from '@/lib/prisma';
import { queryKnowledgeForAgent } from '@/lib/knowledge-query';

/* ── Types ── */

export interface FunctionDef {
  name: string;
  description: string;
  parameters: Record<string, string>;
  required: string[];
}

export interface FunctionCall {
  name: string;
  args: Record<string, unknown>;
}

export interface FunctionResult {
  name: string;
  success: boolean;
  data: unknown;
  message: string;
}

/* ── Function Registry ── */

export const OVERLAY_FUNCTIONS: FunctionDef[] = [
  // ── Direct actions (no approval needed) ──
  {
    name: 'navigate',
    description: 'Navigeer de gebruiker naar een pagina (direct)',
    parameters: { path: 'Het pad (bijv. /crm, /agents, /projects)', reason: 'Uitleg' },
    required: ['path', 'reason'],
  },
  {
    name: 'search_knowledge',
    description: 'Doorzoek de kennisbank (direct)',
    parameters: { query: 'Zoekterm' },
    required: ['query'],
  },
  {
    name: 'get_status',
    description: 'Haal workspace status op: agents, taken, projecten, leads, goedkeuringen (direct)',
    parameters: {},
    required: [],
  },
  {
    name: 'search_crm',
    description: 'Zoek in CRM leads/deals op naam, bedrijf of beschrijving (direct)',
    parameters: { query: 'Zoekterm' },
    required: ['query'],
  },
  {
    name: 'search_contacts',
    description: 'Zoek contacten/bedrijven op naam, email of bedrijfsnaam (direct)',
    parameters: { query: 'Zoekterm' },
    required: ['query'],
  },
  {
    name: 'list_projects',
    description: 'Lijst van alle actieve projecten (direct)',
    parameters: {},
    required: [],
  },
  {
    name: 'list_tasks',
    description: 'Lijst van taken, optioneel gefilterd op project (direct)',
    parameters: { projectName: 'Projectnaam om op te filteren (optioneel)' },
    required: [],
  },
  {
    name: 'create_contact',
    description: 'Maak een nieuw contact aan (direct, geen goedkeuring nodig)',
    parameters: { name: 'Naam', email: 'Email (optioneel)', isCompany: 'true/false (default: false)' },
    required: ['name'],
  },
  {
    name: 'update_task_status',
    description: 'Update de status van een taak (direct)',
    parameters: { taskId: 'Taak ID', status: 'todo | in_progress | done | blocked' },
    required: ['taskId', 'status'],
  },
  {
    name: 'add_note_to_lead',
    description: 'Voeg een notitie/activiteit toe aan een CRM lead (direct)',
    parameters: { leadId: 'Lead ID', note: 'De notitie', type: 'note | call | email | meeting' },
    required: ['leadId', 'note'],
  },
  {
    name: 'log_time',
    description: 'Log uren op een project (direct)',
    parameters: { projectId: 'Project ID', hours: 'Aantal uren', description: 'Beschrijving van het werk' },
    required: ['projectId', 'hours', 'description'],
  },
  // ── Approval actions (go to Inbox) ──
  {
    name: 'create_task',
    description: 'Stel een nieuwe taak voor → gaat naar Inbox voor goedkeuring',
    parameters: { title: 'Titel', description: 'Beschrijving' },
    required: ['title'],
  },
  {
    name: 'dispatch_agent',
    description: 'Stel voor om een AI medewerker een opdracht te geven → gaat naar Inbox. Agents: Max=sales, Sanne=growth, Lisa=marketing, Kevin=executie, Jess=automatisering, Mark=projecten, Tim=leadgen, Sophie=klanten, Tom=support, Victor=analytics',
    parameters: { agentName: 'Naam', task: 'Opdracht' },
    required: ['agentName', 'task'],
  },
  {
    name: 'create_project',
    description: 'Maak een nieuw project aan → gaat naar Inbox voor goedkeuring',
    parameters: { name: 'Projectnaam', description: 'Beschrijving' },
    required: ['name'],
  },
  {
    name: 'create_lead',
    description: 'Maak een nieuwe CRM lead aan → gaat naar Inbox voor goedkeuring',
    parameters: { name: 'Lead naam', contactName: 'Bedrijfsnaam', expectedRevenue: 'Verwachte omzet in euros (optioneel)' },
    required: ['name'],
  },
  {
    name: 'build_app',
    description: 'Laat een AI developer een feature bouwen → gaat naar Inbox. De developer werkt in een geïsoleerde workspace en het resultaat moet goedgekeurd worden voordat het live gaat.',
    parameters: { agentName: 'Developer naam (Eva=backend, Daan=frontend, Jess=infra)', taskTitle: 'Wat er gebouwd moet worden', kanbanTaskId: 'Kanban taak ID (optioneel — als de taak al bestaat)' },
    required: ['agentName', 'taskTitle'],
  },
];

/* ── System Prompt Section ── */

export function buildFunctionPromptSection(): string {
  const defs = OVERLAY_FUNCTIONS.map((f) => {
    const params = Object.entries(f.parameters)
      .map(([k, v]) => `    "${k}": "${v}"`)
      .join(',\n');
    return [
      `### ${f.name}`,
      f.description,
      params ? `Parameters:\n${params}` : 'Geen parameters.',
      `Verplicht: ${f.required.length > 0 ? f.required.join(', ') : 'geen'}`,
    ].join('\n');
  }).join('\n\n');

  return [
    '== BESCHIKBARE ACTIES ==',
    'Je kunt acties uitvoeren door een tool_call block te schrijven:',
    '<tool_call>{"name":"functienaam","args":{"param":"waarde"}}</tool_call>',
    '',
    'BELANGRIJK:',
    '- Schrijf EERST je uitleg in gewone tekst, DAN de tool_call',
    '- Directe acties: navigate, search_knowledge, search_crm, search_contacts, list_projects, list_tasks, get_status, create_contact, update_task_status, add_note_to_lead, log_time',
    '- Inbox acties (gebruiker moet goedkeuren): create_task, dispatch_agent, create_project, create_lead',
    '- Voer acties ECHT uit via tool_call, niet alleen beschrijven in tekst',
    '- Als de gebruiker vraagt om iets te DOEN (opzoeken, aanmaken, updaten), DOE het via een tool_call',
    '- Combineer tool resultaten met je expertise om een nuttig antwoord te geven',
    '',
    defs,
  ].join('\n');
}

/* ── Parser ── */

const TOOL_CALL_REGEX = /<tool_call>([\s\S]*?)<\/tool_call>/g;

export function parseToolCalls(text: string): FunctionCall[] {
  const calls: FunctionCall[] = [];
  let match;
  while ((match = TOOL_CALL_REGEX.exec(text)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      if (parsed.name && typeof parsed.name === 'string') {
        calls.push({ name: parsed.name, args: parsed.args || {} });
      }
    } catch { /* skip malformed */ }
  }
  TOOL_CALL_REGEX.lastIndex = 0;
  return calls;
}

export function stripToolCalls(text: string): string {
  return text.replace(TOOL_CALL_REGEX, '').trim();
}

/* ── Cost Tracking ── */

export async function trackCostEvent(params: {
  agentId: string;
  agentTaskId?: string;
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  costCents: number;
}) {
  try {
    const company = await prisma.company.findFirst();
    await prisma.costEvent.create({
      data: {
        companyId: company?.id ?? null,
        agentId: params.agentId,
        agentTaskId: params.agentTaskId ?? null,
        provider: params.provider,
        model: params.model,
        inputTokens: params.inputTokens,
        outputTokens: params.outputTokens,
        costCents: params.costCents,
      },
    });
    console.log(`[overlay] Cost tracked: ${params.provider}/${params.model} — ${params.inputTokens}+${params.outputTokens} tokens, ${params.costCents}c`);
  } catch (e) {
    console.error('[overlay] Cost tracking failed:', e instanceof Error ? e.message : e);
  }
}

/* ── Executors ── */

export async function executeFunction(
  call: FunctionCall,
  context: {
    userId: string;
    founderId: string;
    io: { to: (room: string) => { emit: (event: string, data: unknown) => void } };
    roomKey: string;
  },
): Promise<FunctionResult> {
  const { userId, founderId, io, roomKey } = context;

  switch (call.name) {
    // ── DIRECT ACTIONS (no approval needed) ──

    case 'navigate': {
      const path = String(call.args.path || '/');
      const reason = String(call.args.reason || '');
      io.to(roomKey).emit('overlay:navigate', { path, reason });
      console.log(`[overlay] DIRECT: navigate → ${path}`);
      return { name: 'navigate', success: true, data: { path }, message: `Navigatie naar ${path}` };
    }

    case 'search_knowledge': {
      const query = String(call.args.query || '');
      try {
        const results = await queryKnowledgeForAgent('co-ceo-overlay', query, { limit: 3, userId });
        if (results.length === 0) return { name: 'search_knowledge', success: true, data: [], message: 'Geen resultaten gevonden.' };
        const summaries = results.map((r: Record<string, unknown>) =>
          `- ${String(r.source ?? 'onbekend')}: ${String(r.abstract ?? r.content ?? '').slice(0, 150)}`
        );
        console.log(`[overlay] DIRECT: search_knowledge "${query}" → ${results.length} results`);
        return { name: 'search_knowledge', success: true, data: results.length, message: `${results.length} resultaten:\n${summaries.join('\n')}` };
      } catch {
        return { name: 'search_knowledge', success: false, data: null, message: 'Zoekopdracht mislukt.' };
      }
    }

    case 'get_status': {
      const [agentCount, runningTasks, activeProjects, leadCount, pendingApprovals] = await Promise.all([
        prisma.agent.count({ where: { userId } }),
        prisma.agentTask.count({ where: { requesterId: userId, status: 'RUNNING' } }),
        prisma.project.count({ where: { status: 'ACTIVE' } }),
        prisma.crmLead.count(),
        prisma.approval.count({ where: { status: 'PENDING' } }),
      ]);
      const msg = `Agents: ${agentCount} | Actieve taken: ${runningTasks} | Projecten: ${activeProjects} | Leads: ${leadCount} | Goedkeuringen in inbox: ${pendingApprovals}`;
      console.log(`[overlay] DIRECT: get_status → ${msg}`);
      return { name: 'get_status', success: true, data: { agentCount, runningTasks, activeProjects, leadCount, pendingApprovals }, message: msg };
    }

    case 'search_crm': {
      const query = String(call.args.query || '');
      const leads = await prisma.crmLead.findMany({
        where: { OR: [
          { name: { contains: query } },
          { partnerName: { contains: query } },
        ]},
        take: 5,
        select: { id: true, name: true, expectedRevenue: true, partnerName: true, stage: { select: { name: true } } },
      });
      if (leads.length === 0) return { name: 'search_crm', success: true, data: [], message: `Geen leads gevonden voor "${query}".` };
      const lines = leads.map((l) => `- ${l.name} (${l.partnerName || 'geen bedrijf'}) — stage: ${l.stage?.name || '?'}, bedrag: €${l.expectedRevenue ?? 0}`);
      console.log(`[fn] search_crm "${query}" → ${leads.length} results`);
      return { name: 'search_crm', success: true, data: leads, message: `${leads.length} leads gevonden:\n${lines.join('\n')}` };
    }

    case 'search_contacts': {
      const query = String(call.args.query || '');
      const contacts = await prisma.contact.findMany({
        where: { OR: [
          { name: { contains: query } },
          { email: { contains: query } },
        ]},
        take: 5,
        select: { id: true, name: true, email: true, isCompany: true, parent: { select: { name: true } } },
      });
      if (contacts.length === 0) return { name: 'search_contacts', success: true, data: [], message: `Geen contacten gevonden voor "${query}".` };
      const lines = contacts.map((c) => `- ${c.name}${c.parent ? ` (${c.parent.name})` : ''} — ${c.email || 'geen email'}${c.isCompany ? ' [bedrijf]' : ''}`);
      console.log(`[fn] search_contacts "${query}" → ${contacts.length} results`);
      return { name: 'search_contacts', success: true, data: contacts, message: `${contacts.length} contacten:\n${lines.join('\n')}` };
    }

    case 'list_projects': {
      const projects = await prisma.project.findMany({
        where: { status: { not: 'ARCHIVED' } },
        take: 10,
        select: { id: true, name: true, status: true, description: true },
        orderBy: { updatedAt: 'desc' },
      });
      if (projects.length === 0) return { name: 'list_projects', success: true, data: [], message: 'Geen actieve projecten.' };
      const lines = projects.map((p) => `- ${p.name} [${p.status}]${p.description ? `: ${p.description.slice(0, 60)}` : ''}`);
      console.log(`[fn] list_projects → ${projects.length}`);
      return { name: 'list_projects', success: true, data: projects, message: `${projects.length} projecten:\n${lines.join('\n')}` };
    }

    case 'list_tasks': {
      const projectName = call.args.projectName ? String(call.args.projectName) : null;
      const where: Record<string, unknown> = {};
      if (projectName) {
        const project = await prisma.project.findFirst({ where: { name: { contains: projectName } } });
        if (project) {
          const board = await prisma.kanbanBoard.findFirst({ where: { projectId: project.id } });
          if (board) where.column = { boardId: board.id };
        }
      }
      const tasks = await prisma.kanbanTask.findMany({
        where,
        take: 15,
        select: { id: true, title: true, state: true, priority: true, assignee: { select: { name: true } } },
        orderBy: { updatedAt: 'desc' },
      });
      if (tasks.length === 0) return { name: 'list_tasks', success: true, data: [], message: projectName ? `Geen taken gevonden voor project "${projectName}".` : 'Geen taken gevonden.' };
      const lines = tasks.map((t) => `- [${t.state}] ${t.title}${t.assignee ? ` (→ ${t.assignee.name})` : ''}${t.priority ? ` P:${t.priority}` : ''}`);
      console.log(`[fn] list_tasks → ${tasks.length}`);
      return { name: 'list_tasks', success: true, data: tasks, message: `${tasks.length} taken:\n${lines.join('\n')}` };
    }

    case 'create_contact': {
      const name = String(call.args.name || '');
      const email = String(call.args.email || '');
      const isCompany = call.args.isCompany === true || call.args.isCompany === 'true';
      const contact = await prisma.contact.create({
        data: { name, email, isCompany, userId },
      });
      console.log(`[fn] create_contact "${name}" → ${contact.id}`);
      return { name: 'create_contact', success: true, data: { id: contact.id }, message: `Contact "${name}" aangemaakt.` };
    }

    case 'update_task_status': {
      const taskId = String(call.args.taskId || '');
      const state = String(call.args.status || '01_in_progress');
      try {
        await prisma.kanbanTask.update({ where: { id: taskId }, data: { state } });
        console.log(`[fn] update_task_status ${taskId} → ${state}`);
        return { name: 'update_task_status', success: true, data: { taskId, state }, message: `Taak status bijgewerkt naar "${state}".` };
      } catch {
        return { name: 'update_task_status', success: false, data: null, message: `Taak ${taskId} niet gevonden.` };
      }
    }

    case 'add_note_to_lead': {
      const leadId = String(call.args.leadId || '');
      const note = String(call.args.note || '');
      const type = String(call.args.type || 'note');
      try {
        await prisma.crmActivity.create({
          data: { leadId, userId, type, summary: note, dueDate: new Date() },
        });
        console.log(`[fn] add_note_to_lead ${leadId} type=${type}`);
        return { name: 'add_note_to_lead', success: true, data: { leadId }, message: `${type === 'call' ? 'Belnotitie' : type === 'email' ? 'Email' : type === 'meeting' ? 'Meeting' : 'Notitie'} toegevoegd aan lead.` };
      } catch {
        return { name: 'add_note_to_lead', success: false, data: null, message: `Lead ${leadId} niet gevonden.` };
      }
    }

    case 'log_time': {
      const projectId = String(call.args.projectId || '');
      const hours = Number(call.args.hours) || 0;
      const description = String(call.args.description || '');
      try {
        // Find employee linked to this user
        const user = await prisma.user.findUnique({ where: { id: userId }, select: { employee: { select: { id: true } } } });
        const employeeId = (user as any)?.employee?.id;
        if (!employeeId) return { name: 'log_time', success: false, data: null, message: 'Geen medewerker gekoppeld aan dit account.' };
        await prisma.timeEntry.create({
          data: { employeeId, projectId, date: new Date(), hours, description, status: 'draft' },
        });
        console.log(`[fn] log_time ${projectId} ${hours}h`);
        return { name: 'log_time', success: true, data: { projectId, hours }, message: `${hours} uur gelogd op project.` };
      } catch {
        return { name: 'log_time', success: false, data: null, message: `Kon uren niet loggen. Project ${projectId} niet gevonden.` };
      }
    }

    // ── INBOX ACTIONS (require approval) ──

    case 'create_task': {
      const title = String(call.args.title || 'Nieuwe taak');
      const description = String(call.args.description || '');
      try {
        // Find the Co-CEO agent record
        const ceoAgent = await prisma.agent.findFirst({
          where: { name: { contains: founderId === 'linn' ? 'Linn' : 'Alex' }, userId },
          select: { id: true, name: true },
        });
        const agentId = ceoAgent?.id;

        // Create Approval (PENDING) → goes to Inbox
        const company = await prisma.company.findFirst();
        const approval = await prisma.approval.create({
          data: {
            companyId: company?.id ?? null,
            type: 'create_task',
            requestedByAgentId: agentId ?? null,
            status: 'pending',
            payload: JSON.stringify({
              action: 'create_task',
              title,
              description,
              requestedBy: founderId === 'linn' ? 'Linn' : 'Alex',
            }),
          },
        });

        console.log(`[overlay] INBOX: create_task "${title}" → Approval ${approval.id.slice(0, 8)} (PENDING)`);
        return {
          name: 'create_task',
          success: true,
          data: { approvalId: approval.id, title },
          message: `Taak "${title}" staat klaar in je Inbox voor goedkeuring. Ik kan het pas uitvoeren als jij het goedkeurt.`,
        };
      } catch (e) {
        return { name: 'create_task', success: false, data: null, message: `Fout: ${e instanceof Error ? e.message : 'onbekend'}` };
      }
    }

    case 'dispatch_agent': {
      const agentName = String(call.args.agentName || '');
      const task = String(call.args.task || '');
      try {
        const agents = await prisma.agent.findMany({ where: { userId }, select: { id: true, name: true } });
        const agent = agents.find((a) => a.name.toLowerCase().includes(agentName.toLowerCase()));
        if (!agent) return { name: 'dispatch_agent', success: false, data: null, message: `Agent "${agentName}" niet gevonden.` };

        // Create AgentTask (QUEUED but needs approval)
        const agentTask = await prisma.agentTask.create({
          data: {
            task,
            status: 'queued',
            agentId: agent.id,
            requesterId: userId,
            input: task,
            originKind: 'co-ceo-overlay',
            description: `Voorgesteld door ${founderId === 'linn' ? 'Linn' : 'Alex'} via de Overlay`,
          },
        });

        // Create Approval (PENDING)
        const company = await prisma.company.findFirst();
        const approval = await prisma.approval.create({
          data: {
            companyId: company?.id ?? null,
            type: 'agent_dispatch',
            requestedByAgentId: agent.id,
            status: 'pending',
            payload: JSON.stringify({
              action: 'dispatch_agent',
              agentId: agent.id,
              agentName: agent.name,
              agentTaskId: agentTask.id,
              task,
              requestedBy: founderId === 'linn' ? 'Linn' : 'Alex',
            }),
          },
        });

        console.log(`[overlay] INBOX: dispatch_agent ${agent.name} "${task.slice(0, 50)}" → Approval ${approval.id.slice(0, 8)} + Task ${agentTask.id.slice(0, 8)} (PENDING)`);
        return {
          name: 'dispatch_agent',
          success: true,
          data: { approvalId: approval.id, agentTaskId: agentTask.id, agentName: agent.name },
          message: `Opdracht voor ${agent.name} staat in je Inbox: "${task.slice(0, 80)}". Keur het goed om ${agent.name} te laten starten.`,
        };
      } catch (e) {
        return { name: 'dispatch_agent', success: false, data: null, message: `Fout: ${e instanceof Error ? e.message : 'onbekend'}` };
      }
    }

    case 'create_project': {
      const name = String(call.args.name || 'Nieuw project');
      const description = String(call.args.description || '');
      try {
        const company = await prisma.company.findFirst();
        const callerName = founderId === 'linn' ? 'Linn' : (call.args._callerName ? String(call.args._callerName) : 'Alex');
        const approval = await prisma.approval.create({
          data: {
            companyId: company?.id ?? null,
            type: 'create_project',
            status: 'pending',
            payload: JSON.stringify({ action: 'create_project', name, description, requestedBy: callerName }),
          },
        });
        console.log(`[fn] INBOX: create_project "${name}" → Approval ${approval.id.slice(0, 8)}`);
        return { name: 'create_project', success: true, data: { approvalId: approval.id }, message: `Project "${name}" staat in de Inbox voor goedkeuring.` };
      } catch (e) {
        return { name: 'create_project', success: false, data: null, message: `Fout: ${e instanceof Error ? e.message : 'onbekend'}` };
      }
    }

    case 'create_lead': {
      const name = String(call.args.name || 'Nieuwe lead');
      const contactName = String(call.args.contactName || '');
      const expectedRevenue = Number(call.args.expectedRevenue) || 0;
      try {
        const company = await prisma.company.findFirst();
        const callerName = founderId === 'linn' ? 'Linn' : (call.args._callerName ? String(call.args._callerName) : 'Alex');
        const approval = await prisma.approval.create({
          data: {
            companyId: company?.id ?? null,
            type: 'create_lead',
            status: 'pending',
            payload: JSON.stringify({ action: 'create_lead', name, contactName, expectedRevenue, requestedBy: callerName }),
          },
        });
        console.log(`[fn] INBOX: create_lead "${name}" → Approval ${approval.id.slice(0, 8)}`);
        return { name: 'create_lead', success: true, data: { approvalId: approval.id }, message: `Lead "${name}" staat in de Inbox voor goedkeuring.` };
      } catch (e) {
        return { name: 'create_lead', success: false, data: null, message: `Fout: ${e instanceof Error ? e.message : 'onbekend'}` };
      }
    }

    case 'build_app': {
      const agentName = String(call.args.agentName || 'Eva');
      const taskTitle = String(call.args.taskTitle || 'Feature bouwen');
      const kanbanTaskId = call.args.kanbanTaskId ? String(call.args.kanbanTaskId) : null;

      try {
        // Find the agent by name
        const allAgents = await prisma.agent.findMany({ select: { id: true, name: true } });
        const agent = allAgents.find(a => a.name.toLowerCase() === agentName.toLowerCase()) ?? null;
        if (!agent) {
          return { name: 'build_app', success: false, data: null, message: `Agent "${agentName}" niet gevonden. Beschikbaar: Eva (backend), Daan (frontend), Jess (infra).` };
        }

        // If no kanbanTaskId, create a task first
        let taskId = kanbanTaskId;
        if (!taskId) {
          // Find or create a default board
          const project = await prisma.project.findFirst({ where: { status: 'ACTIVE' }, include: { boards: { include: { columns: true } } } });
          const column = project?.boards[0]?.columns[0];
          if (column) {
            const task = await prisma.kanbanTask.create({
              data: {
                title: taskTitle,
                columnId: column.id,
                order: 0,
                agentId: agent.id,
              },
            });
            taskId = task.id;
          }
        }

        if (!taskId) {
          return { name: 'build_app', success: false, data: null, message: 'Kon geen kanban taak vinden of aanmaken. Maak eerst een project aan.' };
        }

        const { triggerBuild } = await import('@/lib/build/orchestrator');
        const result = await triggerBuild({
          agentId: agent.id,
          kanbanTaskId: taskId,
          requesterId: context.userId,
        });

        console.log(`[fn] BUILD: ${agentName} → task ${result.agentTaskId}, workspace ${result.workDir}`);
        return {
          name: 'build_app',
          success: true,
          data: { agentTaskId: result.agentTaskId, workDir: result.workDir },
          message: `${agentName} is gestart met "${taskTitle}" in een geïsoleerde workspace. Resultaat verschijnt in de Inbox voor review.`,
        };
      } catch (e) {
        return { name: 'build_app', success: false, data: null, message: `Build fout: ${e instanceof Error ? e.message : 'onbekend'}` };
      }
    }

    default:
      return { name: call.name, success: false, data: null, message: `Onbekende functie: ${call.name}` };
  }
}
