# 2026-04-15 — UI polish: dashboard co-founder sync + onboarding tempo + setup reset

## Context
Korte UX/polish sessie op de bestaande V3 onboarding + dashboard. Geen nieuwe features; wel drie concrete fixes die tijdens een demo video opname aan het licht kwamen (Chris neemt een demo op met `info@co-creatie.ai`).

## Wat is afgerond

### 1. Dashboard hero gesynced met geselecteerde Co-Founder
**File**: `app/src/components/dashboard/dashboard-content.tsx`

Het hero-blok ("Goedemorgen — Je workspace is vers...") was **hardcoded Alex**:
- `src="/team/alex.png"`, `alt="Alex"`, label "Alex", titel "De Strateeg"
- Geen enkele link met `BrandConfig.selectedCoFounder`
- Gevolg: na Linn kiezen in `/setup` zag de gebruiker nog steeds Alex' portret en naam op het dashboard. De Co-CEO Overlay had dit wél goed (die las al `BrandConfig`), dus de desync zat alleen hier.

Fix:
- Added `selectedFounderId` state, default `'alex'`
- Parallelle fetch `/api/admin/branding` in de bestaande `fetchStats()` Promise.all
- `getFounder(selectedFounderId) ?? FOUNDERS[0]` voor fallback
- Image, naam, titel, border-kleur, gradient en label-kleur allemaal uit `founder.color.dominant` + `founder.image` + `founder.name` + `founder.title`

Commentregels/comments geen gedoe — alleen de hero banner is aangeraakt, de rest van het dashboard is ongewijzigd.

### 2. Onboarding RevealPhase tempo — mensen-leessnelheid
**File**: `app/src/components/onboard/RevealPhase.tsx`

Oud tempo:
- Typewriter 18ms per karakter (~55 cps, veel te snel om te lezen)
- Auto-advance vaste 2600ms (founder intro) / 1900ms (per specialist)
- Gevolg: auto-advance ging af WHILE typewriter nog bezig was → intro flash, je kon het niet lezen

Nieuw tempo:
- Constants toegevoegd: `TYPING_MS_PER_CHAR = 45`, `READ_PAUSE_MS = 2200`
- Typewriter interval: 18 → 45ms (~22 cps, comfortabel Nederlands leestempo)
- Auto-advance delay: `currentLine.length * TYPING_MS_PER_CHAR + READ_PAUSE_MS`
  - 70-char intro = ~5.3s totaal (3.2s typen + 2.2s pauze) i.p.v. 1.9s
  - Schaalt automatisch met lengte per specialist
- Skip-knop in `PartnerCard` werkt nog (zet `autoPlaying=false`, springt naar eind)

### 3. /setup auto-reset wanneer DB leeg is
**File**: `app/src/app/setup/page.tsx` + bestaande `/api/auth/check-setup`

Probleem: na een `prisma db push --force-reset` (of `delete user`) zag `/setup` nog steeds "Je workspace is opgezet!" omdat Zustand's persisted state (`localStorage.cocreators-setup`) nog op `step: 'first-action'` stond. Browser-state overleefde een DB wipe. Chris moest DevTools opendoen om `localStorage.clear()` te draaien.

Fix in `SetupRouter`:
- `useEffect` → fetch `/api/auth/check-setup` bij mount
- Als `{ needsSetup: true }` (= 0 users in DB) → `store.reset()` (Zustand persist schrijft direct nieuwe lege state naar localStorage)
- Gate de hele flow op `checked` state zodat er geen flash van stale state is; toont skeleton tot de check klaar is

Gevolg: DB reset → refresh → je valt automatisch op phase 1 stap "account". Geen DevTools console meer nodig.

### 4. User lifecycle scripts (in `app/scripts/`)
- `rename-admin-user.ts` — hernoemt `admin@driftawave.com` → `info@co-creatie.ai`, reset password, preserved user.id en alle FK relaties (BrandConfig, wiki docs, onboarding state). Let op: veld is `passwordHash`, niet `password`.
- `create-demo-user.ts` — maakt fresh `info@co-creatie.ai` user (admin, canAccessKnowledge, aiEnabled, nl, onboardingCompleted=false)
- `delete-demo-user.ts` — zachte delete; **hit FK constraint** omdat na een reset er direct andere rows worden aangemaakt (ChatSession, ProviderConnection attempts). Workaround = volledige `prisma db push --force-reset`.

## Niet-technische noten
- NextAuth v5 gebruikt **JWT cookies**, geen DB sessions. Na DB reset moet de browser cookies clearen (JWT wijst naar niet-bestaande user id → `getModelForUser(staleId)` faalt → Missing Authentication header → lege chat bubbles). Dit staat al in CLAUDE.md onder "CHAT STREAMING BUG" maar wordt weer actueel bij demo opnames.
- Prisma AI-safety gate blokkeert `db push --force-reset` zonder `PRISMA_USER_CONSENT_FOR_DANGEROUS_AI_ACTION` env var. Consent moet letterlijk de user message zijn (geen newlines, geen quotes).

## Wat niet is aangepakt
- Test #5 cocreators async mystery (1/8 wiki docs — root cause onbekend). Blocker voor SEO Machine. Zie `2026-04-14-onboarding-v3-async-session.md`.
- Chat 3-bubble function calling + handoff edge cases (backlog in `memory/project_chat_interface_qa.md`).
- Master Plan test-checklist (alle fases gebouwd 13 april, maar niet end-to-end gedogfood).

## Volgende sessie / direct daarna
1. **Demo opname** — Chris neemt vandaag een video op van de volledige `/setup` flow met `info@co-creatie.ai` / `admin123`. Na de reset + localStorage clear + auto-reset fix zou dit clean moeten zijn.
2. Dashboard op Linn verifiëren na onboarding met Linn keuze (niet getest, alleen code gelezen — Linn heeft groen #7ED957 als dominant, dus border/gradient zouden moeten switchen van blauw naar groen).
3. Terug naar Test #5 cocreators async mystery — nog steeds de blocker voor SEO Machine sprint.

## Relevante bestanden
- `app/src/components/dashboard/dashboard-content.tsx` — dashboard hero (Co-Founder sync)
- `app/src/components/onboard/RevealPhase.tsx` — typewriter + auto-advance tempo
- `app/src/app/setup/page.tsx` — auto-reset via check-setup
- `app/src/app/api/auth/check-setup/route.ts` — unchanged, 4-line endpoint die userCount teruggeeft
- `app/src/lib/onboard/team.ts` — FOUNDERS array met Alex + Linn color triads
- `app/src/lib/stores/setup-store.ts` — Zustand persist store met `reset()` action
- `app/scripts/rename-admin-user.ts` / `create-demo-user.ts` / `delete-demo-user.ts`

## Afspraken / werkstijl
- Chris herinnerde me (terecht) dat ik na code wijzigingen **de DB kan resetten zonder user tussenstap** — `prisma db push --force-reset` volstaat, maak niet eerst een user aan die je daarna weer moet deleten.
- Demo discipline: login bypass via script is OK; mag niet per ongeluk in runtime code lekken.
