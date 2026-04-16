# Paperclip Exact Takeover Blueprint

## Doel

COCREATORS neemt het volledige Paperclip control-plane systeem exact over en integreert het native in de eigen codebase.

Dit betekent:

- geen dunne proxy-laag naar een externe Paperclip runtime als eindarchitectuur
- geen gedeeltelijke "Paperclip-inspired" implementaties meer
- geen losse heartbeat/goals/approvals features zonder de onderliggende invarianten
- wel: het volledige control-plane model van Paperclip, geïntegreerd in COCREATORS backend, frontend, database en runtime

Paperclip blijft reference repo en donorcode.
COCREATORS wordt de productruntime.

## Harde waarheid nu

Op dit moment heeft COCREATORS al drie lagen naast elkaar:

1. native COCREATORS agentmodellen en services in `app/`
2. een gedeeltelijk overgenomen Paperclip-achtige datalaag in `app/prisma/schema.prisma`
3. een proxy-laag naar een externe Paperclip instance via:
   - `app/src/lib/paperclip.ts`
   - `app/src/app/api/paperclip/*`
   - frontend schermen die Paperclip-data via proxy ophalen

Dat is geen eindstaat.

De eindstaat moet zijn:

- Paperclip control-plane logica draait native in COCREATORS
- COCREATORS API surface bedient de frontend direct
- externe `localhost:3100` runtime is hooguit tijdelijk migratiehulpmiddel
- Paperclip referentiecode wordt systematisch overgenomen totdat de proxy-laag overbodig is

## Paperclip systeemdelen die volledig moeten landen

### 1. Bedrijfs-scope / control-plane kern

Exact overnemen uit Paperclip:

- companies
- company access boundaries
- board vs agent actor distinction
- company-scoped entities als harde invariant

Reference:

- `paperclip-reference/packages/db/src/schema/companies.ts`
- `paperclip-reference/server/src/routes/access.ts`
- `paperclip-reference/server/src/services/access.ts`

COCREATORS impact:

- huidige `User`-centrische agentdata moet expliciet company/workspace scoped worden
- actorrechten voor board/admin versus agent moeten systematisch gelden op alle orchestratie-routes

### 2. Agent control-plane

Exact overnemen:

- agent lifecycle
- pending approval -> idle -> running -> paused -> terminated
- reportsTo hiërarchie
- runtime state
- task sessions
- config revisions / rollback
- keys / agent auth
- wakeup requests

Reference:

- `paperclip-reference/packages/db/src/schema/agents.ts`
- `paperclip-reference/packages/db/src/schema/agent_runtime_state.ts`
- `paperclip-reference/packages/db/src/schema/agent_task_sessions.ts`
- `paperclip-reference/packages/db/src/schema/agent_wakeup_requests.ts`
- `paperclip-reference/server/src/routes/agents.ts`
- `paperclip-reference/server/src/services/agents.ts`

Huidige COCREATORS status:

- basis `Agent` model bestaat
- policy metadata bestaat
- reportsTo bestaat
- heartbeatvelden bestaan
- maar runtime state, session persistence, wakeups, config revisions en volledige lifecycle ontbreken of zijn slechts gedeeltelijk aanwezig

### 3. Execution backbone: issues in plaats van losse executies

Paperclip runt geen bedrijf op "losse agent calls", maar op issues/tasks met harde invarianten.

Exact overnemen:

- issue model als centrale execution unit
- single assignee model
- atomic checkout
- wakeup op assignment of relevante verandering
- inbox/read state
- issue comments / activity / attachments / labels / docs
- run-to-issue koppeling

Reference:

- `paperclip-reference/packages/db/src/schema/issues.ts`
- `paperclip-reference/server/src/services/issues.ts`
- `paperclip-reference/server/src/routes/issues.ts`
- `paperclip-reference/server/src/routes/issues-checkout-wakeup.ts`

COCREATORS impact:

- huidige `AgentTask` is te licht als control-plane backbone
- agent execution moet gekoppeld worden aan een volwassen issue lifecycle
- kanban/project flows en agentwork moeten convergeren op dezelfde execution waarheid

### 4. Goals en ancestry

Exact overnemen:

- company -> department/project -> task/issue goal ancestry
- fallback naar default company goal
- contextinjectie van de WHY-chain

Reference:

- `paperclip-reference/packages/db/src/schema/goals.ts`
- `paperclip-reference/server/src/services/goals.ts`
- `paperclip-reference/server/src/services/issue-goal-fallback.ts`
- `paperclip-reference/server/src/routes/goals.ts`

Huidige COCREATORS status:

- basis goals bestaan
- ancestry-injectie bestaat in heartbeat
- maar issue/project/goal integratie is nog niet volledig doorgetrokken

### 5. Heartbeat runtime

Exact overnemen:

- scheduler-heartbeats
- max concurrent runs
- durable heartbeat run records
- run events stream
- session resume
- execution workspace resolve/realize/release
- run logs
- cancellation / retry bij process loss
- wakeup request verwerking

Reference:

- `paperclip-reference/server/src/services/heartbeat.ts`
- `paperclip-reference/packages/db/src/schema/heartbeat_runs.ts`
- `paperclip-reference/packages/db/src/schema/heartbeat_run_events.ts`

Huidige COCREATORS status:

- heartbeat service bestaat
- doelhiërarchie-injectie bestaat
- basisbudgetcheck bestaat
- maar de Paperclip runtime-diepte ontbreekt nog grotendeels

### 6. Budgets en cost governance

Exact overnemen:

- company/agent/project budget scopes
- observed spend windows
- warning threshold
- hard stop
- budget incident registratie
- pause + cancel work
- approval-required override flow

Reference:

- `paperclip-reference/packages/db/src/schema/budget_policies.ts`
- `paperclip-reference/packages/db/src/schema/budget_incidents.ts`
- `paperclip-reference/packages/db/src/schema/cost_events.ts`
- `paperclip-reference/server/src/services/budgets.ts`
- `paperclip-reference/server/src/routes/costs.ts`

Huidige COCREATORS status:

- `BudgetPolicy` en `CostEvent` bestaan
- budgetchecks bestaan gedeeltelijk
- maar incidents, scopegedrag, cancellation en echte override-governance ontbreken

### 7. Approvals governance

Exact overnemen:

- approval records
- comments
- approve / reject / revision requested / resubmit
- hire-agent side effects
- budget override side effects
- issue-linking

Reference:

- `paperclip-reference/packages/db/src/schema/approvals.ts`
- `paperclip-reference/server/src/services/approvals.ts`
- `paperclip-reference/server/src/routes/approvals.ts`

Huidige COCREATORS status:

- approvals bestaan
- approval comments bestaan
- basis API/UI bestaat
- maar de volledige side-effectgestuurde governance ontbreekt nog

### 8. Routines engine

Exact overnemen:

- routines
- routine triggers
- routine runs
- cron parsing
- timezone-aware scheduling
- catch-up policy
- coalescing
- linked execution issue
- wakeup naar assignee agent

Reference:

- `paperclip-reference/packages/db/src/schema/routines.ts`
- `paperclip-reference/server/src/services/routines.ts`
- `paperclip-reference/server/src/routes/routines.ts`
- `paperclip-reference/server/src/services/cron.ts`

Huidige COCREATORS status:

- routine modellen/routes bestaan
- cron helper bestaat
- maar de volwassen coalescing/run/linked-issue logica moet nog exact gelijkgetrokken worden

### 9. Execution workspaces

Exact overnemen:

- execution workspace model
- project workspaces
- isolated/shared modes
- managed checkouts
- runtime services
- workspace operations log
- close-readiness

Reference:

- `paperclip-reference/packages/db/src/schema/execution_workspaces.ts`
- `paperclip-reference/server/src/services/execution-workspaces.ts`
- `paperclip-reference/server/src/services/workspace-runtime.ts`
- `paperclip-reference/server/src/routes/execution-workspaces.ts`
- `paperclip-reference/server/src/routes/projects.ts`

Waarom dit belangrijk is:

- dit is de brug tussen agent governance en echte repo/runtime-operatie
- zonder deze laag blijft agentwerk te los en te oncontroleerbaar

### 10. Company skills

Exact overnemen:

- company-scoped skills library
- import/update/delete
- compatibility metadata
- file inventory
- runtime sync naar agent adapters
- project skill scan

Reference:

- `paperclip-reference/packages/db/src/schema/company_skills.ts`
- `paperclip-reference/server/src/services/company-skills.ts`
- `paperclip-reference/server/src/routes/company-skills.ts`

Strategisch belang voor COCREATORS:

- dit sluit direct aan op het bestaande skill-ecosysteem
- maakt organisatie-specifieke agentgedragingen first-class
- is belangrijker dan "nog meer prompts" omdat het runtime-governed skills oplevert

### 11. Company portability

Exact overnemen:

- export/import van company manifests
- agents
- skills
- projecten
- issues
- routines
- org chart export
- secret scrubbing
- collision handling

Reference:

- `paperclip-reference/server/src/services/company-portability.ts`

Strategisch belang voor COCREATORS:

- template bedrijven
- branche-workspaces
- overdraagbare AI-native bedrijfsconfiguraties

### 12. Dashboard / live runs / activity / sidebar badges

Exact overnemen:

- dashboard metrics
- sidebar badges
- run listings
- activity feed
- live events / WS stream

Reference:

- `paperclip-reference/server/src/services/dashboard.ts`
- `paperclip-reference/server/src/services/activity.ts`
- `paperclip-reference/server/src/services/live-events.ts`
- `paperclip-reference/server/src/routes/dashboard.ts`
- `paperclip-reference/server/src/routes/activity.ts`
- `paperclip-reference/server/src/routes/sidebar-badges.ts`

## Wat dit betekent voor COCREATORS architectuur

### Eindarchitectuur

Paperclip wordt niet "naast COCREATORS" gedraaid.
Paperclip wordt opgenomen in COCREATORS als native orchestration spine.

Dat betekent:

- Prisma schema uitbreiden/alignen tot het Paperclip control-plane model compleet is
- bestaande `app/src/lib/paperclip.ts` proxy-laag uitfaseren
- `/api/paperclip/*` vervangen door native COCREATORS services/routes
- frontend pagina's direct koppelen aan native COCREATORS orchestratie-routes
- externe runtime alleen tijdelijk gebruiken als vergelijking/migratiecheck

### Waar de huidige repo nog scheef staat

Nu bestaan er drie waarheden door elkaar:

- eigen COCREATORS models/services
- gedeeltelijk overgenomen Paperclip models/services
- proxy-calls naar externe Paperclip

Dat moet terug naar één waarheid:

- native COCREATORS control-plane met Paperclip-logica

## Implementatietranches

### Tranche 1 — Foundation parity

Doel:

- alle ontbrekende core tabellen/velden/invarianten naar Prisma brengen
- native servicestructuur opzetten die Paperclip servicegrenzen volgt

Eerst opleveren:

- agent runtime state
- task sessions
- wakeup requests
- heartbeat run events
- budget incidents
- execution workspaces basis
- company skills basis
- ontbrekende approval/routine/runtime velden

### Tranche 2 — Native backend takeover

Doel:

- Paperclip services exact overnemen naar COCREATORS services
- proxy routes uitfaseren

Opleveren:

- native agents service
- native issues service
- native heartbeat service parity
- native budgets service
- native approvals service
- native routines service
- native goals service
- native dashboard/activity/live-runs service

### Tranche 3 — Native frontend takeover

Doel:

- huidige frontend losmaken van externe Paperclip instance
- COCREATORS UI exact laten werken op native backend

Opleveren:

- agents control-plane detailviews
- heartbeat runs + logs + events UI
- approvals met revision/resubmit/comments
- routines met runs/triggers
- execution workspace views
- company skills UI
- portability UI

### Tranche 4 — Proxy extinction

Doel:

- `app/src/lib/paperclip.ts` en de tijdelijke proxy-dependence verwijderen

Pas doen als:

- native parity bereikt is
- routes gemigreerd zijn
- frontend volledig op native API draait

### Tranche 5 — Operational hardening

Doel:

- self-testing
- build/typecheck
- migratieverificatie
- memory + CLAUDE.md actualiseren

## Harde beslissingen

### 1. Paperclip code wordt exact overgenomen waar mogelijk

Niet samenvatten.
Niet opnieuw bedenken.
Niet reduceren tot alleen de zichtbare UI.

### 2. Proxy is tijdelijk, niet structureel

De huidige `/api/paperclip/*` proxyvorm is alleen bruikbaar als brug.
Niet als eindarchitectuur.

### 3. AgentTask alleen is niet genoeg

De Paperclip issue/backlog/checkout/wakeup backbone moet centraal worden.

### 4. Governance is geen optionele polish

Budgets, approvals, pause/resume, revision flow, run events en audittrail horen tot de kern.

### 5. Company skills en portability horen bij de core

Dit zijn geen "later misschien"-features.
Dit zijn onderscheidende control-plane features die rechtstreeks passen bij COCREATORS.

## Eerste uitvoerstap vanaf dit document

Vanaf nu is de uitvoervolgorde:

1. schema parity check tegen Paperclip db schema
2. native service parity voor agents/issues/heartbeat/budgets/approvals/routines
3. frontend parity voor runs/approvals/routines/skills/portability
4. uitfaseren van externe proxylaag

## Relevante bestanden

- `paperclip-reference/packages/db/src/schema/*.ts`
- `paperclip-reference/server/src/services/*.ts`
- `paperclip-reference/server/src/routes/*.ts`
- `app/prisma/schema.prisma`
- `app/src/lib/heartbeat-service.ts`
- `app/src/lib/task-tracker.ts`
- `app/src/lib/agent-dispatch.ts`
- `app/src/lib/paperclip.ts`
- `app/src/app/api/paperclip/*`
- `app/src/app/agents/page.tsx`
- `app/src/app/approvals/page.tsx`
- `app/src/app/goals/page.tsx`
