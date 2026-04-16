# Memory: Brand Design + Co-CEO Overlay — 12 april 2026

## Context
Chris en Bob hebben in 1 mega-sessie het volledige brand design system + Co-CEO Overlay gebouwd. Dit document bevat ALLES wat nodig is om direct door te gaan.

## Wat is gebouwd

### 1. Brand Design System (Fortnite-style)
- **Typography**: Space Grotesk (headers) + JetBrains Mono (data) via `next/font/google` in `layout.tsx`
- **Primary color**: `#3BA7E0` (Alex's SaaS blue) als vaste COCREATORS brand kleur
- **Gradient mesh canvas**: subtiele radial gradients per pagina (CRM=teal, Projects=groen, etc.) in `client-layout.tsx` via `CTX_MAP`
- **Glass cards**: `sf-card` class — `rgba(255,255,255,0.72)` + `backdrop-filter: blur(16px)` + hover lift
- **Fortnite sidebar**: gekleurde mini-cards per nav item, elke app heeft eigen kleur (`data-app` attribute), active = volle kleur fill met glow shadow + clip-path diagonal cut
- **HUD dashboard**: Alex hero banner als narrator + `sf-stat` KPI getallen + `sf-label` uppercase tracking
- **Light mode**: ALTIJD. Chris wil GEEN dark mode sidebar/interface.

### 2. Co-CEO Overlay (Alex/Linn als Orchestrator)
**Het idee**: Alex (of Linn) is de permanente Co-CEO die als floating overlay panel rechtsbovenin het scherm leeft. Hij is de brug tussen de gebruiker en het hele AI bedrijf.

**Gebouwde bestanden**:
```
app/src/components/co-ceo/
├── CoCeoProvider.tsx      — Context + Socket.IO connectie + state
├── CoCeoOverlay.tsx       — Slide-in panel UI + chat + streaming
├── CoCeoHeaderIcon.tsx    — Avatar icon in header (klik = toggle)
├── CoCeoSpotlight.tsx     — Fullscreen element highlight overlay
├── page-tips.ts           — Per-pagina contextual tips

app/src/lib/co-ceo/
├── function-layer.ts      — Provider-agnostische function calling (NIET via SDK tools)
├── workspace-snapshot.ts  — Alle workspace stats in 1 object
├── page-context.ts        — Per-pagina context beschrijving
├── alerts.ts              — Proactieve alert detectie
├── onboarding-flow.ts     — 6-staps onboarding wizard
├── commands.ts            — /status, /taak, /agent slash commands

app/src/app/api/co-ceo/config/route.ts — GET: founderId + snapshot
```

**Hoe de function calling werkt** (provider-agnostisch, OpenClaw pattern):
1. Functies staan in Alex's system prompt met `<tool_call>` format
2. Alex output `<tool_call>{"name":"create_task","args":{...}}</tool_call>` in zijn tekst
3. `parseToolCalls()` parst de output, `executeFunction()` voert uit
4. Server loopt max 3 keer: call LLM → parse → execute → inject result → re-call
5. Alle output wordt gestript van tool_call blocks voor display

**HUMAN IN THE LOOP** (het belangrijkste):
- `create_task` en `dispatch_agent` maken een `Approval` (status: pending) + `Notification`
- Gebruiker ziet het in de Inbox als `CharacterApprovalCard` met avatar + kleuren
- Klik "Goedkeuren" → status APPROVED
- `navigate` en `search_knowledge` worden direct uitgevoerd (geen goedkeuring nodig)
- Alles getracked: `CostEvent` per LLM call (tokens + kosten)

**Schema change**: `BrandConfig.selectedCoFounder` — persistent opslag Alex/Linn keuze

### 3. Inbox Redesign (gestart, niet af)
- `CharacterApprovalCard` component gebouwd met character avatars, type badges, Goedkeuren/Afwijzen buttons
- Goedkeuren flow werkt end-to-end (Approval status → APPROVED in DB)
- DE INBOX PAGE SHELL IS NOG NIET REDESIGNED — dat is de volgende prioriteit

## Wat nog MOET gebeuren (Chris's instructie: "GA DOOR")

### Prioriteit 1: Inbox VOLLEDIG redesignen
- De page shell (header, tabs, layout) is nog stock Paperclip design
- Moet Fortnite-level met character branding, glass cards, HUD typography
- Alle items moeten character avatars tonen (niet alleen approvals)
- Na goedkeuring: AgentTask status moet updaten naar RUNNING
- `/tasks/[id]` route moet werken voor AgentTasks (nu 404)
- Notification badge moet updaten na goedkeuring

### Prioriteit 2: Alle pages in Fortnite branding
- CRM, Projects, Knowledge, Contacts, Sales, Invoices, Employees — allemaal dezelfde design language
- Character kleuren per domein (CRM=Max teal, Projects=Mark groen, etc.)
- Glass cards, HUD typography, gradient mesh achtergronden
- Branded empty states met character avatars

### Prioriteit 3: Co-CEO Overlay afmaken
- SDK tool fix voor Anthropic (of function-layer behouden als dat stabieler is)
- Proactieve alerts testen (30s polling → Alex meldt zich bij wijzigingen)
- Onboarding wizard volledig testen (6 stappen + spotlight)
- Slash commands testen (/status, /taak, /agent)

### Prioriteit 4: Agents page integratie
- De agents page moet gelinkt zijn aan het inbox/approval systeem
- Agent status moet visueel updaten wanneer ze aan het werk gezet worden via de overlay
- Cost tracking per agent zichtbaar op de costs page

## Technische Details

### Server moet als custom server draaien (NIET npx next dev)
```bash
cd app && npx tsx server.ts
```
Dit start Next.js + Socket.IO op dezelfde port. Zonder dit werkt de Co-CEO overlay chat NIET.

### Approval status casing
De Paperclip inbox verwacht **lowercase** status (`pending`, `approved`, `rejected`). De function-layer schrijft nu lowercase. Oude records zijn gebackfilled.

### AI Provider
Anthropic Claude Sonnet 4 (`anthropic/claude-sonnet-4-20250514`) werkt via directe API key in `ProviderConnection`. De overlay session model moet `anthropic/claude-sonnet-4-20250514` zijn (niet `openai/gpt-4o`).

### Overlay session
- ID format: `overlay-{userId}`
- Auto-created in socket `chat:join` handler als het niet bestaat
- Team locked to `[founderId]` (alex of linn)
- Model: admin default (uit `AppSettings.defaultModel`)

### CSS classes
- `sf-display` — Space Grotesk 700, -0.035em tracking (page titles)
- `sf-heading` — Space Grotesk 600, -0.02em (card titles)
- `sf-label` — Space Grotesk 500, uppercase, 0.06em tracking (labels/badges)
- `sf-stat` — 2.5rem bold met gradient text fill (KPI numbers)
- `sf-card` — glass card met hover lift
- `sf-canvas` — gradient mesh achtergrond
- `sf-nav-item` / `sf-nav-active` — Fortnite sidebar items
- `sf-animate-in` / `sf-stagger` — entrance animations

### Belangrijke bestanden
- `app/src/app/globals.css` — alle brand CSS classes + keyframes
- `app/src/components/layout/client-layout.tsx` — CoCeoProvider wrapper + gradient mesh
- `app/src/components/layout/app-sidebar.tsx` — Fortnite sidebar
- `app/src/components/layout/app-header.tsx` — glass header + CoCeoHeaderIcon
- `app/src/components/dashboard/dashboard-content.tsx` — Alex hero + HUD KPIs
- `app/src/components/MetricCard.tsx` — HUD-style KPI card
- `app/src/lib/socket/server.ts` — overlay session handler + function loop
- `app/src/components/inbox/CharacterApprovalCard.tsx` — character-branded inbox card

## Werkafspraken
- ALTIJD light/bright mode — GEEN dark mode
- ALTIJD character kleuren uit `team.ts` — nooit hardcoden
- ALTIJD Nederlandse UI tekst
- ALTIJD gstack-browse testen na elke wijziging
- ALTIJD Fortnite aesthetic: bold, colorful, clip-path cuts, uppercase labels, glass effects
- Function calling via prompt parsing (NIET via SDK tool calling — die is broken met Anthropic)
- Human in the Loop: ALLES gaat door Approval + Inbox
