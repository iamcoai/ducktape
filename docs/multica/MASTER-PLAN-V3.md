# Master Plan V3: AI Team Organisatie als Fundament

> V3 vervangt V2. Het fundamentele verschil: we bouwen geen losse capabilities — we bouwen een ORGANISATIE van AI medewerkers die samen het platform uitbreiden. Elke feature wordt gebouwd DOOR de AI medewerkers, niet ernaast.

## Het Probleem met V1/V2

V1 en V2 waren lijsten van code-wijzigingen. "Voeg secret redaction toe aan file X". "Voeg een sweeper toe aan instrumentation.ts". Dat is CTO-werk — infrastructuur die de AI medewerkers niet zien of gebruiken.

Chris's punt: als we capabilities toevoegen, moeten die capabilities DOOR de AI medewerkers werken. Niet alle 12 dezelfde tools geven, maar een team dat samenwerkt met specifieke rollen.

## De Organisatie

### Bestaande Characters + Rol Upgrade

| Character | Huidige Rol | Nieuwe Verantwoordelijkheid |
|-----------|------------|---------------------------|
| **Alex** | CEO / Co-Founder | Ontvangt opdrachten, delegeert naar het juiste teamlid, bewaakt voortgang, rapporteert aan Chris |
| **Linn** | CEO / Co-Founder | Alternatief voor Alex, zelfde orchestratie capabilities |
| **Mark** | Project Manager | **Upgrade → Product Owner**: schrijft PRDs, definieert MVP scope, decomposeert in taken/subtaken, stelt acceptatiecriteria op, bewaakt tijdlijn, recommandeert MVP/PoC voor grote features |
| **Kevin** | Execution | **Upgrade → Lead Developer**: bouwt code in geïsoleerde workspaces, schrijft routes/pages/components, commit, rapporteert resultaat. De "handen" van het team. |
| **Jess** | Automation | **Upgrade → Infrastructure Engineer**: backend/API routes, schema migraties, tooling, CI/CD, database werk |

### Nieuwe Characters (Voorstel)

| Character | Rol | Waarom nieuw? |
|-----------|-----|--------------|
| **Daan** | Frontend Developer | Kevin is generalist "Execution". Frontend vereist specifieke expertise: React components, Tailwind styling, responsive design, accessibility. Daan bouwt wat de gebruiker ziet. |
| **Nina** | QA / Tester | Niemand in het huidige team test systematisch. Nina test elke feature via gstack-browse, schrijft testcases, rapporteert bugs. Voorkomt dat Chris de eerste is die bugs vindt. |

### Characters die NIET veranderen

| Character | Rol | Blijft |
|-----------|-----|--------|
| **Sanne** | Growth | Gebruiker van het platform, niet bouwer |
| **Lisa** | Marketing | Gebruiker |
| **Max** | Sales | Gebruiker (+ CRM function calling) |
| **Tim** | Lead Generation | Gebruiker |
| **Sophie** | Customer Success | Gebruiker |
| **Tom** | Support | Gebruiker |
| **Victor** | Analytics | Gebruiker (+ get_status, dashboards) |

## De Orchestratie Flow

### Flow 1: Feature Request (de hoofdflow)

```
Chris: "Bouw een Offerte app"
     │
     ▼
Alex (CEO): Herkent de opdracht als feature request
     │ Delegeert naar Mark via dispatch_agent
     ▼
Mark (PO): Schrijft PRD in het project
     │ - User stories
     │ - MVP scope (wat is het MINIMUM dat waarde levert?)
     │ - Acceptatiecriteria per story
     │ - Taak-decompositie (backend, frontend, data)
     │ - Recommandeert: "Begin met PoC: alleen CRUD, geen styling"
     │ Maakt subtaken aan op het Kanban board
     │ Wijst toe aan Kevin (backend), Daan (frontend), Jess (infra)
     ▼
Kevin (Lead Dev): Pikt backend subtaak op
     │ - Krijgt geïsoleerde ExecutionWorkspace
     │ - Schrijft API routes, lib modules
     │ - Rapporteert completion
     ▼
Daan (Frontend): Pikt frontend subtaak op
     │ - Bouwt page.tsx, components
     │ - Gebruikt het bestaande design system
     ▼
Jess (Infra): Pikt schema subtaak op
     │ - Schrijft Prisma model additions
     │ - Configureert AppToggle
     ▼
Nina (QA): Test het resultaat
     │ - Navigeert door de app via gstack-browse
     │ - Rapporteert bugs als nieuwe taken
     │ - Geeft GO/NO-GO
     ▼
Inbox: Alles verzameld als Approval
     │ - Files, schema changes, test rapport
     ▼
Chris: Keurt goed → App live
```

### Flow 2: Bug Fix

```
Chris of Nina: "De CRM search werkt niet"
     │
     ▼
Alex: Herkent als bug → delegeert naar Kevin
     │ (of Jess als het infra/backend is)
     ▼
Kevin: Onderzoekt via function calling
     │ - search_crm, list_tasks, get_status
     │ - Leest relevante code
     │ - Fixt in workspace
     │ - Rapporteert
     ▼
Nina: Verifieert de fix
```

### Flow 3: Informatie/Analyse

```
Chris: "Hoeveel leads hebben we deze maand?"
     │
     ▼
Victor (Analytics): Gebruikt get_status + search_crm
     │ - Geeft data-gedreven antwoord
     │ - Geen delegation nodig
```

## Hoe Dit Technisch Werkt

### Laag 1: Orchestratie (Alex/Linn → Team)

Alex/Linn hebben als enige de `dispatch_agent` en `build_app` functies. Wanneer ze een opdracht delegeren:
1. Maakt een AgentTask aan voor het doelkarakter
2. Maakt subtaken aan op het Kanban board (via `create_task`)
3. Wijst subtaken toe aan specifieke karakters

### Laag 2: Product Owner (Mark)

Mark heeft specifieke tools voor planning:
- `create_task` (subtaken met acceptatiecriteria)
- `list_tasks` (overzicht van voortgang)
- `update_task_status` (taken verplaatsen)
- `dispatch_agent` (werk doorsturen naar developers)
- **Nieuw**: `create_prd` (schrijft PRD als KnowledgeFile in het project)
- **Nieuw**: `decompose_task` (splits een taak in subtaken met assignees)

Mark's Soul System prompt bevat:
- MVP-first denken: "Altijd eerst de simpelste versie die waarde levert"
- Taak-decompositie: "Splits in backend, frontend, data, test"
- Acceptatiecriteria: "Elke taak heeft meetbare done-criteria"
- Scope bewaking: "Push terug op feature creep"

### Laag 3: Developers (Kevin, Daan, Jess)

Developers hebben scoped tools die ALLEEN in hun workspace werken:
- `write_file` (in workspace, niet in hoofd-app)
- `edit_file` (in workspace)
- `bash` (in workspace cwd)
- `read_file` (overal, voor reference)
- `search_knowledge` (voor context)

Kevin (Lead Dev) heeft ook:
- `dispatch_agent` (kan werk doorsturen naar Daan of Jess)
- `list_tasks` (overzicht van het project)

### Laag 4: QA (Nina)

Nina heeft test-specifieke tools:
- `browse_page` (navigeert naar URL, maakt screenshot) — wrapper rond gstack-browse
- `check_console_errors` (console errors op een pagina)
- `create_task` (bug rapporteren als nieuwe taak)
- `search_knowledge` (testcases opzoeken)

Nina's Soul System prompt bevat:
- "Test ELKE flow end-to-end in de browser"
- "Maak screenshots als bewijs"
- "Rapporteer bugs als taken met stappen-om-te-reproduceren"
- "Geef expliciet GO of NO-GO"

### Laag 5: Approval (Inbox)

Na completion gaat het resultaat naar de Inbox:
- Build results: file list + schema changes + test rapport
- Character avatar van degene die het bouwde
- Goedkeuren/Afwijzen knoppen
- Bij goedkeuring: files worden geactiveerd

## Wat Dit Betekent voor de Implementatie

### Fase 0: Infra (GEDAAN)
- S1-S5 security fixes ✅
- R1 sweeper, R2 coalescing, R4 truncation ✅
- Dit is CTO-werk, geen AI medewerker werk

### Fase 1: Team Structuur (NIEUW — moet EERST)

**1A. Nieuwe Soul Templates**
- Update Mark's soul template met PO-verantwoordelijkheden
- Update Kevin's soul template met Lead Dev capabilities
- Update Jess's soul template met Infra Engineer capabilities
- Maak Daan's soul template (Frontend Developer)
- Maak Nina's soul template (QA Tester)

**1B. Rol-Specifieke Tool Sets**
- Niet alle characters krijgen alle 16 tools
- Orchestrators (Alex/Linn): dispatch_agent, build_app, get_status
- PO (Mark): create_task, decompose_task, create_prd, list_tasks, dispatch_agent
- Developers (Kevin/Daan/Jess): scoped write_file, edit_file, bash, read_file
- QA (Nina): browse_page, check_console_errors, create_task
- Business (Max/Sanne/etc.): search_crm, search_contacts, add_note_to_lead

**1C. Handoff Protocol Upgrade**
- Het bestaande `>>> @id` handoff protocol werkt voor chat
- Voor TAKEN moet er een `dispatch_agent` → `create_task met assignee` flow zijn
- Mark moet taken kunnen toewijzen aan Kevin/Daan/Jess met specifieke instructies

### Fase 2: ExecutionWorkspace Activatie

Nu pas relevant — Kevin/Daan/Jess krijgen geïsoleerde werkplekken:
- `createBuildWorkspace()` maakt git worktree
- Scoped tool handlers beperken file access tot de workspace
- Build prompt geeft platform conventies mee

### Fase 3: Build → Review → Activate Pipeline

Het resultaat van een developer-taak gaat naar:
1. Nina (QA) voor test
2. Inbox voor menselijke goedkeuring
3. Module activatie bij approval

### Fase 4: De Rest van het Master Plan

Alle andere Multica-integraties (UX upgrades, backend infra) worden gebouwd VIA deze team structuur. Niet door Bob, maar door het AI team met menselijke goedkeuring.

## Concrete Eerste Stappen

| # | Stap | Beschrijving | Effort |
|---|------|-------------|--------|
| 1 | **Soul templates updaten** | Mark → PO, Kevin → Lead Dev, Jess → Infra | M |
| 2 | **Daan + Nina soul templates schrijven** | Nieuwe characters met CV, traits, expertise | M |
| 3 | **Tool sets per rol definiëren** | CHARACTER_TOOL_SETS in assemble.ts of function-layer.ts | S |
| 4 | **dispatch_agent upgraden** | Moet specifieke instructies + subtaken kunnen meegeven | M |
| 5 | **Kanban assignee → agent** | Polymorphic assignee zodat taken aan AI characters gekoppeld worden | L |
| 6 | **Test: Alex delegeert naar Mark** | End-to-end flow: opdracht → PRD → subtaken → completion | Test |

## Wat Dit NIET Is

- Geen 14 characters die allemaal dezelfde tools hebben
- Geen losse code-wijzigingen zonder team context
- Geen features die buiten het AI team om gebouwd worden
- Geen "Bob doet alles" — Bob is CTO/infra, het team bouwt features

## Samenvatting

**V1/V2**: Lijst van code changes. Features als technische items.
**V3**: Organisatie-design. Features worden gebouwd door een AI team met specifieke rollen, via het bestaande chat + kanban + inbox systeem, met menselijke goedkeuring.

De Multica patterns (workspace isolation, task lifecycle, secret redaction, etc.) zijn de TOOLS die het AI team gebruikt. Maar het team zelf — de rollen, de handoffs, de orchestratie — dat is het fundament.

Bouw het fundament eerst. Dan de tools. Dan de features.
