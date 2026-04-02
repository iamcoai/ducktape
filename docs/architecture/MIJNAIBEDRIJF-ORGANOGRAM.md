# mijnaibedrijf.nl — Volledige Architectuur Organogram

## Wat is het?

Een AI Native Workspace voor MKB ondernemers. Eén platform waar je met AI chat, projecten beheert, documenten opslaat, en een team van AI agents voor je laat werken — zonder enige technische kennis.

---

## Het Platform — 5 Lagen

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                          mijnaibedrijf.nl                                        │
│                                                                                  │
│  LAAG 1: WAT DE GEBRUIKER ZIET                                                  │
│  ┌────────────────────────────────────────────────────────────────────────────┐  │
│  │                                                                            │  │
│  │  Dashboard    AI Chat    Projecten    Documenten    AI Team    Beheer      │  │
│  │     │           │           │             │           │          │         │  │
│  │  Live stats  Praat met   Kanban /     Kennisbank   Autonome   Gebruikers  │  │
│  │  + agent     AI + zoek   Lijst /      + zoeken     agents     + rechten   │  │
│  │  activiteit  documenten  Timeline /   + versies    + doelen   + branding  │  │
│  │              + commands  Kalender     + scraping   + budget   + providers  │  │
│  │                                                    + routines             │  │
│  │  Goedkeuringen    Doelen    Routines    Uitbreidingen    ? Hulp           │  │
│  │  (admin)          (boom)    (schema)    (plugins)        (support AI)     │  │
│  │                                                                            │  │
│  └────────────────────────────────────────────────────────────────────────────┘  │
│                                                                                  │
│  LAAG 2: COMMAND & TOOL ENGINE                                                  │
│  ┌────────────────────────────────────────────────────────────────────────────┐  │
│  │                                                                            │  │
│  │  Command Registry (141 commands)         Tool Registry (184 tools)         │  │
│  │  ┌─────────────────────────────┐        ┌─────────────────────────────┐   │  │
│  │  │ /status  /agents  /cost     │        │ readFile    writeFile       │   │  │
│  │  │ /plan    /review  /tasks    │        │ editFile    bash            │   │  │
│  │  │ /commit  /branch  /diff     │        │ glob        grep            │   │  │
│  │  │ /mcp     /plugin  /install  │        │ AgentTool   forkSubagent   │   │  │
│  │  │ /compact /resume  /export   │        │ agentMemory planAgent      │   │  │
│  │  │ /model   /config  /help     │        │ verifyAgent exploreAgent   │   │  │
│  │  │ /permissions /doctor        │        │ webSearch   dbQuery        │   │  │
│  │  └─────────────────────────────┘        │ + MCP tools (dynamisch)    │   │  │
│  │  Bron: Claw-Code (141 commands)         └─────────────────────────────┘   │  │
│  │                                         Bron: Claw-Code (184 tools)       │  │
│  │                                                                            │  │
│  │  Hook Pipeline                    Session Compaction                       │  │
│  │  ┌──────────────────────┐        ┌──────────────────────────┐             │  │
│  │  │ PreToolUse:          │        │ Token budget per gesprek │             │  │
│  │  │  → permissionHook    │        │ Auto-summarize oud       │             │  │
│  │  │  → budgetHook        │        │ Behoud recente context   │             │  │
│  │  │  → auditHook         │        │ Lagere kosten            │             │  │
│  │  │ PostToolUse:         │        └──────────────────────────┘             │  │
│  │  │  → costHook          │        Bron: Claw-Code (compact.rs)             │  │
│  │  │  → customHooks       │                                                 │  │
│  │  └──────────────────────┘        Permission Policies                      │  │
│  │  Bron: Claw-Code (hooks.rs)      ┌──────────────────────────┐             │  │
│  │                                   │ Per tool: allow/deny/ask │             │  │
│  │                                   │ Per user role            │             │  │
│  │                                   │ Per agent                │             │  │
│  │                                   └──────────────────────────┘             │  │
│  │                                   Bron: Claw-Code (permissions.rs)        │  │
│  └────────────────────────────────────────────────────────────────────────────┘  │
│                                                                                  │
│  LAAG 3: AI PROVIDER ROUTING                                                    │
│  ┌────────────────────────────────────────────────────────────────────────────┐  │
│  │                                                                            │  │
│  │  40+ AI Providers                    3 Routing Paden                       │  │
│  │  ┌────────────────────────┐         ┌──────────────────────────────────┐  │  │
│  │  │ OpenAI   Anthropic     │         │ 1. OAuth Direct (Codex/Google)   │  │  │
│  │  │ Google   DeepSeek      │         │    → pi-ai streamSimple()       │  │  │
│  │  │ Mistral  xAI           │         │                                  │  │  │
│  │  │ Together Moonshot      │         │ 2. API Key Direct               │  │  │
│  │  │ HuggingFace Venice     │         │    → Vercel AI SDK streamText() │  │  │
│  │  │ OpenRouter + custom    │         │                                  │  │  │
│  │  └────────────────────────┘         │ 3. OpenRouter Fallback          │  │  │
│  │  Bron: OpenClaw (40+ providers)     │    → Budget + guardrails        │  │  │
│  │                                      └──────────────────────────────────┘  │  │
│  │  Multi-credential fallback met cooldown + exponential backoff             │  │
│  │  Bron: OpenClaw (auth-profiles.ts)                                        │  │
│  └────────────────────────────────────────────────────────────────────────────┘  │
│                                                                                  │
│  LAAG 4: TWEE EXECUTIE PADEN                                                    │
│  ┌──────────────────────────────┐  ┌──────────────────────────────────────────┐  │
│  │                              │  │                                          │  │
│  │  ADMIN CHAT DAEMON           │  │  PAPERCLIP AGENT ORCHESTRATIE            │  │
│  │  (CoCreatie CLI :18800)      │  │  (Heartbeat + Goals + Approvals)         │  │
│  │                              │  │                                          │  │
│  │  Admin typt in browser:      │  │  Agents werken AUTONOOM op schema:      │  │
│  │  "fix de homepage"           │  │                                          │  │
│  │  "/status"                   │  │  CEO Agent                              │  │
│  │  "/agents"                   │  │  ├── Marketing Agent (elke 2 uur)       │  │
│  │  "/cost"                     │  │  ├── Support Agent (elke 15 min)        │  │
│  │                              │  │  ├── Research Agent (dagelijks)          │  │
│  │  → Command Registry          │  │  └── QA Agent (bij elke change)         │  │
│  │  → Tool Registry             │  │                                          │  │
│  │  → Hook Pipeline             │  │  Heartbeat → checkout task → execute    │  │
│  │  → pi-ai streaming           │  │  → cost tracking → budget check         │  │
│  │  → Socket.IO naar browser    │  │  → knowledge injection → memory save    │  │
│  │                              │  │  → kanban sync → notification            │  │
│  │  8 core tools + 184 registry │  │  → approval gate als nodig              │  │
│  │  141 slash commands          │  │                                          │  │
│  │  Platform context inject     │  │  Goal hiërarchie:                       │  │
│  │                              │  │  Bedrijf → Afdeling → Team → Taak       │  │
│  │  Bron: OpenClaw (daemon)     │  │                                          │  │
│  │  + Claw-Code (commands)      │  │  Bron: Paperclip (heartbeat, goals,     │  │
│  │                              │  │  approvals, budgets, routines)           │  │
│  └──────────────────────────────┘  └──────────────────────────────────────────┘  │
│                                                                                  │
│  LAAG 5: DATA + PLUGINS + MCP                                                   │
│  ┌────────────────────────────────────────────────────────────────────────────┐  │
│  │                                                                            │  │
│  │  Database (47 modellen)          Plugin Ecosystem                          │  │
│  │  ┌──────────────────────┐       ┌───────────────────────────────────────┐ │  │
│  │  │ User, ChatSession,   │       │ Builtin: kosten tracker, audit,      │ │  │
│  │  │ Message, ChatFolder, │       │          permissions, knowledge sync  │ │  │
│  │  │ Agent, AgentTask,    │       │                                       │ │  │
│  │  │ AgentMemory,         │       │ Bundled: via platform updates         │ │  │
│  │  │ KnowledgeFile,       │       │                                       │ │  │
│  │  │ DocumentVersion,     │       │ Extern: MKB installeert zelf          │ │  │
│  │  │ Project, KanbanTask, │       │         via "Uitbreidingen" pagina    │ │  │
│  │  │ Department,          │       │                                       │ │  │
│  │  │ Goal, Approval,      │       │ Plugin manifest: tools + hooks +      │ │  │
│  │  │ CostEvent, Routine,  │       │ permissions + lifecycle               │ │  │
│  │  │ HeartbeatRun,        │       └───────────────────────────────────────┘ │  │
│  │  │ BudgetPolicy,        │       Bron: Claw-Code (plugins/lib.rs)         │  │
│  │  │ WakeupRequest,       │                                                 │  │
│  │  │ Notification,        │       MCP Koppelingen                           │  │
│  │  │ AccessGrant,         │       ┌───────────────────────────────────────┐ │  │
│  │  │ ProviderConnection,  │       │ Google Agenda, Email, Slack, etc.     │ │  │
│  │  │ BrandConfig,         │       │                                       │ │  │
│  │  │ ModelConfig,         │       │ Stdio transport (lokaal)              │ │  │
│  │  │ UsageLog, ...        │       │ Remote transport (extern)             │ │  │
│  │  └──────────────────────┘       │ Auto tool discovery                   │ │  │
│  │  SQLite (dev)                    │ OAuth support                         │ │  │
│  │  PostgreSQL (productie)          └───────────────────────────────────────┘ │  │
│  │  AES-256-GCM encrypted          Bron: Claw-Code (mcp.rs, mcp_stdio.rs)   │  │
│  │  Bron: Context-Hub (search)                                               │  │
│  │  + Paperclip (orchestratie)                                               │  │
│  └────────────────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────────────┘
```

---

## 7 Reference Repos — Wat elk bijdraagt

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                                                                                  │
│                    VAN OPEN-SOURCE REPOS → NAAR PLATFORM                        │
│                                                                                  │
│  ┌───────────────┐                                                               │
│  │               │──► Provider auth (OAuth, token refresh, 40+ providers)        │
│  │   OPENCLAW    │──► Credential chain (multi-key fallback + cooldown)           │
│  │               │──► Pi-ai streaming (streamSimple, model config)               │
│  │   Gateway &   │──► Admin Chat daemon (Socket.IO protocol, tool loop)          │
│  │   Streaming   │──► Model discovery + registry                                 │
│  │               │                                                               │
│  └───────────────┘                                                               │
│         │                                                                        │
│  ┌───────────────┐                                                               │
│  │               │──► Chat sidebar (folders, tags, pin, archive, search)         │
│  │  OPEN-WEBUI   │──► Session management (share, clone, export, import)          │
│  │               │──► Team management + user roles                               │
│  │   Chat UI &   │──► Model toewijzing per user                                  │
│  │   Teams       │──► @document mention + RAG injection                          │
│  │               │                                                               │
│  └───────────────┘                                                               │
│         │                                                                        │
│  ┌───────────────┐                                                               │
│  │               │──► Knowledge base structuur (file tree + categories)           │
│  │ CONTEXT-HUB   │──► BM25 search (keywords 4x, tags 3x, name 2x, abstract 1x) │
│  │               │──► Document processing (abstract, keywords, category)         │
│  │  Knowledge &  │──► Audit trail (DocumentVersion + AuditLog)                   │
│  │  Search       │──► Smart tagging bij website scraping                         │
│  │               │                                                               │
│  └───────────────┘                                                               │
│         │                                                                        │
│  ┌───────────────┐                                                               │
│  │               │──► Agent harness + lifecycle (IDLE→RUNNING→DONE)              │
│  │  OPENVIKING   │──► Orchestrator → specialist delegatie ([DELEGATE:id])        │
│  │               │──► Task queue (QUEUED→RUNNING→SUCCEEDED/FAILED)               │
│  │  Agents &     │──► Agent tool definitie + knowledge injection                 │
│  │  Orchestratie │──► Agent context database                                     │
│  │               │                                                               │
│  └───────────────┘                                                               │
│         │                                                                        │
│  ┌───────────────┐                                                               │
│  │               │──► Real-time Socket.IO patterns                               │
│  │    COWORK     │──► Workspace sharing (AccessGrant model)                      │
│  │               │──► Team activity feeds                                        │
│  │  Real-time    │                                                               │
│  └───────────────┘                                                               │
│         │                                                                        │
│  ┌───────────────┐                                                               │
│  │               │──► Agent org chart (reportsTo hiërarchie)                     │
│  │  PAPERCLIP    │──► Heartbeat scheduling (cron-based autonome executie)        │
│  │               │──► Budget per agent (maandlimiet + hard stop)                 │
│  │  Autonome     │──► Atomic task checkout (voorkomt dubbel werk)                │
│  │  Orchestratie │──► Goal ancestry (Bedrijf→Afdeling→Team→Taak)                │
│  │               │──► Approval gates (mens keurt goed)                           │
│  │               │──► Routines (terugkerende taken met cron)                     │
│  │               │──► Cost events (per token, per model, per agent)              │
│  │               │──► Session persistence (agent hervat context)                 │
│  │               │──► Request coalescing (voorkomt dubbele runs)                 │
│  └───────────────┘                                                               │
│         │                                                                        │
│  ┌───────────────┐                                                               │
│  │               │──► 141 slash commands (/status, /agents, /cost, /plan, ...)   │
│  │  CLAW-CODE    │──► 184 tools (agents, memory, subagents, verification, ...)   │
│  │               │──► Plugin ecosystem (manifest, marketplace, lifecycle)         │
│  │  Commands,    │──► MCP protocol (externe tool koppelingen)                    │
│  │  Tools,       │──► Hook pipeline (PreToolUse/PostToolUse)                     │
│  │  Plugins      │──► Session compaction (token budget, auto-summarize)           │
│  │               │──► Agent memory (persistent across sessies)                   │
│  │               │──► Permission policies (per-tool allow/deny/ask)              │
│  └───────────────┘                                                               │
│                                                                                  │
└─────────────────────────────────────────────────────────────────────────────────┘
```

---

## User Flows — Hoe een MKB ondernemer het platform gebruikt

### Flow 1: Eerste keer — Onboarding

```
Ondernemer opent mijnaibedrijf.nl
    │
    ▼
Stap 1: Account aanmaken (naam, email, wachtwoord)
    │
    ▼
Stap 2: AI Provider kiezen
    ├── "Inloggen met OpenAI" (OAuth — gratis met bestaand account)
    ├── "Inloggen met Google" (OAuth)
    ├── "API key invoeren" (Anthropic, OpenRouter)
    │
    ▼
Stap 3: Team instellen (optioneel)
    └── OpenRouter key voor medewerkers
    │
    ▼
Stap 4: Website scannen
    ├── URL invoeren → Playwright scant alle pagina's
    ├── Live voortgang zichtbaar
    └── Automatisch kennisbank aangemaakt met categorieën
    │
    ▼
Stap 5: Klaar → Dashboard
    └── "Welkom! Je AI werkruimte is klaar."
```

### Flow 2: Dagelijks — Chat met AI

```
Ondernemer opent Chat
    │
    ├── Kiest model (dropdown: GPT-4o, Claude, Gemini, etc.)
    ├── Typt vraag: "Schrijf een offerte voor klant X"
    │
    ├── Typt @: document mention popup → selecteer bedrijfsdocument
    │   └── AI leest document mee als context (BM25 search, top 5 docs)
    │
    ├── AI antwoordt met streaming (woord voor woord)
    │   ├── Markdown rendering + code highlighting
    │   └── Als complex → delegeert naar specialist agent
    │
    ├── Ondernemer kan:
    │   ├── Bericht bewerken en opnieuw sturen
    │   ├── Antwoord opnieuw genereren
    │   ├── Kopiëren naar klembord
    │   └── Chat organiseren in mappen + tags
    │
    └── Session compaction: lange gesprekken worden automatisch samengevat
        (lagere kosten, snellere antwoorden)
```

### Flow 3: Projecten beheren

```
Ondernemer opent Projecten
    │
    ├── Kiest project (bijv. "Marketing Q2")
    │
    ├── 4 weergaven:
    │   ├── Bord    → sleep taken tussen kolommen (Kanban)
    │   ├── Lijst   → sorteerbare tabel met filters
    │   ├── Tijdlijn → horizontale balken (Gantt)
    │   └── Kalender → taken op de juiste dag
    │
    ├── Klikt op taak → detail paneel opent:
    │   ├── Beschrijving bewerken
    │   ├── Checklist afvinken
    │   ├── Comments plaatsen
    │   ├── "AI Agent inzetten" → agent werkt aan taak
    │   └── Agent resultaat goedkeuren of afwijzen
    │
    └── Taken genummerd: MKT-1, MKT-2, HR-1 (per afdeling)
```

### Flow 4: AI Team (autonome agents)

```
Ondernemer opent AI Team
    │
    ├── Ziet org chart:
    │   CEO Agent
    │   ├── Marketing Agent (actief, 3 taken afgerond)
    │   ├── Support Agent (actief, 12 tickets beantwoord)
    │   └── Research Agent (pauze — budget bereikt)
    │
    ├── Per agent:
    │   ├── Aan/uit schakelaar (heartbeat toggle)
    │   ├── Interval instellen ("elke 2 uur")
    │   ├── Maandbudget (€5,00)
    │   ├── Kosten deze maand (€1,20)
    │   ├── Geheugen bekijken (wat weet de agent)
    │   └── Handmatig starten
    │
    ├── Doelen pagina:
    │   Bedrijf: "Omzet verhogen Q2"
    │   └── Marketing: "Content strategie uitvoeren"
    │       └── Agent taak: "Blog schrijven over [onderwerp]"
    │
    └── Goedkeuringen:
        Agent vraagt: "Mag ik een nieuwe agent aanmaken?"
        Ondernemer: [Goedkeuren] of [Afwijzen]
```

### Flow 5: Admin Chat (voor de beheerder)

```
Beheerder opent Chat → toggle naar "CoCreatie"
    │
    ├── /status
    │   → "5 agents actief, 12 taken afgerond, kosten €3.42"
    │
    ├── /agents
    │   → "Marketing: actief, Support: actief, Research: pauze"
    │
    ├── /cost
    │   → "Marketing €1.20, Support €0.89, Totaal €3.42"
    │
    ├── /plugin list
    │   → "Google Agenda: actief, Slack: niet actief"
    │
    ├── /mcp
    │   → "Google Agenda: verbonden (3 tools), Email: verbonden (2 tools)"
    │
    ├── "Fix de contact pagina"
    │   → AI leest bestanden, schrijft code, test, rapporteert
    │
    └── /compact
        → "Gesprek samengevat, 2400 tokens bespaard"
```

### Flow 6: Hulp nodig?

```
Ondernemer klikt ? (floating button, elke pagina)
    │
    ▼
Support Chat drawer opent (rechterkant)
    │
    ├── Suggesties: "Hoe maak ik een project aan?"
    │               "Wat zijn AI agenten?"
    │               "Hoe voeg ik een document toe?"
    │
    ├── Ondernemer typt vraag
    │
    ├── AI beantwoordt op basis van platform kennisbank
    │   (ALLEEN uit eigen documentatie, geen hallucinatie)
    │   Simpel Nederlands (B1), geen jargon
    │
    └── Chat geschiedenis in browser opgeslagen
```

---

## Wat elk systeem voor de MKB ondernemer betekent

| Technisch systeem | Wat de ondernemer ziet | Bron |
|---|---|---|
| Paperclip Heartbeat | "Mijn AI agents werken automatisch" | Paperclip |
| Paperclip Goals | "Doelen" pagina met bedrijf→afdeling→taak boom | Paperclip |
| Paperclip Approvals | "Goedkeuringen" — AI vraagt toestemming | Paperclip |
| Paperclip Budgets | "Maandbudget per agent" met voortgangsbalk | Paperclip |
| Claw-Code Commands | /status, /cost, /agents in admin chat | Claw-Code |
| Claw-Code Tools | Agents kunnen 184 dingen doen (bestanden, code, zoeken, etc.) | Claw-Code |
| Claw-Code Plugins | "Uitbreidingen" — zelf extra tools installeren | Claw-Code |
| Claw-Code MCP | "Externe Koppelingen" — Google Agenda, Slack, etc. | Claw-Code |
| Claw-Code Hooks | Automatische kostenregistratie + beveiligingscontrole | Claw-Code |
| Claw-Code Compaction | Langere gesprekken voor minder geld | Claw-Code |
| OpenClaw Routing | 40+ AI modellen, automatische fallback | OpenClaw |
| Open-WebUI Chat | Mappen, tags, zoeken, delen, archiveren | Open-WebUI |
| Context-Hub Search | Documenten zoeken op inhoud, niet alleen titel | Context-Hub |
| OpenViking Agents | AI die taken voor je uitvoert | OpenViking |
| Cowork Real-time | Live updates zonder pagina te herladen | Cowork |

---

## Technische Stack

| Laag | Technologie | Waarvoor |
|------|------------|----------|
| Frontend | Next.js 15, React 19, Tailwind CSS v4, ShadCN/UI | Alle pagina's |
| State | Zustand + TanStack Query | Client + server state |
| AI | Vercel AI SDK + pi-ai + OpenRouter | 40+ AI providers |
| Auth | NextAuth v5 (JWT, RBAC) | Login + rechten |
| Database | Prisma (SQLite dev / PostgreSQL prod), 47 modellen | Alle data |
| Encryption | AES-256-GCM | API keys + tokens |
| Real-time | Socket.IO | Admin Chat daemon |
| Scraping | Playwright + Chromium | Website scannen |
| Orchestratie | Paperclip (heartbeat, goals, approvals) | AI agent teams |
| Commands | Claw-Code (141 commands, 184 tools) | Admin besturing |
| Plugins | Claw-Code (manifest, marketplace, hooks) | Uitbreidingen |
| MCP | Claw-Code (stdio/remote transport) | Externe koppelingen |
| Process | PM2 (auto-restart, logs) | Productie server |
| Container | Docker (multi-stage, standalone) | Deployment |
| Quality | gstack (qa, review, health, ship) | Code kwaliteit |

---

## De Belofte

**Voor de MKB ondernemer:**

> "Je hebt een AI werkruimte waar je met AI chat, projecten beheert,
> bedrijfsdocumenten opslaat, en een team van AI agents voor je laat
> werken — 24/7, binnen budget, met jouw goedkeuring.
>
> Geen code nodig. Geen technische kennis nodig.
> Open je browser, log in, en je AI bedrijf draait."
