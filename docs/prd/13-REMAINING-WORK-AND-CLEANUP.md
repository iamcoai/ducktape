# PRD 13 — Remaining Work & Cleanup

## Status: Active — Master checklist voor wat nog moet en wat weg moet

---

## DEEL 1: WAT NOG GEBOUWD MOET WORDEN

### 🔴 Kritiek (Moet werken voor oplevering)

#### 1. CoCreatie CLI → Frontend Chat Integratie (PRD-12 Fase 4)
De admin moet vanuit de browser chat de CLI kunnen besturen.
- [ ] Socket.IO server in cocreatie-daemon op port 18800
- [ ] Admin chat toggle in frontend: "AI Chat" ↔ "CoCreatie CLI"
- [ ] WebSocket client in chat page die naar daemon praat
- [ ] Streaming rendering van CLI output (code blocks, file diffs, bash output)
- [ ] Tool indicators (welk bestand wordt gelezen/geschreven)
- [ ] Alleen zichtbaar voor ADMIN role

#### 2. Chat Streaming Fix
De chat op `/chat` geeft 307 (auth redirect) bij niet-ingelogde API calls.
- [ ] Test chat streaming met ingelogde admin
- [ ] Verify dat OpenAI OAuth tokens correct worden gebruikt voor directe API calls
- [ ] Test model selector — toont het de juiste modellen?
- [ ] Test @document mention in chat

#### 3. Website Crawl Verbeteringen
- [ ] Crawl timeout verhogen van 5 min naar 15 min (grote websites)
- [ ] "Other" categorie te groot — meer URL patronen toevoegen voor services/inspections
- [ ] Page titles: sommige documenten heten nog "Cocreators" — title extraction verbeteren
- [ ] Crawl wizard: error state → terug knop werkt nu, maar UX verbeteren
- [ ] Progress indicator: toon geschatte resterende tijd accurater
- [ ] Crawl resultaten: toon preview van content in de knowledge review stap

#### 4. Knowledge Base UX
- [ ] Document openen crashte eerder (tags string vs array) — verify fix werkt
- [ ] Zoekfunctie in knowledge base — test full-text search
- [ ] Grote bestanden (2000+ woorden) — performance check
- [ ] Versie historie viewer — test of het werkt na edits

#### 5. Permissions Doorvoeren
AccessGrant model is gebouwd maar nog niet overal geïntegreerd.
- [ ] Knowledge files: check `hasAccess()` bij GET
- [ ] Kanban tasks: check `hasAccess()` bij project toegang
- [ ] Agents: check `hasAccess()` bij execute
- [ ] Analytics: admin-only check toevoegen

---

### 🟡 Belangrijk (Moet werken voor goede UX)

#### 6. Onboarding Polish
- [ ] URL input: `https://` prefix staat er nu vast voor — verify werkt
- [ ] OAuth flow: test met Google (naast OpenAI die werkt)
- [ ] Anthropic API key: test of `sk-ant-` validatie werkt
- [ ] Stap 3 (Team): test OpenRouter key opslaan
- [ ] Na onboarding: seed departments + sample project (nu alleen bij `npx tsx seed.ts`)
- [ ] Error messages: toon gebruikersvriendelijke foutmeldingen

#### 7. Admin Panel
- [ ] Client Setup: "Refresh Knowledge Base" knop — test of het oude docs wist en opnieuw scraped
- [ ] Branding tab: test of branding data correct wordt geladen uit DB (niet mock)
- [ ] Users tab: test create, edit, delete user
- [ ] AI Provider: test alle 7 sub-tabs met echte data
- [ ] Audit trail: test of document views/edits correct worden gelogd

#### 8. Projects & Kanban
- [ ] Board view: DnD werkt niet meer (was gerefactored) — test en fix
- [ ] List view: klikken op rij → task detail panel opent
- [ ] Timeline view: alleen zichtbaar als taken start/end dates hebben
- [ ] Calendar view: navigatie per maand + taken op juiste dag
- [ ] Task nummering: verify MKT-1, MKT-2 etc. werkt bij nieuwe taken
- [ ] Subtasks: test parentTaskId relatie
- [ ] Agent execution op tasks: "Run Agent" → approve/reject flow

#### 9. Notifications
- [ ] Test: maak een agent taak aan → na completion verschijnt notificatie
- [ ] Bell badge: poll elke 30s → toon unread count
- [ ] "Alles gelezen" knop
- [ ] Notificatie klikken → navigeert naar juiste pagina

#### 10. Dashboard
- [ ] Verify alle widgets tonen echte data
- [ ] Agent status: toont correcte IDLE/RUNNING/ERROR status
- [ ] Recent Agent Tasks: toont taken met status + timestamp
- [ ] Quick actions: "New Chat" en "New Task" links werken

---

### 🟢 Nice to Have (Post-launch verbeteringen)

#### 11. CoCreatie CLI Daemon Features (PRD-12 Fase 2-6)
- [ ] Daemon: Socket.IO server die berichten ontvangt van frontend
- [ ] Terminal client: interactieve modus met readline
- [ ] Self-update: `cocreatie /update` met rollback bij failed build
- [ ] Scheduled tasks: cron-achtige taken via PM2
- [ ] Health monitoring: auto-recovery bij crash
- [ ] SSL/HTTPS: voor remote access buiten localhost

#### 12. Chat Features (P1/P2 uit PRD-09)
- [ ] Regenerate met ander model
- [ ] Message branching/siblings
- [ ] Thumbs up/down rating
- [ ] LaTeX rendering
- [ ] File upload/attachments
- [ ] Slash commands
- [ ] Voice input (STT)
- [ ] Follow-up suggestions
- [ ] Keyboard shortcuts

#### 13. Analytics Uitbreiding (PRD-11 Laag 6)
- [ ] Knowledge usage tracking (views per doc, searches per dag)
- [ ] Task completion rate (succeeded/failed/cancelled)
- [ ] Kanban velocity (tasks completed per week)
- [ ] Recharts grafieken (momenteel alleen tabellen)
- [ ] CSV export

#### 14. Mobile Responsive
- [ ] Bottom tab navigation < 48rem
- [ ] Chat interface mobile UX
- [ ] Projects/Kanban mobile view
- [ ] Knowledge base mobile view

#### 15. Docker Deployment
- [ ] Dockerfile updaten voor CoCreatie CLI
- [ ] docker-compose.yml updaten met PM2
- [ ] PostgreSQL in productie (niet SQLite)
- [ ] Environment variabelen documenteren
- [ ] Health check endpoints

---

## DEEL 2: WAT VERWIJDERD MOET WORDEN

### 🗑️ Reference Repos (383MB totaal — niet meer nodig)
We hebben alle code eruit gehaald die we nodig hadden. Deze repos nemen 383MB in beslag.

```bash
# Verwijder reference repos (383MB vrijmaken)
rm -rf openclaw-reference/         # 164MB
rm -rf open-webui-reference/       # 155MB
rm -rf context-hub-reference/      # 26MB
rm -rf openviking-reference/       # 38MB
```

#### Reeds in .gitignore:
```
openclaw-reference/
open-webui-reference/
context-hub-reference/
openviking-reference/
```

### 🗑️ Claude Code Source Dump (23MB)
Geëxtraheerde source die nu in cocreatie-cli/claude-engine.js zit.

```bash
rm -rf claude-code-source/         # 23MB
```

### 🗑️ Temp Files
```bash
rm -rf /tmp/claude-code-npm/
rm -rf /tmp/claude-private/
rm -rf /tmp/package/
rm -f /tmp/mariozechner-pi-ai-*.tgz
```

### 🗑️ Dead Code in Codebase

#### Admin Page — Mock data comments
`src/app/admin/page.tsx` regel 65-68: `/* mock data removed */` comment kan weg.

#### Legacy Kanban Route
`src/app/kanban/page.tsx` — oude standalone kanban page. Nu vervangen door `/projects/[id]/board`.
Optie: redirect `/kanban` → `/projects` of verwijder de page.

#### Onboarding — Oude Quick Scan
De "Quick Scan" functionaliteit in admin Client Setup was mock-based en is vervangen door Deep Analyse.
Check of er nog oude scrape mock code staat.

#### Unused Imports
Build is clean (0 errors) maar check op unused dependencies in package.json:
```bash
npx depcheck
```

### 🗑️ Duplicate PRDs
- `docs/prd/prd-009-openrouter-admin.md` — duplicaat van info in `09-OPEN-WEBUI-CHAT-FEATURES.md` en CLAUDE.md
- `docs/openrouter-admin-integration.md` — verouderd, info staat nu in CLAUDE.md
- `docs/openrouter-api-reference.md` — externe referentie, niet ons document
- `docs/claude-plugins-skills-referentie.md` — Brian's Windows paden, niet relevant voor dit project

### 🗑️ Superpowers Plans (na implementatie)
Na voltooiing kunnen deze weg:
- `docs/superpowers/plans/2026-03-30-oauth-provider-onboarding.md` — ✅ geïmplementeerd
- `docs/superpowers/plans/2026-03-31-access-control-knowledge-agents.md` — ✅ geïmplementeerd
- `docs/superpowers/specs/2026-03-30-oauth-provider-onboarding-design.md` — ✅ gebouwd

---

## DEEL 3: OPTIMALISATIES

### Performance
- [ ] SQLite → PostgreSQL migratie voor productie
- [ ] Knowledge base search: overweeg FTS5 extension voor SQLite full-text search
- [ ] Image optimalisatie: Next.js Image component waar nodig
- [ ] Bundle size: check of alle dependencies nodig zijn
- [ ] PM2 cluster mode: meerdere Next.js instances voor hogere throughput

### Security
- [ ] Rate limiting op API routes
- [ ] Input sanitization met Zod op alle POST/PATCH/PUT routes
- [ ] CORS configuratie voor productie
- [ ] Content Security Policy headers
- [ ] Dependency audit: `npm audit`

### Code Kwaliteit
- [ ] ESLint strict mode: fix alle warnings
- [ ] Consistent error handling: alle API routes met try/catch + logging
- [ ] TypeScript strict: check for `any` types die weg kunnen
- [ ] Component decomposition: admin/page.tsx is 800+ regels — split in subcomponenten
- [ ] Test suite: Vitest + React Testing Library setup

---

## Prioriteit Volgorde

1. **Chat streaming testen** — core functionaliteit moet werken
2. **Reference repos verwijderen** — 383MB vrijmaken
3. **Onboarding polish** — eerste indruk moet perfect zijn
4. **Knowledge base UX** — documenten openen/editen moet foutloos werken
5. **CoCreatie CLI → Frontend** — admin moet CLI vanuit browser kunnen besturen
6. **Projects/Kanban testen** — alle 4 views moeten werken
7. **Docker deployment** — voor oplevering aan klanten
8. **Mobile responsive** — voor medewerkers op telefoon
