# PRD — Exacte Paperclip UI/Framework Transplant naar COCREATORS

## Doel

COCREATORS moet de Paperclip operationele agent-interface niet langer benaderen via herbouwde of afgeleide schermen, maar via een zo letterlijk mogelijke code-transplant van de open-source Paperclip frontend- en flowlaag.

De opdracht is expliciet:

- gebruik Paperclip code letterlijk waar mogelijk
- vermijd herinterpretatie of "Paperclip-achtige" varianten
- voeg alleen de minimaal noodzakelijke adapterlaag toe om het in COCREATORS te laten draaien
- behoud COCREATORS branding en runtime-identiteit

## Productuitkomst

Na afronding moet COCREATORS een native Paperclip-style operations shell hebben waarin:

- `Inbox`
- `Dashboard`
- `Agents`
- `AgentDetail`
- `Approvals`
- `ApprovalDetail`
- `Issues` of issue-equivalent
- `IssueDetail`
- `Goals`
- `Routines`
- `Costs`
- `CompanySkills`
- `ExecutionWorkspaceDetail`
- `CompanyExport`
- `CompanyImport`

functioneel en visueel zo dicht mogelijk op de Paperclip reference draaien, maar bovenop COCREATORS data, auth en branding.

## Niet-doelen

- geen nieuw generiek COCREATORS ontwerp bedenken als vervanging voor Paperclip
- geen losse "inspiratie" of gedeeltelijke mimicry
- geen donor branding tonen in runtime UI
- geen parallel tweede agentsysteem naast `/agents`

## Harde uitvoerregels

### 1. Exacte file-transplant eerst

Voor iedere Paperclip-pagina of component geldt:

1. reference file letterlijk kopieren als startpunt
2. imports alleen aanpassen waar onze runtime anders is
3. router-links alleen adapteren naar Next App Router
4. data-hooks alleen adapteren naar onze API surface
5. pas daarna minimale structurele aanpassingen

### 2. Adapterlaag, geen redesign

Toegestaan:

- `Link` adapter
- `queryKeys` compatlaag
- API client compatlaag
- type mapping tussen Paperclip shared types en COCREATORS payloads
- minimale wrapper componenten waar onze UI primitives anders heten

Niet toegestaan:

- complete component herschrijven "omdat het sneller is"
- nieuwe layout of interacties bedenken als de reference al bestaat
- logica opnieuw ontwerpen als de referencecode die al bevat

### 3. Runtime-identiteit blijft COCREATORS

Intern mag donorcode gebruikt worden.
Extern in runtime:

- geen Paperclip naam in product-UI
- geen donorlabels in user-facing copy
- geen donor repo namen in runtime comments of API responses

## Scope

## Fase 1 — Letterlijke framework-basis

Exact overnemen of zo letterlijk mogelijk transplanteren:

- `ui/src/lib/inbox.ts`
- `ui/src/hooks/useInboxBadge.ts`
- `ui/src/components/IssueRow.tsx`
- `ui/src/components/ApprovalPayload.tsx`
- `ui/src/components/PageTabBar.tsx`
- `ui/src/components/StatusBadge.tsx`
- `ui/src/components/StatusIcon.tsx`
- `ui/src/components/Identity.tsx`
- `ui/src/components/PageSkeleton.tsx`
- `ui/src/lib/queryKeys.ts`

Doel:

- dezelfde inbox-state machine
- dezelfde badge/read/dismiss semantics
- dezelfde row-level rendering patterns

## Fase 2 — Exacte pagina-transplants

In deze volgorde:

1. `Inbox.tsx`
2. `ApprovalDetail.tsx`
3. `Dashboard.tsx`
4. `IssueDetail.tsx`
5. `Agents.tsx`
6. `AgentDetail.tsx`
7. `Costs.tsx`
8. `Routines.tsx`
9. `CompanySkills.tsx`
10. `ExecutionWorkspaceDetail.tsx`
11. `CompanyExport.tsx`
12. `CompanyImport.tsx`

Regel:

- eerst reference file letterlijk binnenhalen
- daarna compat adapters eromheen

## Fase 3 — Data/API compat

COCREATORS moet Paperclip-compatible data leveren voor:

- dashboard summary
- approvals
- approval comments
- linked approvals/issues/tasks/runs
- issues/work items
- heartbeat runs
- run events
- budgets / incidents / policies
- routines
- company skills
- execution workspaces
- portability import/export

Waar COCREATORS nog geen exact `Issue` model heeft, mag tijdelijk een compatlaag boven `AgentTask` bestaan, maar alleen als overgang.
Het einddoel blijft een Paperclip-style issue backbone.

## Fase 4 — Employee chat integration

Employee chat moet op exact dezelfde operations backbone landen als Inbox:

- chatdelegatie maakt first-class work items
- chatresultaten tonen directe links naar task/run/approval
- work items verschijnen in Inbox zonder aparte semantiek
- approvals en runs linken terug naar die work items

## Technische uitgangspunten

### Frontend

- Next.js App Router blijft host runtime
- Paperclip pagina’s worden in COCREATORS routes gemapt
- reference logic blijft leidend

### Backend

- native COCREATORS Prisma en API routes blijven de backend
- API shape wordt compat gemaakt voor reference componenten
- geen extra proxy naar lokale Paperclip runtime als eindoplossing

### Datamodel

- native Paperclip control-plane modellen blijven basis
- missing issue semantics worden toegevoegd tot de reference flows direct kunnen landen

## Acceptatiecriteria

Een fase is pas klaar als:

- de reference file aantoonbaar letterlijk als basis is gebruikt
- typecheck groen is
- route werkt in COCREATORS
- dataflow loopt op native COCREATORS backend
- UX en flow aantoonbaar dicht op de Paperclip reference zitten

## Beslisregel bij twijfel

Als er twijfel is tussen:

- sneller zelf bouwen
- of reference code letterlijk transplanteren

dan wint altijd:

- reference code letterlijk transplanteren

## Huidige status op moment van schrijven

Al aanwezig:

- native Prisma control-plane basis
- native approvals, runs, skills, goals, execution workspaces, budget incidents
- inbox framework basis
- task detail
- run detail
- approval detail
- chatdelegatie naar echte work items

Nog niet exact genoeg:

- echte `Inbox.tsx` transplant
- echte `Dashboard.tsx` transplant
- echte `IssueDetail.tsx` transplant
- diepere issue semantics
- volledige costs/budget UI parity
- portability UI parity

## Eerstvolgende uitvoer in nieuw gesprek

Als een nieuw gesprek start met `continue 2`, dan moet direct gebeuren:

1. deze PRD lezen
2. `docs/memory/2026-04-06-paperclip-exact-transplant-memory.md` lezen
3. beginnen met letterlijke transplant van `paperclip-reference/ui/src/pages/Inbox.tsx` plus directe dependencies

