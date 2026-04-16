# Memory: Design Redesign + Chat Fixes — 12 april 2026

## Context
Mega design-sessie: Inbox, Dashboard, Agents, Chat page volledig herbouwd in Fortnite design language. Nieuwe design patterns gedefinieerd en in skills opgeslagen.

## Wat is gebouwd

### 1. Inbox V2 — Volledig nieuw
- `/api/inbox` unified endpoint (Approvals + Notifications + AgentTasks)
- Secondary sidebar met filters (Alle/Goedkeuringen/Meldingen/Taken) + count badges
- Hero stats bar met gradient nummers
- **AVATARFRAME cards** — `skewX(-3deg)`, portret links (9rem), content rechts (counter-skew 3deg), 12rem min-height
- Fortnite CTA buttons (Goedkeuren/Afwijzen) met `clip-path` diagonal cut + shine sweep
- Card transition animaties: `sf-card-exit` (yeet naar rechts) + `sf-card-enter` (slide in vanuit rechts), instant bij klik (API op achtergrond)
- `CharacterApprovalCard`, `InboxNotificationCard`, `InboxTaskCard` componenten

### 2. Dashboard V2 — Volledig nieuw
- Alex AVATARFRAME hero (14rem portret, greeting + narrative)
- 4 KPI stat cards met gradient nummers (AI Team, Projecten, Goedkeuringen, Kennisbank)
- Team roster strip — 12 characters in schuine portretten
- Quick access grid (6 shortcuts naar apps)
- COCREATORS-native data (geen Paperclip wrappers)

### 3. Agents V2 — Volledig nieuw
- Secondary sidebar (Alle/Co-Founders/Specialisten/Actief/Idle) + zoekbalk
- Hero stats bar
- AVATARFRAME cards per agent (2 per rij, `skewX(-3deg)`, groot portret links)
- Klikbaar → `/agents/team/[characterId]`

### 4. AI Medewerker Profiel — Nieuw
- `/agents/team/[characterId]` — template page voor alle 12 characters
- AVATARFRAME hero (16rem portret) met stats, title, signature moves
- 3 tabs: Profiel / Taken / Projecten
- Profiel: CV uit soul template, persoonlijkheid, top 8 traits met progress bars, expertise/frameworks
- `/api/agents/team/[characterId]` endpoint met soul template + agent data + projects

### 5. Chat Page V2 — Volledig nieuw
- Character picker + chat geschiedenis op DEZELFDE pagina
- Schuine character cards (`skewX(-3deg)`) met selectie toggle
- "Start gesprek met N medewerkers" Fortnite CTA
- Intro berichten per character (spintax uit `character-intros.ts`)
- Geen dubbele character picker meer in session page

### 6. Torus — Logo Editor
- `/torus` fullscreen page met AnimatedBlobs component
- 4 blobs met character kleuren (Alex blauw, Lisa roze, Linn groen, Sanne paars)
- Lichtere tinten in gradients
- Dark/Bright mode toggle
- "Co-Creators" tekst 6rem wit/zwart
- Geregistreerd als app in admin toggle

## Design System Patterns (in skills opgeslagen)

### AVATARFRAME
- Hele card = `skewX(-3deg)`, content = `skewX(3deg)` counter
- Portret = linker sectie (9rem breed), foto `absolute inset-0 object-cover`
- Min-height = 12rem, alle cards ZELFDE grootte
- Naam label onderaan portret met gradient overlay
- Geen witte fade, geen losse avatar elements, geen diamonds, geen ronde avatars

### Angled Cards (`sf-angled-card`)
- `clip-path: polygon(...)` diagonal cut rechtsonder
- Glass background + backdrop-blur
- Gradient top bar via `::before`
- Hover: lift + shine sweep via `::after`

### Card Transitions
- `sf-card-exit`: `translateX(120%)`, 0.5s, instant bij klik
- `sf-card-enter`: `translateX(100%)→0`, 0.6s bouncy
- API call op achtergrond, NOOIT wachten

### Shine Sweep
- ALLEEN op `sf-btn-approve` (Goedkeuren button)
- NOOIT op avatars of cards

## Critical Bugs Gefixt

### Chat bubble flash — stale userId
- **Root cause**: Na DB reset bevatte de browser JWT nog de oude userId. Client stuurde die naar de server, waardoor `getModelForUser()` geen ProviderConnection vond → 401 → lege response → streaming bubble zonder content.
- **Fix**: Server vertrouwt NIET meer de client userId. `chat:message` handler haalt userId uit `ChatSession.userId` in de DB. `chat:join` handler valideert userId tegen DB, valt terug naar eerste admin user bij stale ID.
- **Bestanden**: `app/src/lib/socket/server.ts` (chat:join + chat:message handlers), `app/src/lib/soul/assemble.ts` (graceful fallback bij onbekende user), `app/src/lib/stores/chat-socket.ts` (userId update bij init)

### CoCeoProvider race condition
- **Root cause**: CoCeoProvider POST naar `/api/chat` maakte duplicate overlay sessions, response format change maakte dat chat page naar verkeerde session navigeerde
- **Fix**: POST verwijderd, overlay session wordt door socket chat:join handler aangemaakt

### Hydration mismatch
- **Root cause**: CoCeoOverlay renderde op server met andere state dan client
- **Fix**: `if (!mounted) return null` guard

## Volgende Prioriteiten (morgen 13 april)
1. **Handoff chain budget** → verhogen van 1 naar 3 hops + loop detection
2. **Platform awareness** → AI medewerkers moeten weten welke tools/functies het platform heeft en hoe ze die aanroepen
3. **Function calling in reguliere chat** → niet alleen in overlay, ook in team chat

## Bestanden
- `app/src/app/inbox/page.tsx` — Inbox V2
- `app/src/components/inbox/CharacterApprovalCard.tsx` — AVATARFRAME approval card
- `app/src/components/inbox/InboxTaskCard.tsx` — AVATARFRAME task card
- `app/src/components/inbox/InboxNotificationCard.tsx` — Notification card
- `app/src/app/api/inbox/route.ts` — Unified inbox endpoint
- `app/src/components/dashboard/dashboard-content.tsx` — Dashboard V2
- `app/src/app/agents/page.tsx` — Agents V2
- `app/src/app/agents/team/[characterId]/page.tsx` — AI Medewerker profiel
- `app/src/app/api/agents/team/[characterId]/route.ts` — Profiel API
- `app/src/app/chat/page.tsx` — Chat V2 met character picker
- `app/src/lib/chat/character-intros.ts` — Spintax intro berichten
- `app/src/components/ui/blobs.tsx` — Torus AnimatedBlobs
- `app/src/app/torus/page.tsx` — Torus page
- `app/src/app/globals.css` — sf-angled-card, sf-avatar-frame, sf-card-exit/enter, sf-btn-approve
- `.claude/skills/cocreators-avatar-design/SKILL.md` — Design system met AVATARFRAME + transitions
