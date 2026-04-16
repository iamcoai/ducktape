# Multica → COCREATORS Integratie Plan V2: Agents als Platform Bouwers

> V2 vervangt V1. Het fundamentele verschil: Multica's agents zijn BOUWERS die het platform uitbreiden. COCREATORS's agents zijn GEBRUIKERS die het platform bedienen. Dit plan wired de bestaande COCREATORS bouwstenen aan elkaar zodat agents ook bouwers worden.

## Het Kernprobleem

**Multica agent krijgt**: "Bouw een dark mode toggle" → checkt git repo uit → schrijft code → commit → pusht branch → post PR link → klaar.

**COCREATORS agent krijgt**: "Bouw een Offerte app" → ... kan niks. Kan wel CRM doorzoeken en taken aanmaken, maar kan GEEN code schrijven die het platform uitbreidt.

**Ironisch**: COCREATORS HEEFT al alle bouwstenen. Ze zijn alleen niet aan elkaar gewired.

## Wat Er AL Is (Ongeactiveerde Bouwstenen)

### 1. ExecutionWorkspace (schema lijn 1478)
20-velden model met `cwd`, `repoUrl`, `branchName`, `baseRef`, `mode` (git_worktree/docker/shared), `strategyType`, `sourceTaskId` (link naar AgentTask), lineage tracking.

**Status**: CRUD code bestaat in `paperclip-native.ts`. API route bestaat. UI pagina bestaat. MAAR: geen code die daadwerkelijk een git worktree aanmaakt. Geen koppeling met agent execution. `bash` tool draait in `process.cwd()`, niet in de workspace.

### 2. PlatformModule (schema lijn 1860)
Compleet module systeem: state machine (`uninstalled` → `to_install` → `installed` → `to_upgrade` → `to_remove`), entity ownership, inheritance, template systeem, versioning met rollback.

**Status**: `module-system.ts` (541 regels) is VOLLEDIG: createModule, installTemplate, upgradeModule, rollbackModule, uninstallModule, seedBaseTemplates. API routes bestaan. UI pagina bestaan. MAAR: geen koppeling met agent execution. Agents weten niet dat het bestaat.

### 3. TOOL_HANDLERS (heartbeat-service.ts lijn 63)
5 tools: `read_file`, `bash` (30s timeout, cwd=process.cwd()), `dbQuery` (RAW SQL!), `listFiles`, `glob_search`.

**Status**: Agents kunnen al lezen, shell draaien, en database queryen. MAAR: geen `write_file` of `edit_file` in heartbeat (die bestaan WEL in het unified tool engine van `agent-dispatch.ts`). En `bash` draait in de Next.js root, niet in een geïsoleerde workspace.

### 4. AppToggle (schema lijn 2684)
Simple toggle per app. Sidebar leest uit DB en toont alleen enabled apps.

**Status**: Admin kan apps togglen. MAAR: app definities zijn hardcoded in `app-registry.ts`. Er is geen manier om dynamisch een agent-gebouwde app toe te voegen.

### 5. Approval + Inbox
Volledige pipeline: Approval → Inbox → CharacterApprovalCard → Goedkeuren/Afwijzen. Types: create_task, agent_dispatch, create_project, create_lead.

**Status**: Werkt perfect. MAAR: geen `module_install` type. Geen rich rendering voor build results.

### 6. Plugin + McpServer
Plugin manifest systeem en MCP stdio client bestaan als code. MAAR: `PluginRegistry` wordt nergens geconstrueerd. `registerMcpTools()` wordt nergens aangeroepen. MCP servers worden niet opgestart. Alles is dood.

## Hoe Multica Het Doet (Exact Proces)

1. Daemon pollt server elke 3s voor taken
2. Bij claim: maakt execution directory `~/multica_workspaces/{wsID}/{taskID}/workdir/`
3. Schrijft `CLAUDE.md` met: agent instructies + CLI commands + workflow + skills
4. Agent runt `multica repo checkout <url>` → daemon doet `git worktree add -b agent/{name}/{taskID}`
5. Agent schrijft code via native tools (Read/Write/Edit/Bash)
6. Agent commit + pusht naar de branch
7. Agent post comment: "Done. Branch: agent/frontend-dev/a1b2c3d4"
8. Agent zet issue status naar `in_review`
9. Daemon rapporteert `BranchName` + `SessionID` + `WorkDir` terug
10. Volgende task voor zelfde issue hergebruikt de workdir via `PriorWorkDir`

**Agents kunnen via CLI**: issues CRUD, comments, status wijzigen, agents assignen, skills maken, projecten beheren, repos uitchecken, attachments uploaden. **Ze kunnen andere agents aansturen via `multica issue assign <id> --to "Agent Name"`**.

## De Target Flow voor COCREATORS

```
1. TRIGGER
   Gebruiker in chat: "Bouw een Offerte app"
   → Alex (Co-CEO) herkent intent → build_app function call
   → Of: admin op Modules pagina klikt "Nieuw"

2. ORKESTRATIE (BuildOrchestrator)
   → PlatformModule aangemaakt (state: to_install)
   → AgentTask aangemaakt (originKind: 'build', agent: Kevin)
   → ExecutionWorkspace aangemaakt (git worktree in app/build-workspaces/{slug}/)
   → Alles gelinkt via metadata

3. EXECUTION (Heartbeat detecteert originKind='build')
   → Scoped tools: write_file, edit_file, bash draaien IN de workspace, niet in de app root
   → Build prompt: platform conventies, voorbeeld code, build-manifest schema
   → Kevin schrijft: route handlers, pages, components, schema additions
   → Kevin produceert build-manifest.json

4. VERIFICATIE
   → TypeScript check binnen worktree
   → Als het faalt: Kevin krijgt retry
   → Als het slaagt: BUILD_COMPLETE

5. APPROVAL (Inbox)
   → BuildApprovalCard met: file list, schema changes, diff preview
   → Character avatar (Kevin) + type badge
   → Goedkeuren / Afwijzen knoppen

6. ACTIVATIE (na goedkeuring)
   → Files gekopieerd van worktree naar hoofd-app
   → Schema migratie uitgevoerd
   → AppToggle aangemaakt (enabled: true)
   → ModuleVersion snapshot voor rollback
   → Worktree opgeruimd

7. LIVE
   → App verschijnt in sidebar
   → Direct bruikbaar
   → Kevin kan het onderhouden bij toekomstige verzoeken
   → Admin kan rollbacken via Modules pagina
```

## Concrete Implementatie (11 Stappen)

### Stap 1: Schema migratie (S)
**File**: `app/prisma/schema.prisma`
- `AppToggle`: voeg `moduleId String?` toe (FK naar PlatformModule)
- `PlatformModule`: voeg `workspaceId String?` toe (FK naar ExecutionWorkspace)

### Stap 2: Workspace Manager (M)
**Nieuw**: `app/src/lib/build/workspace-manager.ts`
```
createBuildWorkspace(taskId, slug)
  → exec('git worktree add app/build-workspaces/{slug} -b build/{slug}')
  → prisma.executionWorkspace.create({ cwd, branchName, sourceTaskId, mode: 'build' })

cleanupBuildWorkspace(workspaceId)
  → exec('git worktree remove {cwd}')
  → prisma.executionWorkspace.update({ status: 'closed' })
```

### Stap 3: Scoped Tool Handlers (M)
**Nieuw**: `app/src/lib/build/scoped-tools.ts`
```
buildScopedToolHandlers(workspaceCwd) → {
  write_file: path traversal check + writeFile (BINNEN workspace)
  edit_file: path traversal check + readFile + replace + writeFile
  read_file: cwd scoped
  bash: cwd scoped naar workspace (NIET process.cwd())
  glob_search: cwd scoped
  listFiles: cwd scoped
  dbQuery: NIET scoped (agent moet schema kunnen lezen)
}
```

### Stap 4: Build Prompt Supplement (M)
**Nieuw**: `app/src/lib/build/prompt-supplement.ts`
- Platform conventies (route/page/lib/component paden)
- Voorbeeld app code (inline)
- build-manifest.json schema
- Dynamisch: huidige Prisma schema subset, bestaande route patterns

### Stap 5: Build Orchestrator (L)
**Nieuw**: `app/src/lib/build/orchestrator.ts`
```
triggerBuild({ description, userId, agentId? })
  → createModule(name, state: 'to_install')
  → createAgentTask(originKind: 'build')
  → createBuildWorkspace(taskId, slug)
  → link module ↔ workspace ↔ task via metadata
  → wake heartbeat
```

### Stap 6: Heartbeat Aanpassing (M)
**Wijzig**: `app/src/lib/heartbeat-service.ts`
- Na task checkout: check `originKind === 'build'`
- Als build: laad workspace, gebruik scoped handlers, injecteer build prompt
- Na completion: lees build-manifest.json, maak Approval (type: module_install)

### Stap 7: Module Activator (L)
**Nieuw**: `app/src/lib/build/activator.ts`
```
activateModule(approvalId)
  → kopieer files van worktree naar app/
  → apply schema changes
  → maak AppToggle aan
  → update PlatformModule state → installed
  → maak ModuleVersion snapshot
  → cleanup workspace
  → emit sidebar refresh
```

### Stap 8: Approval API uitbreiding (M)
**Wijzig**: `app/src/lib/paperclip-native.ts` approveNativeApproval()
- Herken `module_install` type → roep `activateModule()` aan

### Stap 9: BuildApprovalCard (M)
**Nieuw**: `app/src/components/inbox/BuildApprovalCard.tsx`
- Kevin's avatar + naam + type badge "Module Install"
- File list met preview
- Schema changes formatted
- Goedkeuren/Afwijzen

### Stap 10: Co-CEO Function: build_app (S)
**Wijzig**: `app/src/lib/co-ceo/function-layer.ts`
- Voeg `build_app` toe aan OVERLAY_FUNCTIONS (inbox action)
- Executor roept `triggerBuild()` aan

### Stap 11: Dynamic AppToggle (S)
**Wijzig**: `app/src/lib/app-registry.ts`
- Sidebar leest al uit DB → dynamische entries verschijnen automatisch
- Geen code change nodig behalve `moduleId` op AppToggle

### Bouwvolgorde

```
Stap 1 (Schema) ─────────────────────────────┐
  │                                            │
  ├─→ Stap 2 (Workspace) → Stap 3 (Scoped) ──┤
  │                                            │
  ├─→ Stap 4 (Prompt)                         │
  │                                            ▼
  └─→ Stap 11 (AppToggle)          Stap 5 (Orchestrator)
                                               │
                                    Stap 6 (Heartbeat)
                                               │
                                    Stap 7 (Activator)
                                               │
                                    Stap 8 (Approval API)
                                               │
                                    ┌──────────┴──────────┐
                                    │                     │
                              Stap 9 (UI)          Stap 10 (Co-CEO)
```

Stappen 1, 4, 11 parallel. Stappen 2→3 sequentieel. Stap 5 wacht op 1+2. Stap 6 wacht op 2+3+4+5.

## Vergelijking: Multica vs COCREATORS Aanpak

| Aspect | Multica | COCREATORS |
|--------|---------|---------|
| Execution | Extern daemon spawnt CLI proces | In-process generateText() met scoped tools |
| Isolation | Eigen directory per task | Git worktree in build-workspaces/ |
| Git | Agent doet zelf git checkout via CLI | Workspace manager doet git worktree add |
| Review | PR op GitHub | Approval in Inbox met BuildApprovalCard |
| Activatie | Manuele merge | Automatische file copy + schema migrate + AppToggle |
| Rollback | Geen (git revert) | ModuleVersion snapshot + rollbackModule() |
| Human gate | Geen | Approval verplicht |
| Agent identity | Generiek (instructions veld) | Kevin met Soul System persona + team awareness |
| Multi-agent | Agent assigns issue to other agent | Alex orchestreert, Kevin bouwt, Mark reviewt, Jess automatiseert |

**COCREATORS's aanpak is fundamenteel veiliger** (human-in-the-loop), **rijker** (Soul System characters met expertise), en **meer geïntegreerd** (Inbox, Modules, AppToggle als unified flow) dan Multica's daemon+PR model.

## Character Rollen in Build Process

| Character | Rol |
|-----------|-----|
| **Alex/Linn** | Ontvangt opdracht → `build_app` → bewaakt voortgang |
| **Kevin** | DE bouwer. Schrijft code in geïsoleerde workspace |
| **Mark** | Optioneel: reviewt requirements VOOR build, reviewt resultaat NA build |
| **Jess** | Post-install: bouwt automatiseringen/routines voor de nieuwe module |

Alle andere characters (Sanne, Lisa, Max, Tim, Sophie, Tom, Victor) blijven GEBRUIKERS van gebouwde apps.

## Wat NIET Verandert

- Soul System: ongewijzigd
- Turn Planner / Turn Executor: ongewijzigd
- Handoff protocol: ongewijzigd
- Socket.IO transport: ongewijzigd
- Provider routing: ongewijzigd
- Brand Design System: ongewijzigd
- Alle bestaande apps: ongewijzigd
- Alle bestaande API routes: ongewijzigd

## Security Fixes (Uit V1, Nog Steeds Nodig)

Onafhankelijk van het builder-plan moeten deze security gaps ASAP dicht:

| # | Gap | Effort |
|---|-----|--------|
| S1 | WebSocket auth bypass (userId uit client payload) | S |
| S2 | Secret redaction (agent output kan credentials lekken) | S |
| S3 | Socket.IO CORS origin: '*' | S |
| S4 | HTML sanitization ontbreekt | S |
| S5 | CSP headers te los (unsafe-eval) | S |
