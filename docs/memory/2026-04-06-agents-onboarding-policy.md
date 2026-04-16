# Memory — 2026-04-06 — Agents, Onboarding, Policy

## TL;DR

Als een nieuw gesprek begint met `continue`, dan is dit de context:

- COCREATORS is het product; donor repos zijn alleen donorcode en referentie
- de repo is een merge van business stack, workspace stack, agent/orchestration stack en admin/runtime stack
- de primaire architectuurvolgorde blijft: actor core -> workspace flows -> business flows -> deeper automation/policies
- `/agents` is nu de centrale source of truth voor agentbeheer
- onboarding is nu een activatie-/aanbevelllaag bovenop `/agents`
- agents hebben nu preset types, richer config, reporting line, runtimekeuze en aan/uit status
- aanbevolen bedrijfs-agents worden in `/agents` branch-aware getoond
- onboarding toont nu zichtbaar welke agents worden voorgesteld, waarom, welke knowledge ze gebruiken en wat ze wel/niet mogen
- preset-agent policies worden nu persistent opgeslagen in `Agent.tools` metadata
- de volgende echte stap is: **policy editor in `/agents`** bouwen

## Context

We hebben de agentlaag van COCREATORS hard rechtgetrokken.

De kernarchitectuur is nu:
- COCREATORS is de container/workspace, niet een skin op een donor repo
- donor repos zijn alleen bronnen voor bewezen logica, flows, UI-patronen en runtime-mechanieken
- `User` = primaire platformidentiteit
- `Employee` = interne operationele actor
- `Contact` = externe business-entiteit
- `Agent` = niet-menselijke actor
- `/agents` is de centrale source of truth voor agents
- onboarding is een activatie- en aanbevelingslaag bovenop `/agents`
- agent presets, aanbevolen agents en actieve agents moeten dezelfde waarheid gebruiken

Belangrijke productregel:
- onboarding mag geen parallel agentsysteem meer hebben
- `/agents` moet altijd de leidende pagina blijven

Belangrijke architectuurregel:
- policy, knowledge-scope en allowed tools moeten uit dezelfde metadata gelezen worden in UI en runtime

## Repo-overzicht

De repo bestaat feitelijk uit twee grote runtimeblokken:

- `app/`
  - Next.js 15 product-app
  - App Router
  - Prisma datamodel
  - frontend modules, API-routes en integratielogica
- `cocreatie-cli/`
  - aparte admin daemon / admin chat runtime
  - Socket.IO server
  - tooling- en runtimepad voor admin-operaties

Daarnaast zijn lokaal meerdere donor-repo's aanwezig als referentiebron:

- `odoo-reference/`
- `paperclip-reference/`
- `cowork-reference/`
- `claw-code-main/`
- `.gstack/`

Belangrijke feitelijke omvang van de huidige productrepo:

- 89 Prisma modellen
- 180 API route handlers
- 27 page entrypoints
- 46 component files
- 60 lib modules

## Belangrijkste subsystemen

Wat er nu aantoonbaar in COCREATORS zit:

- AI Chat + Admin Chat
- knowledge base + documentverwerking
- actors: users, employees, contacts, agents
- projects + kanban
- approvals + routines + heartbeat infrastructure
- CRM + contacts + sales + invoices
- inventory + calendar + employees
- website / webshop
- manufacturing + POS + fleet
- modules / plugins / MCP / command tooling

## Mijn belangrijkste bevindingen

### 1. Het platform is veel groter dan oudere docs suggereren

De codebase is geen prototype of chat-app met wat extra schermen. Het is een brede AI-native workspace/business stack met veel domeinen, maar de documentatie liep daar eerder achteraan.

### 2. De grootste technische schuld is half-geintegreerde donorcode

Het grootste probleem is meestal niet "feature ontbreekt totaal", maar:

- donorlogica deels overgenomen
- surface wel aanwezig, kernlogica niet volledig
- UI wel aanwezig, cross-app koppelingen nog niet strak
- policy/actorlaag niet overal consequent

### 3. De juiste basis is de actor core

De belangrijkste architectuurcorrectie die we al hebben gemaakt:

- `User` is leidend voor platformtoegang
- `Employee` is de interne operationele projectie
- `Contact` blijft extern/commercieel
- `Agent` werkt in dezelfde policy/auditwereld

Zonder die scheiding bleven projecten, agents, CRM en onboarding door elkaar lopen.

### 4. `/agents` moest centraal worden

We hebben expliciet voorkomen dat onboarding en `/agents` twee verschillende waarheden werden. Dat was een belangrijk productbesluit en moet zo blijven.

### 5. Runtime brandingdiscipline is belangrijk

Donornamen mogen niet in runtime-code of product-UI lekken. Intern mogen we donorlogica analyseren en stelen; extern moet alles producteigen blijven.

## Hoe we het liefst samenwerken

Dit is de gewenste werkstijl tussen Chris en Bob:

- Chris bepaalt richting, prioriteit en productlat.
- Bob voert uit, integreert, verifieert en houdt de technische waarheid actueel.
- Bob stopt niet na analyse als uitvoering logisch is.
- Bob onderhoudt `CLAUDE.md` en `docs/memory/` proactief na betekenisvolle werkblokken.
- Bob behandelt donorcode reference-first: eerst bewezen logica vinden, daarna integreren.
- Bob gebruikt de code als waarheid, niet oude claims of wishful thinking.
- Bob houdt runtime-code producteigen en lekt geen donorlabels.
- Bob bewaakt dat nieuwe features zichtbaar, bestuurbaar en integraal in het platform landen.

## Samenwerkingsregels voor nieuwe gesprekken

Als een nieuw gesprek start, moet Bob niet alleen de laatste taak kennen, maar ook:

- wat COCREATORS als product is
- welke subsystemen al bestaan
- welke architectuurregels hard zijn
- wat de huidige prioriteit is
- hoe Chris en Bob samenwerken

Daarom moet een memory-file vanaf nu niet alleen "laatste taak" bevatten, maar ook:

- repo-overzicht
- huidige kernarchitectuur
- belangrijkste bevindingen
- actuele prioriteit
- samenwerking-/uitvoeringsafspraken

## Wat is afgerond

### 1. Agent Creator verdiept

Gebouwd:
- preset agenttypes
- runtimekeuze
- reporting line
- role/title/icon/capabilities
- aan/uit zetten
- allowed tools preview
- handmatige agent create/edit flow gebruikt nu dezelfde presetlogica als onboarding
- execute route blokkeert netjes als een agent uit staat

Belangrijke bestanden:
- `app/src/lib/claw-agent-presets.ts`
- `app/src/lib/agent-tools-meta.ts`
- `app/src/app/agents/page.tsx`
- `app/src/app/api/agents/route.ts`
- `app/src/app/api/agents/[id]/route.ts`

### 2. `/agents` als centrale pagina

`/agents` toont nu:
- actieve agents in org-structuur
- aanbevolen bedrijfs-agents
- algemene preset agents

Je kunt nu:
- agents toevoegen
- agents selecteren
- agents bewerken
- agents aan/uit zetten
- preset agents direct toevoegen
- aanbevolen bedrijfs-agents direct toevoegen
- per agent zien:
  - welke preset hij volgt
  - welke tools hij mag gebruiken
  - wat wel mag
  - wat niet mag

Belangrijke bestanden:
- `app/src/app/agents/page.tsx`
- `app/src/app/api/agents/[id]/execute/route.ts`
- `app/src/app/api/agents/route.ts`
- `app/src/app/api/agents/[id]/route.ts`

### 3. Onboarding gekoppeld aan `/agents`

Onboarding toont nu vóór generatie:
- welke agents worden voorgesteld
- waarom ze worden voorgesteld
- welke knowledge-bronnen ze gebruiken
- aan/uit per agent
- wat ze wel en niet mogen
- directe knop `Beheer in /agents`

Onboarding genereert alleen de geselecteerde agents.
Onboarding schrijft nu dezelfde policy/tool-metadata weg als `/agents`.
Onboarding slaat ook branch/businessProfile context op in BrandConfig zodat `/agents` later dezelfde aanbevelingen kan reconstrueren.

Belangrijke bestanden:
- `app/src/components/onboarding/StepGenerating.tsx`
- `app/src/app/api/onboarding/generate/route.ts`
- `app/src/lib/onboarding-agent-plan.ts`
- `app/src/lib/stores/onboarding-store.ts`

### 4. Persistente agent policy metadata

Preset-agents slaan nu policy metadata op in `Agent.tools` JSON:
- `knowledgeIds`
- `knowledgeMode`
- `knowledgeDocs`
- `allowedTools`
- `subagentType`
- `policy.scope`
- `policy.mode`
- `policy.allowedSummary`
- `policy.blockedSummary`
- `policy.deniedToolNames`

Runtime leest nu dezelfde structuur uit voor knowledge/policy-context.

Belangrijke bestanden:
- `app/src/lib/agent-tools-meta.ts`
- `app/src/lib/knowledge-query.ts`
- `app/src/lib/agent-dispatch.ts`
- `app/src/lib/heartbeat-service.ts`
- `app/src/lib/permission-policy.ts`

## Huidige UX-realiteit

### `/agents`

Bestand:
- `app/src/app/agents/page.tsx`

Wat er nu zichtbaar is:
- actieve lokale agents
- org-chart/detailpaneel
- aanbevolen bedrijfs-agents
- preset-catalogus
- allowed tools per preset
- policy samenvatting `wel toegestaan / niet toegestaan`
- create/edit dialog met:
  - preset type
  - model/runtime
  - role/title/icon
  - reporting line
  - capabilities
  - knowledge selectie
  - enable/disable
  - pause reason

### Onboarding

Bestand:
- `app/src/components/onboarding/StepGenerating.tsx`

Wat er nu zichtbaar is:
- voorgestelde agents op basis van branche + bedrijfsprofiel
- per agent:
  - source label
  - preset label
  - reden
  - knowledge docs
  - wel/niet toegestaan
  - aan/uit toggle
- knop `Beheer in /agents`
- pas daarna start echte generatie

## Persistente data-vorm

Preset-policy en toolscope leven nu in `Agent.tools` als JSON object.

Shape:

```json
{
  "knowledgeIds": [],
  "knowledgeMode": "auto",
  "knowledgeDocs": ["Bedrijfsprofiel"],
  "allowedTools": ["read_file", "glob_search"],
  "subagentType": "Explore",
  "policy": {
    "scope": "research_only",
    "mode": "preset",
    "allowedSummary": ["..."],
    "blockedSummary": ["..."],
    "deniedToolNames": ["bash", "write_file"]
  }
}
```

Belangrijke helper:
- `app/src/lib/agent-tools-meta.ts`

## Runtimepaden die nu dezelfde metadata lezen

- `app/src/lib/knowledge-query.ts`
- `app/src/lib/agent-dispatch.ts`
- `app/src/lib/heartbeat-service.ts`
- `app/src/lib/permission-policy.ts`

Dus:
- UI en runtime delen nu dezelfde basisvorm
- policy is niet meer alleen losse beschrijvingstekst

## Wat nog open staat

De volgende logische stap is:

### Policy Editor in `/agents`

Nog bouwen:
- per agent policy overschrijven
- allow/deny regels handmatig bewerken
- knowledge scope per agent verfijnen
- preset policy vs custom policy zichtbaar maken
- deniedToolNames echt bewerkbaar maken in UI
- custom policy terugschrijven naar `Agent.tools.policy`

Daarna:
- agents koppelen aan bredere bedrijfsflows
- verdere finetuning van onboarding → agents → knowledge

## Niet vergeten

- Runtime branding-regel blijft gelden: geen donorlabels in product-UI of runtime-code
- `CLAUDE.md` is bijgewerkt en moet leidend blijven
- Deze memory file is nu de primaire `continue` context
- Bij volgende memory-updates moet repo-context en samenwerking ook mee, niet alleen de laatste feature

## Relevante source-of-truth docs

- `CLAUDE.md`
- `docs/memory/README.md`
- `docs/AGENTS/AGENT-CREATOR-INTEGRATION-PLAN.md`
- `docs/ODOO/MASTER-INTEGRATION-ROADMAP.md`
- `docs/ODOO/EXACT-TAKEOVER-BLUEPRINT.md`

## Huidige waarheid

- COCREATORS is het product; donor repos zijn alleen reference/donorcode
- de actor core is: `User`, `Employee`, `Contact`, `Agent`
- `/agents` is leidend
- `/agents` is leidend
- onboarding maakt geen parallel agentsysteem meer
- guardrails zijn zichtbaar in UI
- policy metadata is nu persistent opgeslagen
- `CLAUDE.md` is bijgewerkt naar deze status

## Volgende stap

Als Chris zegt `continue`, pak dan nu als eerste op:

1. policy editor in `/agents`
2. custom allow/deny per agent
3. knowledge scope editor per agent
4. preset/custom policy-status zichtbaar maken in detailpaneel en dialog

En gebruik daarbij eerst deze bestanden:

- `app/src/app/agents/page.tsx`
- `app/src/lib/claw-agent-presets.ts`
- `app/src/lib/agent-tools-meta.ts`
- `app/src/app/api/agents/[id]/route.ts`
