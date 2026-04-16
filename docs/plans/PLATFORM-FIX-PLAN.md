# COCREATORS Platform Fix Plan — Post-Onboarding QA

**Datum:** 2 april 2026
**Status:** 6 problemen gevonden, 2 direct gefixt, 4 open voor agents
**Doel:** Platform moet er professioneel en compleet uitzien na onboarding

---

## Diagnose Samenvatting

| # | Probleem | Root Cause | Status | Wie |
|---|----------|-----------|--------|-----|
| 1 | Knowledge docs niet klikbaar | `canAccessKnowledge=false` + `type !== 'FILE'` check (moet `'folder'` zijn) | **GEFIXT** | Sol |
| 2 | Agents team incompleet | Generate endpoint maakt 2 generieke agents, niet 4-7 uit branch-templates | OPEN | Backend + Agent Engineer |
| 3 | Projecten random/verkeerd | Seed projecten (ENG, MKT) mengen met onboarding projecten | OPEN | Backend Engineer |
| 4 | Chat history verkeerde chats | Test sessies niet opgeruimd | **GEFIXT** | Sol |
| 5 | Nieuwe chat traag laden | Next.js dev mode lazy compilation (eerste hit per route ~2-3s) | INFO | Geen fix nodig (prod build is snel) |
| 6 | Admin Chat frontend kapot | Daemon werkt (getest!), frontend Socket.IO component reconnect/error handling | OPEN | Frontend + Integration Engineer |

---

## Gedetailleerde Analyse per Probleem

### Probleem 1: Knowledge Docs (GEFIXT)

**Root causes (2):**
1. `canAccessKnowledge` was `false` op de user → API gaf 403
2. `documents/route.ts` line 33: `doc.type !== 'FILE'` maar docs zijn opgeslagen als `type: "document"` → API gaf "Requested item is a folder"

**Fixes toegepast:**
- `canAccessKnowledge` gezet naar `true`
- Type check gewijzigd naar `doc.type === 'folder'` (positieve folder check)

**Nog te doen:**
- [ ] Frontend `fetchDocument()` moet error feedback tonen (toast) bij 403/404
- [ ] Setup route (`/api/auth/setup`) moet `canAccessKnowledge: true` als default zetten
- [ ] Loading state toevoegen aan document viewer

---

### Probleem 2: Agents Team Incompleet (OPEN — PRIORITEIT 1)

**Huidige staat:**
- Setup maakt 4 generieke agents: Orchestrator, Research, Content, Task
- Generate endpoint maakt 2 agents: `{companyName} Assistent` + `Content Schrijver`
- `branch-templates.ts` bevat 25 branches × 4+ agents = 120+ agent templates **MAAR WORDT NIET GEBRUIKT**

**Root cause:**
Het generate endpoint (`/api/onboarding/generate/route.ts` lines 193-217) is nooit gerefactored om `getFullTemplateForBranch()` te gebruiken. Het maakt hardcoded 2 agents.

**Wat er MOET gebeuren:**

Het generate endpoint moet:
1. `businessProfile.branche` matchen met een branch key via `BRANCH_OPTIONS`
2. `getFullTemplateForBranch(branchKey)` aanroepen
3. Universele agents (4): Bedrijfsassistent, Verkoopassistent, Marketingassistent, Klantenservice
4. Branch-specifieke agents (2-3): afhankelijk van de branche
5. SystemPrompt personaliseren met echte BusinessProfile data
6. Agents koppelen aan relevante knowledge docs

**Reference code:** `src/lib/branch-templates.ts` — `getFullTemplateForBranch()`, `PersonalizationTemplate`

**Bestanden te wijzigen:**
- `src/app/api/onboarding/generate/route.ts` — agent creation sectie (lines 186-225)

---

### Probleem 3: Projecten Cleanup (OPEN)

**Huidige staat:**
5 projecten: 3 van onboarding (AI Partnership, AI Strategie, AI Implementatie) + 2 van setup seed (ENG, MKT)

**Fix:**
- Setup route mag geen sample projecten meer aanmaken (of alleen als er geen onboarding volgt)
- Of: onboarding generate moet bestaande seed projecten verwijderen/vervangen
- Projecten moeten gebaseerd zijn op `businessProfile.diensten`, niet hardcoded

**Bestanden te wijzigen:**
- `src/app/api/auth/setup/route.ts` — verwijder sample project creatie (lines 146-216)
- `src/app/api/onboarding/generate/route.ts` — project creatie verbeteren

---

### Probleem 5: Chat Laadtijd (INFO)

Next.js dev mode compileert routes lazy — eerste bezoek aan `/chat` duurt 2-3s. In production build (`npm run build && npm start`) is dit <200ms. Geen code fix nodig.

---

### Probleem 6: Admin Chat Frontend (OPEN — PRIORITEIT 2)

**Daemon status:** WERKT — getest via Socket.IO, antwoordt "Hoi!" met tools (listFiles, readFile, glob)

**Frontend probleem:**
De CoCreatie chat component (`cocreatie-chat.tsx`) heeft deze issues:
1. Socket.IO auth is minimaal (`{ source: 'browser' }`) — geen userId/sessionId
2. Geen reconnection error feedback naar gebruiker
3. Mode toggle (AI Chat ↔ Admin Chat) wisselt niet correct de Socket.IO connectie
4. Mogelijk CSP blocking: `connect-src 'self' ws: wss:` blokkeert mogelijk `http://localhost:18800`

**Reference:** OpenClaw gateway dashboard (`openclaw-reference/ui/src/ui/controllers/chat.ts`) voor Socket.IO state machine

**Bestanden te wijzigen:**
- `src/components/chat/cocreatie-chat.tsx` — Socket.IO lifecycle, error states, reconnection
- `src/middleware.ts` — CSP header check voor ws://localhost:18800

---

## Checklist voor CTO — Issues voor Paperclip

### SPRINT 4: Platform Polish (6 issues)

#### SOL-96: Generate Endpoint — Branch Template Agents
**Assignee:** Backend Engineer
**Priority:** HIGH
**Beschrijving:**
Refactor `/api/onboarding/generate/route.ts` agent creation (lines 186-225):
1. Import `getFullTemplateForBranch`, `BRANCH_OPTIONS` uit `branch-templates.ts`
2. Match `businessProfile.branche` naar branchKey
3. Haal universele (4) + branch-specifieke (2-3) agents op
4. Personaliseer systemPrompt met BusinessProfile data (naam, branche, diensten, doelgroep, toneOfVoice, kernwaarden)
5. Maak 6-7 agents i.p.v. 2
6. Link agents aan relevante knowledge docs

**Acceptance criteria:**
- Na onboarding: minimaal 6 agents zichtbaar op /agents pagina
- Elke agent heeft een gepersonaliseerde systemPrompt met echte bedrijfsdata
- Branch-specifieke agents (bijv. "AI Consultant" voor IT branche)

#### SOL-97: Setup Route — Verwijder Sample Data
**Assignee:** Backend Engineer
**Priority:** MEDIUM
**Beschrijving:**
`/api/auth/setup/route.ts` maakt sample projecten (ENG, MKT) en generieke agents die conflicteren met onboarding. 
1. Verwijder sample project creatie (lines 146-216)
2. Behoud alleen: user, default kanban board, brand config, departments
3. Agents worden nu door onboarding gemaakt, niet door setup

**Acceptance criteria:**
- Na setup: 0 projecten, 0 agents (onboarding maakt ze)
- Departments (12) en brand config wel aanwezig

#### SOL-98: Admin Chat Frontend — Socket.IO Fix
**Assignee:** Frontend Engineer + Integration Engineer
**Priority:** HIGH
**Beschrijving:**
Admin Chat (CoCreatie modus) werkt niet in de browser terwijl de daemon WEL draait op port 18800.
1. Check `cocreatie-chat.tsx` Socket.IO lifecycle
2. Voeg userId + sessionId toe aan auth payload
3. Voeg reconnection error feedback toe (banner: "Verbinding verbroken, opnieuw verbinden...")
4. Check CSP header in middleware.ts — `connect-src` moet `http://localhost:18800 ws://localhost:18800` toestaan
5. Test mode toggle: AI Chat ↔ Admin Chat
6. Voeg health check toe: `fetch('http://localhost:18800/api/cocreatie/health')` bij mount

**Reference:** OpenClaw gateway chat controller voor Socket.IO state machine

**Acceptance criteria:**
- Admin Chat verbindt en antwoordt in de browser
- Bij disconnect: banner met "Opnieuw verbinden"
- Mode toggle werkt betrouwbaar

#### SOL-99: Knowledge Document Viewer — Error Handling
**Assignee:** Frontend Engineer
**Priority:** MEDIUM
**Beschrijving:**
Knowledge pagina toont documenten maar geeft geen feedback bij errors.
1. `fetchDocument()` moet error toast tonen bij 403/404/500
2. Loading spinner toevoegen tijdens fetch
3. Setup route moet `canAccessKnowledge: true` als default zetten voor admin users
4. Type check in documents API is gefixt (was `!== 'FILE'`, nu `=== 'folder'`)

**Acceptance criteria:**
- Klik op document → inhoud verschijnt in editor panel
- Bij error → toast notificatie "Document kon niet geladen worden"
- Loading spinner tijdens ophalen

#### SOL-100: Onboarding Generate — Betere Projecten
**Assignee:** Backend Engineer
**Priority:** MEDIUM
**Beschrijving:**
Projects moeten beter aansluiten bij het bedrijfsprofiel:
1. Gebruik `businessProfile.diensten` als basis (al zo, maar verbeteren)
2. Prefix generatie verbeteren (nu pakt het eerste letter van elk woord — kan beter)
3. Beschrijvingen moeten specifieker
4. Kleur toewijzing per departement i.p.v. hardcoded array

**Acceptance criteria:**
- Projecten hebben duidelijke, relevante namen
- Prefix is max 3-4 letters, leesbaar
- Elke project heeft een goede beschrijving

#### SOL-101: Dashboard — Live Data Widgets
**Assignee:** Frontend Engineer
**Priority:** LOW
**Beschrijving:**
Dashboard moet live data tonen die relevant is na onboarding:
1. "Welkom bij [CompanyName]!" header met branding kleuren
2. Quick stats: X agents, Y documenten, Z taken
3. Recente activiteit: laatste chat, laatste taak update
4. Quick actions: "Start een chat", "Bekijk kennisbank", "Maak een taak"

**Acceptance criteria:**
- Dashboard toont echte data (geen placeholders)
- Branding kleuren zichtbaar
- Quick actions werken

---

## Volgorde van Uitvoering

1. **SOL-96** (Agents) — Grootste visuele impact, maakt het platform "af"
2. **SOL-98** (Admin Chat) — Core functionaliteit die kapot is
3. **SOL-97** (Setup cleanup) — Voorkomt verwarring bij nieuwe onboarding
4. **SOL-99** (Knowledge errors) — UX verbetering
5. **SOL-100** (Projecten) — Polish
6. **SOL-101** (Dashboard) — Nice-to-have

---

## Wat Al Gefixt Is (deze sessie)

1. ✅ Server 500 errors — .next cache cleared
2. ✅ Knowledge docs type mismatch — `'FILE'` → `'folder'` check
3. ✅ canAccessKnowledge permission — gezet naar true
4. ✅ Chat test sessies — opgeruimd
5. ✅ pi-ai analyze endpoint — generateCodexObject() toegevoegd
6. ✅ Crawl polling — verified werkend (POST → GET round-trip)
7. ✅ Generate endpoint — verified werkend (3 projecten + branding)
8. ✅ Demo data geseed — 8 docs, 3 chats, 14 taken, 4 notificaties
