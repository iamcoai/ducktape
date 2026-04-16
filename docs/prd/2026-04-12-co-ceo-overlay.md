# PRD: Co-CEO Overlay — Alex als Orchestrator

## Visie

De Co-CEO Overlay is de **primaire interface** tussen de gebruiker en het AI Native bedrijf. Alex (of Linn) is niet alleen een chatbot — hij is de **orchestrator** die het hele platform aanstuurt. De gebruiker praat met Alex; Alex bestuurt de 12 AI medewerkers, beheert taken, bewaakt budgetten, en begeleidt de gebruiker door het platform.

Dit is de kern van COCREATORS: je hebt een AI Co-Founder die je bedrijf runt.

## Huidige Staat (gebouwd)

- Floating panel dat van rechts inschuift
- Alex's avatar icon in de header (klik = toggle)
- Page-aware intro messages per pagina
- First-visit detectie (localStorage)
- Spotlight tour systeem (UI element highlighting)
- Chat input met placeholder responses
- Quick action buttons per pagina
- Fortnite-style design (clip-path, gradients, glow)

## Wat er gebouwd moet worden

### 1. Echte AI Chat via Socket.IO

**Doel**: Alex praat terug met zijn volledige Soul System persoonlijkheid, workspace kennis, en pagina-context.

**Hoe het werkt**:
- De Overlay maakt een **dedicated ChatSession** aan: `overlay-{userId}` (1 session per user, persistent)
- Team is `['alex']` only — dit is een 1-op-1 gesprek met de Co-CEO
- User messages gaan via `socket.emit('chat:message', { sessionId, content, userId })`
- Alex's response komt via `socket.on('chat:message:new')` met streaming via `chat:response` chunks
- De Soul System assembleert Alex's system prompt met:
  - Volledige Alex character identity (CV, persoonlijkheid, frameworks)
  - UserContext (naam, rol, doelen, communicatiestijl)
  - CompanyContext (bedrijfsnaam, branche, producten, tone of voice)
  - **PageContext** (nieuw): welke pagina de gebruiker bekijkt + relevante data van die pagina

**PageContext injectie** (nieuw systeem):
```
Je bent nu in de Overlay op pagina: /crm
De gebruiker ziet: 3 leads in de pipeline, waarvan 1 in "Offerte" fase.
Pipeline waarde: EUR 45.000. Geen leads deze week toegevoegd.
```

Dit vereist een nieuwe helper: `buildPageContext(pathname: string, userId: string): Promise<string>` die per pagina de relevante stats ophaalt en als tekst serialiseert.

**Bestanden**:
- Modify: `app/src/components/co-ceo/CoCeoProvider.tsx` — Socket.IO connectie, dedicated session
- Modify: `app/src/components/co-ceo/CoCeoOverlay.tsx` — streaming response rendering
- Create: `app/src/lib/co-ceo/page-context.ts` — per-page data fetcher
- Modify: `app/src/lib/socket/server.ts` — herken overlay-sessies, injecteer PageContext in Alex's prompt

### 2. Agent Orchestratie via Chat Commands

**Doel**: Alex kan de AI medewerkers aansturen vanuit het gesprek.

**Commands die Alex herkent en uitvoert**:

| Commando | Actie | API |
|----------|-------|-----|
| "Zet Max op deze lead" | Maakt AgentTask voor Max met CRM context | `POST /api/agents/{maxId}/execute` |
| "Laat Sanne een groeiplan maken" | Dispatcht Sanne met prompt | `POST /api/agents/{sanneId}/execute` |
| "Wat doet Kevin nu?" | Haalt Kevin's actieve taken op | `GET /api/tasks?agentId={kevinId}&status=RUNNING` |
| "Maak een taak voor [beschrijving]" | Maakt KanbanTask | `POST /api/kanban/tasks` |
| "Zoek in de kennisbank naar [query]" | Doorzoekt KB | `queryKnowledgeForAgent(query)` |
| "Wat is de status van project X?" | Haalt project data op | `GET /api/projects?search=X` |
| "Pauzeer alle agents" | Pauzeert heartbeats | `PATCH /api/agents/{id}` per agent |

**Hoe dit werkt**:
- Alex's system prompt bevat een **tool definities sectie** die beschrijft welke acties hij kan uitvoeren
- De Vercel AI SDK `streamText` wordt aangeroepen met `tools` parameter
- Alex genereert tool calls → de server voert ze uit → resultaat terug in het gesprek
- De gebruiker ziet Alex's natuurlijke taal response + een actie-bevestiging ("Ik heb Max op de lead gezet. Hij begint nu.")

**Bestanden**:
- Create: `app/src/lib/co-ceo/tools.ts` — Tool definities voor Alex (agent dispatch, task create, knowledge search, etc.)
- Modify: `app/src/lib/socket/server.ts` — tool execution loop voor overlay sessies

### 3. Workspace State Awareness

**Doel**: Alex weet altijd wat er in het platform gebeurt en kan proactief rapporteren.

**Data die Alex kent** (geladen bij overlay open + gepolled elke 30s):

| Data | Bron | Doel |
|------|------|------|
| Agent roster + status | `GET /api/paperclip/agents` | "Je hebt 13 agents, 2 actief, 11 idle" |
| Actieve taken | `GET /api/tasks?status=RUNNING` | "Kevin werkt aan taak X" |
| Pending approvals | `GET /api/paperclip/approvals` | "Er wachten 2 goedkeuringen op je" |
| CRM pipeline | `GET /api/crm` | "3 leads, EUR 45K pipeline waarde" |
| Recente activiteit | `GET /api/activity` | "Sanne heeft gisteren 3 campagnes geanalyseerd" |
| Projecten status | `GET /api/projects` | "5 projecten actief, 1 on hold" |
| Ongelezen notificaties | `GET /api/notifications/unread-count` | Badge op overlay icon |
| Budget status | `GET /api/paperclip/stats` | "EUR 0 van EUR 500 budget gebruikt" |

**Dit wordt de `WorkspaceSnapshot`**:
```typescript
interface WorkspaceSnapshot {
  agents: { total: number; running: number; idle: number; paused: number };
  tasks: { inProgress: number; open: number; completed: number };
  approvals: { pending: number };
  crm: { leads: number; pipelineValue: number; wonThisMonth: number };
  projects: { active: number; onHold: number };
  notifications: { unread: number };
  budget: { spent: number; limit: number; percent: number };
  recentActivity: { agent: string; action: string; time: string }[];
}
```

Alex's system prompt krijgt deze snapshot als context, zodat hij altijd up-to-date kan antwoorden.

**Bestanden**:
- Create: `app/src/lib/co-ceo/workspace-snapshot.ts` — fetch + serialize alle workspace data
- Modify: `app/src/components/co-ceo/CoCeoProvider.tsx` — poll workspace data, provide via context

### 4. Navigatie Commands

**Doel**: Alex kan de gebruiker naar de juiste pagina brengen.

**Hoe**:
- Alex's tools bevatten een `navigate` tool: `{ name: 'navigate', parameters: { path: string } }`
- Wanneer Alex zegt "Laat me je de CRM laten zien", genereert hij een `navigate({ path: '/crm' })` tool call
- De client-side handler roept `router.push(path)` aan
- Alex kan ook de Spotlight triggeren: `{ name: 'highlight', parameters: { selector: string, message: string } }`

**Bestanden**:
- Modify: `app/src/lib/co-ceo/tools.ts` — navigate + highlight tool definities
- Modify: `app/src/components/co-ceo/CoCeoProvider.tsx` — tool result handlers (router.push, spotlight trigger)

### 5. Proactieve Alerts

**Doel**: Alex meldt zich wanneer er iets belangrijks gebeurt, zonder dat de gebruiker vraagt.

**Triggers**:
- Agent taak afgerond → Alex: "Kevin heeft taak X afgerond. Wil je het resultaat zien?"
- Approval nodig → Alex: "Er wacht een goedkeuring op je voor [beschrijving]"
- Budget drempel bereikt (80%) → Alex: "Let op: 80% van het maandbudget is gebruikt"
- Nieuwe CRM lead (als webhook/polling detecteert) → Alex: "Er is een nieuwe lead binnengekomen: [naam]"
- Agent error → Alex: "Jess heeft een fout gemaakt bij taak Y. Wil je dat ik het opnieuw probeer?"

**Hoe**:
- De overlay pollt `GET /api/notifications/unread-count` elke 30s (al bestaand in header)
- Bij nieuwe notificaties: de overlay icon krijgt een pulse badge
- Bij klik op de overlay: Alex's eerste bericht noemt de alerts
- Optioneel: WebSocket event `notification:new` voor real-time (later)

**Bestanden**:
- Modify: `app/src/components/co-ceo/CoCeoProvider.tsx` — notification polling + alert state
- Modify: `app/src/components/co-ceo/CoCeoOverlay.tsx` — alert badge + proactief bericht

### 6. Onboarding Wizard via Alex

**Doel**: Nieuwe gebruikers worden door Alex begeleid door het platform.

**Flow**:
1. Eerste login → Alex opent automatisch: "Welkom! Ik ben Alex, je AI Co-Founder. Laat me je rondleiden."
2. Stap 1: "Dit is je team" → Spotlight op sidebar "AI Assistenten" → klik → agents pagina
3. Stap 2: "Upload je eerste document" → Spotlight op sidebar "Kennisbank" → klik → knowledge pagina
4. Stap 3: "Start je eerste gesprek" → Spotlight op sidebar "AI Chat" → klik → chat pagina
5. Stap 4: "Bekijk je projecten" → Spotlight op sidebar "Projecten"
6. Compleet: Alex: "Je workspace is klaar. Ik ben hier als je me nodig hebt."

**Tracking**: `localStorage` key `cocreators-onboarding-complete: boolean` + per-stap completion

**Bestanden**:
- Create: `app/src/lib/co-ceo/onboarding-flow.ts` — stappen definitie + state
- Modify: `app/src/components/co-ceo/CoCeoProvider.tsx` — onboarding flow state + step progression

### 7. Command Palette (Slash Commands)

**Doel**: Power users kunnen snel acties uitvoeren via de chat input.

**Commands**:
| Command | Actie |
|---------|-------|
| `/status` | Alex geeft workspace overzicht |
| `/taak [beschrijving]` | Maak een nieuwe taak |
| `/agent [naam] [opdracht]` | Dispatch specifieke agent |
| `/zoek [query]` | Doorzoek kennisbank |
| `/project [naam]` | Navigeer naar project |
| `/lead [naam]` | Navigeer naar CRM lead |
| `/help` | Toon beschikbare commands |

**Hoe**:
- Input begint met `/` → parse als command
- Command wordt vertaald naar tool call of directe API actie
- Resultaat wordt als Alex's bericht getoond

**Bestanden**:
- Create: `app/src/lib/co-ceo/commands.ts` — command parser + executors
- Modify: `app/src/components/co-ceo/CoCeoOverlay.tsx` — command detectie in input handler

## Integratie Architectuur

```
┌─────────────────────────────────────────────────────────┐
│                    USER (Browser)                         │
│                                                           │
│  ┌──────────┐    ┌──────────────────────────────────┐    │
│  │ Overlay   │◄──►│ CoCeoProvider (React Context)    │    │
│  │ Panel     │    │                                  │    │
│  │ - Chat    │    │ State:                           │    │
│  │ - Actions │    │ - messages[]                     │    │
│  │ - Alerts  │    │ - workspaceSnapshot              │    │
│  │ - Spots   │    │ - pageContext                    │    │
│  └──────────┘    │ - onboardingStep                  │    │
│                  │ - alerts[]                         │    │
│                  └──────────┬───────────────────────┘    │
│                             │                             │
│                    Socket.IO│Connection                   │
│                             │                             │
└─────────────────────────────┼─────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────┐
│                    SERVER (Node.js)                       │
│                                                           │
│  ┌──────────────────────────────────────────────────┐    │
│  │ Socket Handler: registerChatHandlers(io)          │    │
│  │                                                    │    │
│  │ Overlay Session Detection:                        │    │
│  │ - sessionId starts with "overlay-" → special mode │    │
│  │ - Team locked to ['alex'] only                    │    │
│  │ - System prompt includes:                         │    │
│  │   1. Alex Soul Template (character.md)            │    │
│  │   2. UserContext (naam, rol, doelen)               │    │
│  │   3. CompanyContext (bedrijf, branche)             │    │
│  │   4. PageContext (huidige pagina + data)           │    │
│  │   5. WorkspaceSnapshot (agents, taken, budget)    │    │
│  │   6. Tool definitions (dispatch, navigate, etc.)  │    │
│  │                                                    │    │
│  │ Tool Execution Loop:                              │    │
│  │ - Alex generates tool call → execute → result     │    │
│  │ - dispatch_agent → POST /api/agents/{id}/execute  │    │
│  │ - create_task → POST /api/kanban/tasks            │    │
│  │ - search_knowledge → queryKnowledgeForAgent()     │    │
│  │ - navigate → emit 'overlay:navigate' to client    │    │
│  │ - highlight → emit 'overlay:spotlight' to client  │    │
│  │ - get_status → fetch workspace snapshot           │    │
│  └──────────────────────────────────────────────────┘    │
│                                                           │
│  ┌──────────────────┐  ┌──────────────────────────┐     │
│  │ Soul System       │  │ Provider Routing          │     │
│  │ - assemble.ts     │  │ - getModelForUser()       │     │
│  │ - turn-executor   │  │ - anthropic/claude-sonnet │     │
│  └──────────────────┘  └──────────────────────────┘     │
│                                                           │
│  ┌──────────────────────────────────────────────────┐    │
│  │ Data Layer (Prisma)                               │    │
│  │ - ChatSession (overlay-{userId})                  │    │
│  │ - Message (overlay chat history)                  │    │
│  │ - Agent, AgentTask, KanbanTask                    │    │
│  │ - CrmLead, Project, Invoice, SaleOrder            │    │
│  │ - KnowledgeFile, Notification                     │    │
│  └──────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────┘
```

## Prioritering

| # | Feature | Impact | Complexiteit |
|---|---------|--------|-------------|
| 1 | **Echte AI Chat** (Socket.IO + Soul) | Kritiek — maakt Alex levend | Medium |
| 2 | **Workspace Snapshot** | Hoog — Alex weet wat er speelt | Laag |
| 3 | **Agent Orchestratie** (tool calls) | Hoog — Alex kan handelen | Hoog |
| 4 | **Navigatie Commands** | Medium — betere UX | Laag |
| 5 | **Proactieve Alerts** | Medium — Alex is proactief | Medium |
| 6 | **Onboarding Wizard** | Hoog voor nieuwe users | Medium |
| 7 | **Command Palette** | Nice-to-have voor power users | Laag |

## Bouwvolgorde

**Fase 1: Alex Praat Terug** (feature 1 + 2)
- Dedicated overlay ChatSession aanmaken
- Socket.IO connectie in CoCeoProvider
- PageContext builder per pagina
- WorkspaceSnapshot loader
- Alex's system prompt uitbreiden met page + workspace context
- Streaming responses in de overlay

**Fase 2: Alex Handelt** (feature 3 + 4)
- Tool definities voor agent dispatch, task creation, knowledge search, navigate, highlight
- Tool execution loop in de socket handler
- Client-side tool result handlers (navigate, spotlight)
- Actie-bevestigingen in de chat

**Fase 3: Alex Is Proactief** (feature 5 + 6)
- Notification polling + alert state
- Onboarding flow definities + step tracking
- Proactief bericht bij nieuwe alerts

**Fase 4: Power User** (feature 7)
- Slash command parser
- Command-to-tool mapping
- Help command

## Niet in scope

- Linn als alternatieve Co-CEO (later, wanneer founder keuze persistent is)
- Voice input/output (later)
- Multi-user overlay (elke user heeft zijn eigen overlay sessie)
- Overlay op mobiel (later — desktop first)

## Acceptatiecriteria

1. Alex reageert op elke vraag met zijn Soul System persoonlijkheid
2. Alex weet op welke pagina de gebruiker is en kan er inhoudelijk over praten
3. Alex kan agents aansturen ("Zet Max op deze lead" → taak wordt aangemaakt)
4. Alex kan de gebruiker navigeren ("Laat me de CRM zien" → pagina opent)
5. Alex kan UI elementen highlighten ("Dit is waar je leads beheert" → spotlight op CRM)
6. Alex meldt zich proactief bij belangrijke events (taak klaar, approval nodig)
7. Nieuwe gebruikers worden door Alex begeleid door het platform
8. Alle interacties zijn in het Nederlands met Alex's persoonlijkheid (rustig, zelfverzekerd, recht door zee)
