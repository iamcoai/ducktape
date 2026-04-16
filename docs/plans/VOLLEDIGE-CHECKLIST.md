# COCREATORS — Volledige Checklist: Wat Ontbreekt

**Datum:** 2 april 2026
**Bron:** Volledige audit van 4 parallelle agents + handmatige API tests + browser walkthrough

---

## A. ONBOARDING GENERATE PIPELINE — Code bestaat, niet aangesloten

### A1. Generate endpoint moet branch-templates gebruiken
- [ ] Import `getFullTemplateForBranch`, `fillTemplate`, `BRANCH_OPTIONS` uit `branch-templates.ts`
- [ ] Match `businessProfile.branche` naar branch key via `BRANCH_OPTIONS`
- [ ] Haal universele templates op (4 agents, 5 docs, 5 departments, 2 projects)
- [ ] Haal branch-specifieke templates op (2-3 agents, 3-8 docs, 2+ departments, 1+ projects)
- [ ] Personaliseer elke `systemPromptTemplate` met `fillTemplate()` en BusinessProfile data (naam, branche, diensten, doelgroep, toneOfVoice, kernwaarden)
- [ ] Maak 6-7 agents i.p.v. 2 hardcoded
- [ ] Link agents aan relevante knowledge docs via `knowledgeDocs` array
- **Bestand:** `src/app/api/onboarding/generate/route.ts` lines 186-225
- **Reference:** `src/lib/branch-templates.ts` lines 4446-4475

### A2. Generate endpoint moet template knowledge docs aanmaken
- [ ] Maak UNIVERSAL_DOCUMENTS (8 stuks: Bedrijfsprofiel, FAQ, Marketing Strategie, Organisatie, Bedrijfsdoelen)
- [ ] Maak branch-specifieke docs (3-8 per branche)
- [ ] Gebruik `fillTemplate()` om placeholders te vullen met bedrijfsdata
- [ ] Maak folder structuur aan per categorie (Bedrijf, Strategie, Marketing, etc.)
- [ ] Zet juiste metadata: tags, category, abstract, keywords, language, wordCount
- **Bestand:** `src/app/api/onboarding/generate/route.ts` — nieuwe sectie toevoegen
- **Reference:** `src/lib/branch-templates.ts` lines 83-461 (UNIVERSAL), per branch sectie

### A3. Generate endpoint moet template departments aanmaken
- [ ] Maak 5 universele departments (Directie, Verkoop, Marketing, Administratie, Klantenservice)
- [ ] Maak 2+ branch-specifieke departments
- [ ] Koppel aan bestaande departments of maak nieuwe aan (upsert op slug)
- **Bestand:** `src/app/api/onboarding/generate/route.ts`
- **Reference:** `src/lib/branch-templates.ts` lines 410-460

### A4. Generate endpoint moet template projects aanmaken
- [ ] Maak 2 universele projects (Marketing & Communicatie, Bedrijfsvoering)
- [ ] Maak 1+ branch-specifieke projects
- [ ] Met kanban boards (5 kolommen)
- [ ] Betere prefix generatie (max 3-4 letters, leesbaar)
- **Bestand:** `src/app/api/onboarding/generate/route.ts` lines 110-184

### A5. Setup route opruimen (conflicteert met onboarding)
- [ ] Verwijder sample project creatie uit setup (ENG, MKT projecten)
- [ ] Verwijder generieke agent creatie uit setup (Orchestrator, Research, Content, Task)
- [ ] Behoud: user, default kanban board, brand config, departments (12)
- [ ] Zet `canAccessKnowledge: true` als default voor admin users
- **Bestand:** `src/app/api/auth/setup/route.ts` lines 56-216

### A6. Scale-based filtering
- [ ] Lees `businessProfile.aantalMedewerkers` in generate endpoint
- [ ] <10 FTE: 4-5 agents (universeel only), simpelere docs
- [ ] 10-50 FTE: 6-7 agents (universeel + branch), meer docs
- [ ] 50+ FTE: 7+ agents, volledige documentatie
- **Bestand:** `src/app/api/onboarding/generate/route.ts`

---

## B. NEDERLANDSE VERTALINGEN (B1 niveau)

### B1. Sidebar labels
- [x] ~~Dashboard → Overzicht~~ GEFIXT
- [x] ~~Chat → AI Chat~~ GEFIXT
- [x] ~~Projects → Mijn Projecten~~ GEFIXT
- [x] ~~Knowledge → Mijn Kennisbank~~ GEFIXT
- [x] ~~Agents → Mijn AI Assistenten~~ GEFIXT
- [x] ~~Routines → Automatische Taken~~ GEFIXT
- [x] ~~Analytics → Statistieken~~ GEFIXT
- [x] ~~Settings → Instellingen~~ GEFIXT
- [x] ~~Admin → Beheer~~ GEFIXT

### B2. "Agent" → "Assistent" overal in UI
- [ ] `/agents/page.tsx` — page title, alle labels, status teksten
- [ ] `/goals/page.tsx` — level labels: "Agent" → "Assistent" (line 460)
- [ ] `/approvals/page.tsx` — "AI-agent verzoeken" → "AI-assistent verzoeken" (line 291)
- [ ] `/routines/page.tsx` — "Agent" in labels en placeholders (lines 471, 481)
- [ ] `/analytics/page.tsx` — "Agent Performance" → "Assistent Prestaties"
- [ ] Mobile nav — "Agents" → "Assistenten"
- [ ] Alle API responses die "agent" tonen in de UI

### B3. Agents pagina volledig vertalen
- [ ] Page header: "Agents" → "Mijn AI Assistenten"
- [ ] Status labels: "IDLE" → "Inactief", "RUNNING" → "Bezig", "ERROR" → "Fout"
- [ ] Alle knoppen en formulieren naar Nederlands
- [ ] Agent cards: beschrijvingen in het Nederlands
- **Bestand:** `src/app/agents/page.tsx`

### B4. Analytics pagina vertalen
- [ ] "Usage Analytics" → "Gebruik & Statistieken"
- [ ] "Total Spend" → "Totale Kosten"
- [ ] "Total Tokens" → "Totaal Verbruik"
- [ ] "Active Users" → "Actieve Gebruikers"
- [ ] "Most Active Agent" → "Meest Actieve Assistent"
- [ ] "Usage per Model" → "Gebruik per Model"
- [ ] "Agent Performance" → "Assistent Prestaties"
- **Bestand:** `src/app/analytics/page.tsx`

### B5. Settings pagina vertalen
- [ ] "Settings" → "Instellingen"
- [ ] "Profile" → "Profiel"
- [ ] "Name" → "Naam", "Email" → "E-mailadres"
- [ ] "Save Profile" → "Opslaan"
- [ ] "API Keys" → "API Sleutels"
- [ ] "Appearance" → "Uiterlijk"
- [ ] "Light/Dark/System" → "Licht/Donker/Systeem"
- [ ] "Danger Zone" → "Gevarenzone"
- [ ] "Delete Account" → "Account Verwijderen"
- [ ] Alle knoppen: "Cancel" → "Annuleren", "Save" → "Opslaan"
- **Bestand:** `src/app/settings/page.tsx`

### B6. Admin pagina vertalen
- [ ] "Admin Panel" → "Beheerpaneel"
- [ ] Tab "Client Setup" → "Configuratie"
- [ ] Tab "Branding" → "Huisstijl"
- [ ] Tab "Users" → "Gebruikers"
- [ ] Tab "AI Provider" → "AI Providers"
- [ ] Tab "Audit Trail" → "Logboek"
- [ ] Subtekst: "Configure your workspace..." → "Configureer je werkruimte..."
- **Bestand:** `src/app/admin/page.tsx`

### B7. Projects pagina vertalen
- [ ] Page header: "Projects" → "Projecten"
- [ ] Subtekst vertalen naar Nederlands
- [ ] View labels: "Board" → "Bord", "List" → "Lijst", "Timeline" → "Tijdlijn", "Calendar" → "Kalender"
- **Bestand:** `src/app/projects/page.tsx`

### B8. Chat pagina vertalen
- [ ] "New conversation" → "Nieuw gesprek"
- [ ] "Type a message" → "Typ een bericht..."
- [ ] Model selector labels controleren
- [ ] Error messages vertalen
- **Bestand:** `src/app/chat/page.tsx` + `src/app/chat/[sessionId]/page.tsx`

### B9. Knowledge pagina vertalen
- [ ] Page header: "Knowledge" → "Kennisbank"
- [ ] "Search documents" → "Zoek documenten"
- [ ] "New document" → "Nieuw document"
- [ ] "Select a document" → "Selecteer een document"
- [ ] Desktop/mobile labels consistent maken
- **Bestand:** `src/app/knowledge/page.tsx`

### B10. Routines pagina vertalen
- [ ] Header: "Routines" → "Automatische Taken"
- [ ] "Automatische terugkerende taken voor jouw AI agents" → "...assistenten"
- [ ] "Kies een agent" → "Kies een assistent"
- **Bestand:** `src/app/routines/page.tsx`

### B11. Mobile nav consistent maken met desktop
- [ ] "Home" → "Overzicht"
- [ ] "Chat" → "AI Chat"
- [ ] "Documenten" → "Kennisbank" (consistent met desktop)
- [ ] "Agents" → "Assistenten"
- **Bestand:** `src/components/layout/mobile-nav.tsx`

---

## C. ONTBREKENDE PAGINA'S & SIDEBAR ITEMS

### C1. Uitbreidingen pagina in sidebar
- [ ] Plugin/extensie pagina toevoegen aan sidebar (of link naar admin tab)
- [ ] Optie: eigen `/extensions` route OF direct link naar `/admin?tab=plugins`
- **Bestand:** `src/components/layout/app-sidebar.tsx`

### C2. Hulp knop in sidebar
- [ ] "? Hulp" toevoegen aan sidebar (onderaan, boven Instellingen)
- [ ] Support chat component bestaat al (SOL-52/54/55)
- [ ] Link naar support chat drawer of eigen pagina
- **Bestand:** `src/components/layout/app-sidebar.tsx`

### C3. Logo in sidebar moet bedrijfsnaam tonen
- [ ] Haal `companyName` op uit BrandConfig API
- [ ] Toon bedrijfsnaam i.p.v. hardcoded "COCREATORS"
- [ ] Gebruik branding `primaryColor` voor accent
- **Bestand:** `src/components/layout/app-sidebar.tsx` line 63

---

## D. ADMIN CHAT (CoCreatie Modus)

### D1. Browser Socket.IO connectie fixen
- [ ] Check CSP header in middleware.ts — moet `http://localhost:18800 ws://localhost:18800` toestaan
- [ ] Test of `connect-src` in CSP de WebSocket blokkeert
- [ ] Voeg userId + sessionId toe aan Socket.IO auth payload
- [ ] Test connectie vanuit browser DevTools → Network → WS tab
- **Bestand:** `src/middleware.ts` (CSP), `src/components/chat/cocreatie-chat.tsx` (auth)

### D2. Connection error feedback
- [ ] Banner tonen bij disconnect: "Verbinding verbroken, opnieuw verbinden..."
- [ ] Health check bij mount: `fetch('http://localhost:18800/api/cocreatie/health')`
- [ ] Toon "Daemon niet beschikbaar" als health check faalt
- **Bestand:** `src/components/chat/cocreatie-chat.tsx`

### D3. Chat persistentie
- [ ] Admin Chat berichten opslaan in database (nu alleen in React state)
- [ ] Bij page refresh: berichten herladen
- **Bestand:** `src/components/chat/cocreatie-chat.tsx`

### D4. Mode toggle betrouwbaarheid
- [ ] Test AI Chat → Admin Chat → AI Chat switching
- [ ] Verifieer dat Socket.IO connectie correct opstart/stopt bij toggle
- [ ] Voeg loading state toe bij mode switch
- **Bestand:** `src/app/chat/[sessionId]/page.tsx` lines 245-296

---

## E. KNOWLEDGE BASE

### E1. Document viewer error handling
- [x] ~~Type check `!== 'FILE'` → `=== 'folder'`~~ GEFIXT
- [x] ~~canAccessKnowledge permission~~ GEFIXT
- [ ] `fetchDocument()` moet error toast tonen bij 403/404/500
- [ ] Loading spinner toevoegen tijdens fetch
- [ ] Lege editor state: duidelijke message i.p.v. blanco
- **Bestand:** `src/app/knowledge/page.tsx` lines 357-379

### E2. Knowledge docs uit onboarding templates
- [ ] UNIVERSAL_DOCUMENTS (8 stuks) aanmaken tijdens generate
- [ ] Branch-specifieke docs aanmaken
- [ ] Placeholders vullen met bedrijfsdata
- [ ] (Zie A2 — zelfde taak)

---

## F. DASHBOARD

### F1. Welkom header met bedrijfsnaam
- [ ] "Welkom bij {CompanyName}!" bovenaan dashboard
- [ ] Gebruik branding primaryColor voor accenten
- **Bestand:** `src/app/page.tsx` of `src/components/dashboard/DashboardContent.tsx`

### F2. Live statistieken
- [ ] Aantal assistenten
- [ ] Aantal documenten in kennisbank
- [ ] Aantal open taken
- [ ] Aantal chat gesprekken
- [ ] Kosten in euro's (niet tokens)
- **Bestand:** Dashboard component

### F3. Quick actions
- [ ] "Start een gesprek" → link naar `/chat`
- [ ] "Bekijk kennisbank" → link naar `/knowledge`
- [ ] "Bekijk projecten" → link naar `/projects`
- **Bestand:** Dashboard component

### F4. Recente activiteit
- [ ] Laatste chat gesprek
- [ ] Laatste taak update
- [ ] Laatste kennisbank wijziging
- **Bestand:** Dashboard component

---

## G. DIVERSE FIXES

### G1. Chat history cleanup
- [x] ~~Test sessies verwijderd~~ GEFIXT
- [ ] Chat GET `/api/chat/[id]` moet userId checken (geen ownership check nu)
- **Bestand:** `src/app/api/chat/[id]/route.ts` line 10

### G2. Duplicaat categorizer verwijderen
- [ ] `create-knowledge/route.ts` heeft eigen `smartCategorize()` terwijl `categorizer.ts` bestaat
- [ ] Kies één: gebruik `categorizer.ts` of verwijder het
- **Bestand:** `src/app/api/admin/crawl/create-knowledge/route.ts` lines 258-297

### G3. pi-ai analyze endpoint
- [x] ~~`generateCodexObject()` toegevoegd~~ GEFIXT
- [x] ~~Analyze route gebruikt pi-ai voor OpenAI OAuth~~ GEFIXT

### G4. Crawl polling
- [x] ~~POST → GET round-trip verified~~ GEFIXT

---

## PRIORITEIT VOLGORDE

### P0 — Moet eerst (fundament)
1. **A1** Generate → branch-templates agents (6-7 assistenten)
2. **A2** Generate → template knowledge docs
3. **A5** Setup route opruimen
4. **D1** Admin Chat browser connectie

### P1 — Direct daarna (zichtbaar voor gebruiker)
5. **B2** "Agent" → "Assistent" overal
6. **B3-B10** Alle pagina's naar Nederlands B1
7. **B11** Mobile nav consistent
8. **A3** Template departments
9. **A4** Template projects

### P2 — Polish
10. **C1** Uitbreidingen in sidebar
11. **C2** Hulp knop in sidebar
12. **C3** Logo = bedrijfsnaam
13. **F1-F4** Dashboard verbeteren
14. **E1** Knowledge error handling
15. **D2-D4** Admin Chat polish
16. **A6** Scale-based filtering
17. **G1-G2** Diverse fixes

---

## TELLING

| Categorie | Totaal | Gefixt | Open |
|-----------|--------|--------|------|
| A. Onboarding Pipeline | 6 hoofdtaken | 0 | 6 |
| B. Nederlandse Vertalingen | 11 hoofdtaken | 1 (sidebar) | 10 |
| C. Ontbrekende Pagina's | 3 | 0 | 3 |
| D. Admin Chat | 4 | 0 | 4 |
| E. Knowledge Base | 2 | 1 (type fix) | 1 |
| F. Dashboard | 4 | 0 | 4 |
| G. Diverse Fixes | 4 | 3 | 1 |
| **TOTAAL** | **34 taken** | **5 gefixt** | **29 open** |
