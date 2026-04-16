# Gaps Tussen Huidige en Target State

Concrete lijst van **wat ontbreekt** om van de huidige COCREATORS naar de target architecture te komen. Deze lijst is gebaseerd op de audit bottlenecks maar specifiek gefilterd op de visie vereisten.

## Gap categorieën

1. **Architectural gaps** — fundamentele design verschillen
2. **Feature gaps** — specifieke features die Chris noemde
3. **UX gaps** — terminal-free experience voor MKB
4. **Operational gaps** — install, update, self-healing

## Architectural gaps

### Gap 1: Twee gescheiden runtimes

**Huidig**: `cocreators-web` (Next.js) + `cocreatie-daemon` (server.js) als aparte processen met gedupliceerde code.

**Target**: één `cocreatie` gateway proces.

**Wat ontbreekt**:
- `/api/admin/chat/stream/route.ts` (Next.js equivalent van daemon's chat flow)
- Tool execution in Next.js API context (vs daemon's execSync approach)
- Migration path voor bestaande admin chat sessies (die op Socket.IO port 18800 praten)
- Strategy voor Socket.IO → Next.js streaming response compatibility

**Effort**: 2-3 sprints. Hoog risico (admin chat is dagelijks gebruik).

**Overlap met audit**: Breuklijn 1 en 2, Bottleneck #2.

### Gap 2: Geen plugin SDK voor providers

**Huidig**: hardcoded switch statements in `provider-routing.ts:66-79` en `streaming.ts:38-54`.

**Target**: declarative plugin pattern waar providers hun eigen behavior registreren.

**Wat ontbreekt**:
- `lib/providers/plugin-sdk.ts` interface definitie
- Plugin registry + loader
- Refactor van bestaande providers naar plugins
- Documentatie voor "hoe voeg ik een nieuwe provider toe"
- Backwards compat met huidige `ProviderDefinition` type

**Effort**: 1-2 sprints. Medium risico (grote refactor maar kan feature-flagged worden).

**Overlap met audit**: Breuklijn 4, Bottleneck #3.

### Gap 3: Geen CLI REPL (zelf‑hostend)

**Huidig**: `bin/cocreatie` delegeert naar externe `claude` of `claude-private` CLI die niet in de repo zit. Of `bin/cocreatiecli` gebruikt gebundelde 13MB `claude-engine.js`.

**Target**: eigen REPL in `lib/cli/repl.ts` die praat met de gateway HTTP API.

**Wat ontbreekt**:
- `lib/cli/repl.ts` — interactive REPL met Node.js readline of `pi-tui`
- `lib/cli/prompt.ts` — one-shot prompt mode
- Streaming response handler voor CLI (SSE reader)
- Color + formatting voor terminal
- History + recall (like `claude` CLI's ` history)
- Exit-on-error vs graceful recovery

**Effort**: 1 sprint. Medium risico.

**Overlap met audit**: Gedeeltelijk Bottleneck #2 (daemon refactor brengt dit mee).

## Feature gaps

### Gap 4: Geen `doctor` command

**Huidig**: `cocreatie /status` geeft een PM2 status + port checks. Geen fix suggesties, geen diepe diagnose.

**Target**: `cocreatie doctor` zoals OpenClaw's — diagnose + fix suggesties.

**Wat ontbreekt**:
- `/api/cocreatie/doctor/route.ts` — backend die checks uitvoert:
  - Gateway proces live?
  - DB reachable?
  - Alle ProviderConnection credentials eligible?
  - OAuth tokens nog geldig?
  - `.env` correct geconfigureerd?
  - Disk space?
  - Recent errors in logs?
- Fix suggesties: output commands die de user kan runnen om problemen op te lossen
- CLI client die de resultaten formatteert naar leesbaar output

**Effort**: 2-3 dagen. Laag risico (nieuwe feature, raakt geen bestaande code).

### Gap 5: Geen runtime model discovery voor directe providers

**Huidig**: alleen OpenRouter heeft runtime discovery (`/api/admin/openrouter/models/route.ts`).

**Target**: alle providers met `/v1/models` endpoint hebben runtime discovery.

**Wat ontbreekt**:
- `lib/providers/discovery.ts` — generic discovery helper
- Per-provider parser (OpenAI format, Anthropic format, Ollama `/api/tags` format)
- Cache management (per provider, TTL 5 min)
- Admin UI update om discovered modellen te tonen (niet alleen OpenRouter)
- Merge strategy tussen runtime + static registry modellen

**Effort**: 1 sprint. Laag risico.

**Overlap met audit**: Breuklijn 6.

### Gap 6: Geen Ollama / self-hosted provider support

**Huidig**: geen Ollama in registry. Alleen `custom-openai` / `custom-anthropic` als ontsnappingsluik, maar slecht gedocumenteerd.

**Target**: Ollama eerste klas in registry, UI hint voor "voeg een lokale Ollama toe", automatic model discovery via `/api/tags`.

**Wat ontbreekt**:
- Ollama `ProviderDefinition` in `registry.ts`:
  ```typescript
  {
    id: "ollama",
    name: "Ollama",
    group: "local",  // Nieuwe group
    authMethods: ["api-key"],  // Accepts any key
    baseUrl: "http://localhost:11434/v1",
    apiType: "openai-completions",
    models: [],  // Runtime discovery
  }
  ```
- Nieuwe "local" group in `GROUP_ORDER` in setup page
- UI wizard voor "add Ollama endpoint" met base URL input
- Model discovery via `/api/tags` (Ollama specific)
- Health check: ping `/api/version` voor verbinding test
- Documentatie in de admin UI: "Gebruik dit voor lokale LLMs op je LAN"

**Effort**: 1-2 dagen voor basics, 3-4 dagen voor polish.

**Overlap met audit**: Breuklijn 7.

### Gap 7: Geen cross-model fallback chain in gebruik

**Huidig**: `streamWithRetry` heeft `fallbackModels[]` parameter maar wordt bijna niet gebruikt. De meeste chat routes gebruiken `getModelForUser` + inline `streamText`.

**Target**: alle chat routes gebruiken de richer wrapper met cross-model fallback.

**Wat ontbreekt**:
- Chat route refactor naar `streamWithRetry` in plaats van `getModelForUser` + inline streamText
- Admin UI voor het configureren van fallback chain per Agent / per ChatSession
- Persistence: `Agent.fallbackModels String[]` field (nieuwe Prisma field)
- Default fallback chain in app settings (bv. `anthropic/claude-opus-4.6` → `openai/gpt-4o` → `google/gemini-2.5-pro`)
- Documentation "wat is een fallback chain"

**Effort**: 1-2 sprints.

**Overlap met audit**: Breuklijn indirect (`streamWithRetry` is geïmplementeerd maar niet gebruikt).

### Gap 8: Geen `models` subcommands in CLI

**Huidig**: geen model beheer via terminal. Alleen via browser admin UI.

**Target**: `cocreatie models list / set / scan / auth / fallbacks` zoals OpenClaw.

**Wat ontbreekt**:
- `/api/cocreatie/models/list/route.ts`
- `/api/cocreatie/models/set/route.ts`
- `/api/cocreatie/models/scan/route.ts` (triggert runtime discovery)
- `/api/cocreatie/models/fallbacks/route.ts`
- CLI client die deze endpoints aanroept en output formatteert
- Feature om admin de huidige default te zien + te wisselen zonder browser

**Effort**: 2-3 dagen na de discovery feature (Gap 5).

## UX gaps

### Gap 9: Curl install one-liner bestaat niet

**Huidig**: user moet git clone doen + manually cocreatie-cli linken + dan installer.sh runnen.

**Target**:
```bash
curl -fsSL https://install.cocreators.ai | bash
```

**Wat ontbreekt**:
- `install.sh` top-level script die:
  - Detecteer OS
  - Installeer Node.js als niet aanwezig (via Homebrew / apt / etc.)
  - Clone repo naar `~/cocreators/` of `/opt/cocreators/`
  - `npm install` in `app/` én `cocreatie-cli/` (nu alleen app/)
  - Run `cocreatie-cli/installer.sh`
  - Register service (launchd/systemd)
  - Start service
  - Print URLs
- Hosting voor `install.sh` op `install.cocreators.ai` (or github raw)
- Versie management (niet random branch checkout, maar een tagged release)
- Error recovery (als install halfway faalt, cleanup of resume?)
- SSL / security voor de curl download (signed script?)

**Effort**: 1 week voor een robuuste versie. Laag risico (nieuwe file, geen bestaande code change).

**Overlap met audit**: geen, dit is een geheel nieuwe feature.

### Gap 10: Geen systeem service registratie

**Huidig**: `installer.sh:226-229` roept `pm2 save` maar draait niet `pm2 startup`. Na een reboot zijn de processen weg tot user handmatig start.

**Target**: auto-start bij boot via launchd (Mac) of systemd (Linux).

**Wat ontbreekt**:
- Launchd plist template voor Mac:
  ```xml
  <?xml version="1.0" encoding="UTF-8"?>
  <plist version="1.0">
  <dict>
    <key>Label</key>
    <string>ai.cocreators.cocreatie</string>
    <key>ProgramArguments</key>
    <array>
      <string>/usr/local/bin/pm2-runtime</string>
      <string>start</string>
      <string>/path/to/cocreators/ecosystem.config.js</string>
    </array>
    <key>RunAtLoad</key>
    <true/>
    <key>KeepAlive</key>
    <true/>
  </dict>
  </plist>
  ```
- Systemd unit template voor Linux:
  ```ini
  [Unit]
  Description=COCREATORS cocreatie gateway
  After=network.target
  
  [Service]
  Type=forking
  User=cocreators
  ExecStart=/usr/bin/pm2 start /opt/cocreators/ecosystem.config.js
  ExecStop=/usr/bin/pm2 stop all
  Restart=on-failure
  
  [Install]
  WantedBy=multi-user.target
  ```
- Install script extension die deze templates kopieert naar juiste locatie
- Uninstall script die ze weer verwijdert

**Effort**: 3-4 dagen. Laag risico maar vereist OS-specific testing.

### Gap 11: Admin Chat is beperkt tot daemon's 8 tools

**Huidig**: Admin Chat (via daemon) kan alleen 8 tools: read_file, write_file, edit_file, bash, glob, grep, listFiles, dbQuery.

**Target**: Admin Chat kan **alles** wat de admin UI kan. Natural language voor provider connect, model switch, user management, budget config, etc.

**Wat ontbreekt**:
- Tool catalog voor Admin Chat AI met de nieuwe `/api/cocreatie/*` endpoints
- Tool definitions die de AI begrijpt:
  ```typescript
  {
    name: 'connect_provider',
    description: 'Initiate OAuth or API key connection for an AI provider',
    parameters: {
      provider: { type: 'string', enum: ['openai', 'anthropic', ...] },
      authType: { type: 'string', enum: ['oauth', 'api_key'] },
    }
  }
  ```
- Permission flow (welke tools mag welke user aanroepen)
- UI voor "tool confirmed" flow (bv. OAuth redirect, API key paste)
- Context injection voor de AI: huidige providers, enabled models, recent errors
- Betere system prompt voor natural language handling

**Effort**: 2-3 sprints. Grote UX inspanning.

### Gap 12: Geen onboarding UX voor terminal users

**Huidig**: `installer.sh` opent browser. Op een headless VPS (zonder GUI) is dit niet nuttig.

**Target**: `cocreatie onboard` als CLI-based onboarding flow voor headless scenarios.

**Wat ontbreekt**:
- CLI wizard die de vragen uit `/setup` flow in de terminal stelt
- OAuth device flow support (user copieert code, opent URL in andere browser)
- API key input via terminal
- Progress + success/failure feedback
- Terugschrijven naar zelfde DB als de browser flow

**Effort**: 1 week. Medium complexiteit (OAuth flows in terminal zijn fiddly).

## Operational gaps

### Gap 13: Geen auto-update via Admin Chat

**Huidig**: `/update` command bestaat in `bin/cocreatie` — git pull + build + pm2 reload. Alleen via terminal.

**Target**: "Bob, update COCREATORS" in Admin Chat → gateway runt update flow → streamt progress terug.

**Wat ontbreekt**:
- `/api/cocreatie/update/route.ts` — triggert git pull + build + reload
- Streaming progress events naar de chat
- Rollback op build failure (logic bestaat al in bash, port naar Node)
- Permission check (alleen admin mag updaten)
- Race condition handling (niet twee updates tegelijk)
- Backup voor update (snapshot DB)

**Effort**: 1 sprint.

### Gap 14: Geen self-healing bij errors

**Huidig**: als de daemon crasht, restart PM2 het automatisch, maar als de DB corrupt is of credentials verdwijnen, geen recovery.

**Target**: Admin Chat kan self-healing acties suggereren: "Je Anthropic token is expired, wil je hem refreshen?" → klik ja → gateway doet refresh.

**Wat ontbreekt**:
- Detection logic voor common issues (expired tokens, DB corruption, etc.)
- Push notifications naar Admin Chat van de gateway
- Suggested fixes als chat messages
- One-click execution van fix acties

**Effort**: 2 sprints. Vereist integratie tussen `doctor` (Gap 4), Admin Chat (Gap 11), en background monitoring.

### Gap 15: Geen backup/restore UX

**Huidig**: `cocreatie /backup` = `cp dev.db`. Geen restore flow.

**Target**: backup + restore via Admin Chat. "Bob, maak een backup" → file download of cloud upload. "Bob, herstel backup van 3 maart" → selecteer file → restore.

**Wat ontbreekt**:
- `/api/cocreatie/backup/route.ts` — returnt backup file of uploadt naar cloud
- `/api/cocreatie/restore/route.ts` — upload backup, restore DB
- Backup lijst beheer (rotation, retention)
- Cross-env portability (SQLite ↔ Postgres)
- Encryption van backups
- Cloud storage integratie (optional)

**Effort**: 2 sprints.

## Samengevatte prioritering

**Essentieel voor de visie** (moet er zijn om "terminal-free" te claimen):
1. Gap 9 (curl install)
2. Gap 10 (systeem service)
3. Gap 4 (doctor command)
4. Gap 13 (auto-update via Admin Chat)

**Belangrijk voor MKB-friendliness**:
5. Gap 6 (Ollama support — veel MKB wil lokaal)
6. Gap 11 (Admin Chat alles via natural language)
7. Gap 14 (self-healing)

**Architectuur fundament voor de rest**:
8. Gap 1 (daemon unificatie)
9. Gap 2 (plugin SDK)
10. Gap 3 (CLI REPL)

**Nice to have**:
11. Gap 5 (runtime discovery voor direct providers)
12. Gap 7 (cross-model fallback in gebruik)
13. Gap 8 (CLI models subcommands)
14. Gap 12 (headless onboarding)
15. Gap 15 (backup/restore UX)

## Status

**Geen van deze gaps is actief gefixed op 9 april 2026.**

Deze docs zijn beschrijvend, niet prescriptief. Chris heeft "niks bouwen" gezegd. Als in de toekomst wel werk wordt gedaan, gebruik deze lijst als startpunt voor planning.

## Overlap met audit

Veel gaps overlappen met de audit bottlenecks:

| Gap | Overlapt met |
|---|---|
| Gap 1 (daemon unificatie) | Bottleneck #2, Breuklijn 1-2 |
| Gap 2 (plugin SDK) | Bottleneck #3, Breuklijn 4 |
| Gap 5 (runtime discovery) | Breuklijn 6 |
| Gap 6 (Ollama) | Breuklijn 7 |
| Gap 11 (Admin Chat alles) | Breuklijn 8 (guardrails enforcement) |

Het **niet** overlappen:
- Gap 4 (doctor) — nieuwe feature
- Gap 9 (curl install) — nieuwe feature
- Gap 10 (systeem service) — nieuwe feature
- Gap 13 (auto-update via chat) — nieuwe feature
- Gap 15 (backup/restore UX) — nieuwe feature

## Cross-references

- Chris's volledige visie: `chris-vision.md`
- Technische target: `target-architecture.md`
- Audit bottlenecks die parallel lopen: `../09-audit/bottlenecks.md`
- Huidige staat om vanaf te migreren: `../00-overview/status-summary.md`
