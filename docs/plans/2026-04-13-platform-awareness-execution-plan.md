# Platform Awareness + Function Calling — Execution Plan

> Dit plan bevat ALLES wat nodig is om te bouwen. NIET opnieuw onderzoeken. DIRECT bouwen.

## Context

De AI medewerkers in COCREATORS zijn text-only chatbots. Ze kunnen praten maar NIETS doen. Dit plan maakt ze tot echte agents die het platform gebruiken.

## De 5 Gaps (in bouwvolgorde)

---

## GAP 1: Function Calling in Team Chat

### Probleem
De `<tool_call>` function calling loop bestaat ALLEEN in de Co-CEO overlay branch (`server.ts:292-477`). De reguliere team chat (`server.ts:480+`) gaat direct naar `executeTurns()` die puur text streamt zonder tool support.

### Wat moet gebeuren
De turn-executor moet na elke character response de output scannen op `<tool_call>` blocks, die uitvoeren, en het resultaat terug injecteren — exact zoals de overlay loop doet.

### Bestanden die aangepast worden

**`app/src/lib/soul/turn-executor.ts`** — de `streamCharacterResponse()` functie (rond regel 230):

Huidige flow:
```
streamText() → collect chunks → persist message → broadcast → done
```

Nieuwe flow:
```
streamText() → collect chunks → parseToolCalls(fullContent)
  → als tool calls gevonden:
      → executeFunction() per call
      → inject resultaat als user message
      → opnieuw streamText() (max 3 loops, zelfde als overlay)
      → stripToolCalls() van finale content
  → persist message → broadcast → done
```

Concrete stappen:
1. Import `parseToolCalls`, `executeFunction`, `stripToolCalls` uit `@/lib/co-ceo/function-layer`
2. Na `fullContent` is verzameld (rond regel 280), voeg een tool loop toe:
```typescript
// Tool calling loop (max 3 iterations)
let loopMessages = [...history, { role: 'user', content: userPrompt }, { role: 'assistant', content: fullContent }];
for (let loop = 0; loop < 3; loop++) {
  const calls = parseToolCalls(fullContent);
  if (calls.length === 0) break;
  for (const call of calls) {
    const result = await executeFunction(call.name, call.args, userId);
    loopMessages.push({ role: 'user', content: `[Functie resultaat van ${call.name}]: ${result.message}` });
  }
  // Re-call LLM with tool results
  const reStream = await streamText({ model: route, system: systemPrompt, messages: loopMessages });
  fullContent = '';
  for await (const chunk of reStream.textStream) {
    fullContent += chunk;
    io.to(roomKey(sessionId)).emit('chat:response', { sessionId, messageId, content: fullContent, done: false, characterId: charMeta.characterId, characterMeta: charMeta });
  }
  loopMessages.push({ role: 'assistant', content: fullContent });
}
fullContent = stripToolCalls(fullContent);
```
3. De `executeFunction` moet de `userId` meekrijgen (voor DB queries met de juiste permissions)

**`app/src/lib/co-ceo/function-layer.ts`** — geen changes nodig, alleen importeren vanuit turn-executor

---

## GAP 2: Platform Tools Uitbreiden

### Probleem
Er zijn maar 5 functies (navigate, search_knowledge, get_status, create_task, dispatch_agent). Agents moeten 15+ platform acties kunnen uitvoeren.

### Wat moet gebeuren
Nieuwe functies toevoegen aan `OVERLAY_FUNCTIONS` in `function-layer.ts` en de `executeFunction()` switch uitbreiden.

### Bestanden

**`app/src/lib/co-ceo/function-layer.ts`** — nieuwe functies toevoegen:

```typescript
// BESTAAND (behouden):
// navigate — direct, geen approval
// search_knowledge — direct, query BM25+PageIndex
// get_status — direct, counts uit DB
// create_task — via approval
// dispatch_agent — via approval

// NIEUW TOEVOEGEN:

// === Direct (geen approval nodig) ===

search_crm: {
  description: "Zoek in CRM leads/deals",
  parameters: { query: "string" },
  execute: async (args, userId) => {
    const leads = await prisma.crmLead.findMany({
      where: { OR: [
        { name: { contains: args.query } },
        { partnerName: { contains: args.query } },
        { description: { contains: args.query } },
      ]},
      take: 5,
      select: { id: true, name: true, stageName: true, totalAmount: true, partnerName: true },
    });
    return { ok: true, message: JSON.stringify(leads) };
  }
}

search_contacts: {
  description: "Zoek contacten/bedrijven",
  parameters: { query: "string" },
  execute: async (args, userId) => {
    const contacts = await prisma.contact.findMany({
      where: { OR: [
        { name: { contains: args.query } },
        { email: { contains: args.query } },
        { company: { contains: args.query } },
      ]},
      take: 5,
      select: { id: true, name: true, email: true, company: true, isCompany: true },
    });
    return { ok: true, message: JSON.stringify(contacts) };
  }
}

list_projects: {
  description: "Lijst van alle projecten",
  parameters: {},
  execute: async (args, userId) => {
    const projects = await prisma.project.findMany({
      where: { status: { not: 'ARCHIVED' } },
      take: 10,
      select: { id: true, name: true, status: true, description: true },
      orderBy: { updatedAt: 'desc' },
    });
    return { ok: true, message: JSON.stringify(projects) };
  }
}

list_tasks: {
  description: "Lijst van taken op een kanban board",
  parameters: { projectName: "string (optioneel)" },
  execute: async (args, userId) => {
    const where: any = {};
    if (args.projectName) {
      const project = await prisma.project.findFirst({ where: { name: { contains: args.projectName } } });
      if (project) {
        const board = await prisma.kanbanBoard.findFirst({ where: { projectId: project.id } });
        if (board) where.column = { boardId: board.id };
      }
    }
    const tasks = await prisma.kanbanTask.findMany({
      where,
      take: 15,
      select: { id: true, title: true, status: true, priority: true, assigneeName: true },
      orderBy: { updatedAt: 'desc' },
    });
    return { ok: true, message: JSON.stringify(tasks) };
  }
}

// === Via Approval (goedkeuring nodig) ===

create_project: {
  description: "Maak een nieuw project aan",
  parameters: { name: "string", description: "string" },
  // Maakt Approval + Notification, project wordt aangemaakt NA goedkeuring
}

create_lead: {
  description: "Maak een nieuwe CRM lead aan",
  parameters: { name: "string", contactName: "string", expectedRevenue: "number (optioneel)" },
  // Maakt Approval + Notification
}

create_contact: {
  description: "Maak een nieuw contact aan",
  parameters: { name: "string", email: "string", isCompany: "boolean" },
  // Direct — geen approval nodig voor contacten
  execute: async (args, userId) => {
    const contact = await prisma.contact.create({
      data: { name: args.name, email: args.email || '', isCompany: args.isCompany ?? false, createdById: userId },
    });
    return { ok: true, message: `Contact "${contact.name}" aangemaakt (ID: ${contact.id})` };
  }
}

update_task_status: {
  description: "Update de status van een taak",
  parameters: { taskId: "string", status: "string (todo|in_progress|done|blocked)" },
  // Direct — geen approval
  execute: async (args, userId) => {
    await prisma.kanbanTask.update({ where: { id: args.taskId }, data: { status: args.status } });
    return { ok: true, message: `Taak status bijgewerkt naar ${args.status}` };
  }
}

log_time: {
  description: "Log uren op een project",
  parameters: { projectId: "string", hours: "number", description: "string" },
  // Direct
}

add_note_to_lead: {
  description: "Voeg een notitie toe aan een CRM lead",
  parameters: { leadId: "string", note: "string", type: "string (note|call|email|meeting)" },
  // Direct
}
```

### Functie prompt sectie

In `function-layer.ts` staat `buildFunctionPromptSection()` die de beschikbare tools als tekst in de system prompt injecteert. Deze moet uitgebreid met alle nieuwe tools.

---

## GAP 3: Platform Capabilities in Soul Prompts

### Probleem
Soul templates bevatten alleen persoonlijkheid. Agents weten niet wat het platform kan.

### Wat moet gebeuren
`assemble.ts` moet een `## WAT IK KAN DOEN IN DIT PLATFORM` sectie injecteren in elke system prompt.

### Bestanden

**`app/src/lib/soul/assemble.ts`** — in de `assembleSystemPrompt()` functie (rond regel 75):

Na de template substitutie, voeg toe:
```typescript
const platformSection = buildPlatformCapabilitiesSection(characterId);
assembled += '\n\n' + platformSection;
```

Nieuwe functie `buildPlatformCapabilitiesSection(characterId)`:
```typescript
function buildPlatformCapabilitiesSection(characterId: string): string {
  return `
## WAT IK KAN DOEN IN DIT PLATFORM

Je hebt toegang tot platform-functies via <tool_call> blocks. Gebruik ze om ECHT dingen te doen, niet alleen erover te praten.

### Directe acties (geen goedkeuring nodig):
- search_knowledge(query) — doorzoek de kennisbank
- search_crm(query) — zoek CRM leads/deals
- search_contacts(query) — zoek contacten/bedrijven
- list_projects() — alle actieve projecten
- list_tasks(projectName?) — taken op een board
- get_status() — overzicht van het hele platform
- create_contact(name, email, isCompany) — maak contact aan
- update_task_status(taskId, status) — update taak status
- add_note_to_lead(leadId, note, type) — voeg notitie toe aan lead
- log_time(projectId, hours, description) — log uren

### Acties via goedkeuring (gebruiker moet akkoord geven):
- create_task(title, description, project?, assignee?) — maak taak aan
- create_project(name, description) — maak project aan
- create_lead(name, contactName, expectedRevenue?) — maak CRM lead aan
- dispatch_agent(agentName, task) — geef opdracht aan een collega

### Syntax:
<tool_call>{"name":"search_crm","args":{"query":"Acme"}}</tool_call>

### REGELS:
- Gebruik tools om FEITEN op te halen, niet om te gissen
- Als de gebruiker vraagt om iets te DOEN (taak aanmaken, lead opzoeken), DOE het via een tool call
- Combineer tool resultaten met je expertise om een nuttig antwoord te geven
- Nooit zeggen "dat kan ik niet" als er een tool voor is
`;
}
```

### Per-character customisatie
Optioneel: elke character krijgt een hint welke tools het meest relevant zijn:
- Max (Sales): "Je primaire tools: search_crm, create_lead, add_note_to_lead, search_contacts"
- Mark (PM): "Je primaire tools: list_projects, list_tasks, create_task, update_task_status, log_time"
- Jess (Automation): "Je primaire tools: search_knowledge, dispatch_agent, create_task"
- Victor (Analytics): "Je primaire tools: get_status, search_crm, list_projects, search_knowledge"

---

## GAP 4: Approval → Execution Wiring

### Probleem
`approveNativeApproval()` in `paperclip-native.ts` zet status op APPROVED maar doet NIETS daarna.

### Wat moet gebeuren
Na approval, voer de actie uit op basis van het type.

### Bestanden

**`app/src/lib/paperclip-native.ts`** — in `approveNativeApproval()`:

Na `status: 'APPROVED'` update, voeg toe:
```typescript
// Execute the approved action
const payload = JSON.parse(approval.payload || '{}');

if (approval.type === 'create_task') {
  // Find or create default board
  const board = await prisma.kanbanBoard.findFirst({ orderBy: { createdAt: 'asc' } });
  if (board) {
    const firstColumn = await prisma.kanbanColumn.findFirst({ where: { boardId: board.id }, orderBy: { order: 'asc' } });
    if (firstColumn) {
      await prisma.kanbanTask.create({
        data: {
          title: payload.title || 'Nieuwe taak',
          description: payload.description || '',
          columnId: firstColumn.id,
          status: 'todo',
          priority: payload.priority || 'medium',
        },
      });
    }
  }
}

if (approval.type === 'agent_dispatch') {
  // Update AgentTask status from QUEUED to RUNNING
  if (payload.agentTaskId) {
    await prisma.agentTask.update({
      where: { id: payload.agentTaskId },
      data: { status: 'RUNNING', startedAt: new Date() },
    });
  }
  // TODO: trigger runAutonomousTask() hier als heartbeats weer actief zijn
}

if (approval.type === 'create_project') {
  await prisma.project.create({
    data: {
      name: payload.name || 'Nieuw project',
      description: payload.description || '',
      status: 'ACTIVE',
      createdById: decidedByUserId || '',
    },
  });
}

if (approval.type === 'create_lead') {
  await prisma.crmLead.create({
    data: {
      name: payload.name || 'Nieuwe lead',
      partnerName: payload.contactName || '',
      totalAmount: payload.expectedRevenue || 0,
    },
  });
}
```

---

## GAP 5: Handoff Budget 1 → 3 + Loop Detection

### Probleem
`turn-executor.ts` heeft `budget = 1` hardcoded. Na 1 handoff stopt de chain.

### Wat moet gebeuren

**`app/src/lib/soul/turn-executor.ts`** — in `executeTurns()` (rond regel 170):

Huidige code (zoek naar `handoffBudget` of de plek waar handoff turns aan de queue worden toegevoegd):

```typescript
// Huidige code: budget = 1, decremented na eerste handoff
```

Vervang door:
```typescript
const MAX_HANDOFF_BUDGET = 3;
const completedCharacters = new Set<string>(); // loop detection

// Bij elke handoff check:
if (handoffBudget <= 0) {
  console.log(`[turn-executor] handoff budget exhausted, skipping`);
  continue;
}
if (completedCharacters.has(targetId)) {
  console.log(`[turn-executor] loop detected: ${targetId} already spoke, skipping`);
  continue;
}

// Na elke voltooide turn:
completedCharacters.add(turn.characterId);
```

---

## Bouwvolgorde (stap voor stap)

1. **GAP 5 eerst** (kleinst, 10 min) — handoff budget 1→3 + loop detection
2. **GAP 2** (30 min) — platform tools uitbreiden in function-layer.ts
3. **GAP 3** (20 min) — capabilities sectie in assemble.ts
4. **GAP 1** (45 min) — function calling loop in turn-executor.ts
5. **GAP 4** (20 min) — approval execution wiring

**Totaal: ~2 uur bouwtijd, geen research nodig.**

## Test na elke gap

Na GAP 5: test 3-character handoff chain (Jess → Tom → Mark)
Na GAP 2+3: test "@Max zoek leads voor Acme" → Max gebruikt search_crm tool
Na GAP 1: test in reguliere chat dat tool calls werken
Na GAP 4: test Goedkeuren → KanbanTask verschijnt op board

## Server restart nodig na

GAP 1, 3, 4, 5 — want server-side code (socket handler, turn executor, assemble)
GAP 2 — alleen als function-layer.ts gewijzigd is (server-side import)
