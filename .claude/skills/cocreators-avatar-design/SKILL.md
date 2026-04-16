---
name: cocreators-avatar-design
description: Complete design reference for COCREATORS's AI team avatars — 2 Co-Founders (Alex, Linn) + 10 specialists (Sanne, Lisa, Max, Tim, Mark, Kevin, Jess, Sophie, Tom, Victor). Covers identity, color system (per-character HEX triads), image + video asset paths, layout rules, motion rules (no scale on videos), and where the data lives. Use whenever working on character cards, onboarding visuals, agent branding, chat avatars, dashboard hero imagery, or any surface that references an AI team member.
---

# COCREATORS Avatar Design System

COCREATORS has **12 permanent AI characters** that define the product identity: 2 Co-Founders (chosen by the user during onboarding) and 10 specialists that operate as the rest of the team. Every surface that references a character — onboarding picker, agent list, chat avatar, dashboard hero, spotlight modal — must pull from the same source of truth.

**Bob: never invent new characters, never swap color palettes, never regenerate portraits.** The roster is closed. Only Chris decides new additions.

## Relatie met Soul System

De avatar-design skill dekt de **visuele identiteit** (kleuren, portretten, layout). Het **Soul System** dekt de **gedragsmatige identiteit** (persoonlijkheid, CV, expertise, frameworks, handoff triggers). De twee systemen delen dezelfde character IDs maar mogen NIET elkaars bestanden aanraken:

| Layer | Eigenaar | Bestanden | Aanpassen? |
|-------|----------|-----------|------------|
| **Visueel** | avatar-design skill | `app/src/lib/onboard/team.ts`, `app/public/team/*.png`, `app/src/app/globals.css` | Alleen via avatar-design |
| **Gedrag** | Soul System | `/soul/characters/*.md`, `/soul/traits/*.json` | Alleen in overleg met Chris |
| **Runtime lookup** | Shared | `app/src/lib/chat/character-routing.ts` (`getCharacterById`, `getCharacterMeta`) | Gedeeld referentiepunt |

De chat UI haalt kleuren + avatar pad uit `team.ts` (via `getCharacterMeta`). De LLM system prompt komt uit `/soul/characters/{id}.md` (via `assembleSystemPrompt`). Beide gebruiken dezelfde `CharacterId` — geen mismatch mogelijk als de IDs matchen.

## Roster

### Co-Founders (user picks one)

| ID | Name | Role | Pronoun | Title |
|----|------|------|---------|-------|
| `alex` | Alex | CEO · AI Co-Founder | hij | De Strateeg |
| `linn` | Linn | CEO · AI Co-Founder | zij | De Visionair |

### Specialists (always all 10)

| ID | Name | Role | Pronoun | Title |
|----|------|------|---------|-------|
| `sanne` | Sanne | Growth | zij | De Groeihacker |
| `lisa` | Lisa | Marketing | zij | De Verhaalverteller |
| `max` | Max | Sales | hij | De Dealcloser |
| `tim` | Tim | Lead Generation | hij | De Verkenner |
| `mark` | Mark | Project Manager | hij | De Bouwmeester |
| `kevin` | Kevin | Execution | hij | De Uitvoerder |
| `jess` | Jess | Automation | zij | De Architect |
| `sophie` | Sophie | Customer Success | zij | De Klantfluisteraar |
| `tom` | Tom | Support | hij | De Probleemoplosser |
| `victor` | Victor | Analytics | hij | De Insight-jager |

## Color System (HEX per character)

Every character has a three-slot palette: **dominant / secondary / accent**. These are the only colors the UI is allowed to use for that character. Never mix palettes across characters. Never invent a 4th color.

| Character | Dominant | Secondary | Accent | Identity |
|-----------|----------|-----------|--------|----------|
| **Alex** | `#3BA7E0` (SaaS blue) | `#6EC1E4` (light blue gradient) | `#8B5CF6` (soft purple) | Fresh, accessible leadership. Light variant — no dark corporate navy. |
| **Linn** | `#7ED957` (visionary green) | `#3B82F6` (bright blue) | `#A78BFA` (soft purple) | Groei + richting + intuïtie. Only character with bright green as dominant. |
| **Sanne** | `#6D28D9` (electric purple) | `#FACC15` (signal yellow) | `#22D3EE` (cyan) | Experimental growth energy. |
| **Lisa** | `#EC4899` (hot pink) | `#7C3AED` (violet) | `#FDE047` (soft yellow) | Creative brand storyteller. |
| **Max** | `#14B8A6` (teal) | `#FFFFFF` (white) | `#F97316` (warm orange) | Structured trust-first sales. |
| **Tim** | `#1E1B4B` (deep indigo) | `#475569` (blue-grey) | `#7DD3FC` (ice blue) | Methodical signal mining. |
| **Mark** | `#3F3F46` (dark grey) | `#D4D4D8` (light grey) | `#22C55E` (green) | Nuchter delivery leadership. |
| **Kevin** | `#556B2F` (olive green) | `#D6D3D1` (sand) | `#EA580C` (burnt orange) | Pragmatic execution. |
| **Jess** | `#1A0F2E` (near-black purple) | `#2563EB` (neon blue) | `#7C3AED` (electric purple) | Cyberpunk automation architect. |
| **Sophie** | `#F9A8D4` (soft pink) | `#FDE68A` (pastel yellow) | `#EC4899` (hot pink) | Warm customer care. |
| **Tom** | `#2563EB` (service blue) | `#FFFFFF` (white) | `#8B5CF6` (soft purple) | Calm technical support. |
| **Victor** | `#0A0A0A` (deep black) | `#52525B` (neutral grey) | `#FACC15` (sharp yellow) | Data-first analytical rigor. |

### Alex — extended palette (light variant only)

Alex has a fourth tier that's NOT available to other characters and is intended for jacket collar / shoulder accent details when rendering marketing mock-ups:

- Soft white: `#F4F6F8`
- Soft grey: `#DDE3EA`

These are stored as `--alex-soft-white` and `--alex-soft-grey` in `app/src/app/globals.css` `:root` block. They are **not** part of the `TeamColor` type and are not routed through the per-character theming. Use them only for specific Alex-branded marketing surfaces.

## CSS Tokens

The palette is mirrored as CSS custom properties in `app/src/app/globals.css` `:root` block:

```css
--alex-primary: #3BA7E0;
--alex-secondary: #6EC1E4;
--alex-accent: #8B5CF6;
--alex-soft-white: #F4F6F8;
--alex-soft-grey: #DDE3EA;

--linn-primary: #7ED957;
--linn-secondary: #3B82F6;
--linn-accent: #A78BFA;

--sanne-primary: #6D28D9;
--sanne-secondary: #FACC15;
--sanne-accent: #22D3EE;

--lisa-primary: #EC4899;
--lisa-secondary: #7C3AED;
--lisa-accent: #FDE047;

--max-primary: #14B8A6;
--max-secondary: #FFFFFF;
--max-accent: #F97316;

--tim-primary: #1E1B4B;
--tim-secondary: #475569;
--tim-accent: #7DD3FC;

--mark-primary: #3F3F46;
--mark-secondary: #D4D4D8;
--mark-accent: #22C55E;

--kevin-primary: #556B2F;
--kevin-secondary: #D6D3D1;
--kevin-accent: #EA580C;

--jess-primary: #1A0F2E;
--jess-secondary: #2563EB;
--jess-accent: #7C3AED;

--sophie-primary: #F9A8D4;
--sophie-secondary: #FDE68A;
--sophie-accent: #EC4899;

--tom-primary: #2563EB;
--tom-secondary: #FFFFFF;
--tom-accent: #8B5CF6;

--victor-primary: #0A0A0A;
--victor-secondary: #52525B;
--victor-accent: #FACC15;
```

**When adding a new surface that renders a character:** prefer importing the palette object from `app/src/lib/onboard/team.ts` (typed, single source of truth). Fall back to CSS variables only when you need the color inside a static stylesheet or Tailwind arbitrary-value class.

## Color Usage Rules

1. **Dominant** = backgrounds, primary borders, name-text, stat-bar fill, CTA gradient start.
2. **Secondary** = gradient second stop (for CTA buttons + background glows + secondary accents).
3. **Accent** = corner frames, pronoun badge, name-plate role label, hover glow, pulse ring.
4. **Never mix character palettes.** When Alex is active, no Linn colors appear on the page. Backgrounds, glows, CTAs all use Alex's palette.
5. **Light mode is the default** for `/onboard`. Use founder dominant at **low opacity** (`${dominant}14` to `${dominant}33`) for background glows on white surfaces. Never use 100% opacity dominant as a surface color on a light layout — it becomes unreadable for overlayed text.
6. **On dark image overlays** (e.g. image-bottom gradient fade), use `accent` for the role label (pops against the image) and white for the name.
7. **CTA buttons** always use `linear-gradient(90deg, ${dominant}, ${secondary})` with dominant-colored border.
8. **Stats and pills** use dominant for the fill/border, with `${dominant}0D` (5% alpha) background tint for pills on light mode.

## Asset Paths

All character assets live in `app/public/team/` and are referenced via absolute paths (`/team/{id}.{ext}`). Never duplicate or move them.

### Portraits (always present)

Every character has a square-ish portrait PNG used as:
- The idle/fallback visual in FounderCards and SpecialistCards
- The circle portrait in the reveal phase PartnerCard
- The spotlight modal image
- `<video poster>` attribute for characters that have a video

```
/team/alex.png    /team/sanne.png    /team/kevin.png
/team/linn.png    /team/lisa.png     /team/jess.png
                  /team/max.png      /team/sophie.png
                  /team/tim.png      /team/tom.png
                  /team/mark.png     /team/victor.png
```

### Hover videos (optional, present for Co-Founders)

Alex and Linn have 10-second hover-reveal videos. They play **once per session on first hover**, then freeze on the last frame. No looping, no restart on re-hover.

```
/team/alex.mp4    (Alex intro loop, ~10s, ~3MB)
/team/linn.mp4    (Linn intro loop, ~10s, ~3.5MB)
```

Specialists currently don't have videos. When one gets added, drop it at `/team/{id}.mp4` and set `video: '/team/{id}.mp4'` on the Specialist entry in `team.ts`. The FounderCard's video handling also works for specialist spotlight cards with the same pattern — but note the current SpecialistCard component uses static `<Image>`. Upgrade it when video is added.

## Motion Rules

1. **Never apply `transform: scale(...)` to a `<video>` element that's actively playing.** It causes subpixel rendering jitter ("trillen"). This was explicitly flagged by Chris on 2026-04-10. Static images can have hover scale; videos cannot.
2. **Hover-play is one-shot.** Track `videoPlayed` state in the card component, set it to `true` the moment playback starts (not on `onEnded`), so re-hovers don't restart the video.
3. **First frame idle state.** Set `video.currentTime = 0` in `onLoadedMetadata` so the video looks like a portrait in idle. Use `poster={founder.image}` as fallback for slow networks.
4. **Video attributes**: `muted playsInline preload="auto"` — never `autoplay`, never `loop`.
5. **3D perspective card rotate** (`rotateY(±3deg)` on hover) is safe on cards that contain videos. Only `scale` causes jitter.

## Data Module

The authoritative roster lives in **`app/src/lib/onboard/team.ts`**:

```ts
export type TeamColor = {
  dominant: string;
  secondary: string;
  accent: string;
};

export type Specialist = {
  id: string;
  name: string;
  role: string;
  title: string;
  tagline: string;
  pronoun: 'hij' | 'zij';
  experience: string;
  personality: string;
  signatureMoves: string[];
  image: string;
  video?: string;
  color: TeamColor;
  intro: string;
};

export type Founder = Specialist & {
  kind: 'founder';
  bio: string;
  quote: string;
  stats: { label: string; value: string }[];
};

export const FOUNDERS: Founder[];
export const SPECIALISTS: Specialist[];
export function getFounder(id: string): Founder | undefined;
```

**Rules for editing `team.ts`:**
- Never reorder the SPECIALISTS array — the order drives the reveal sequence timing in `/onboard`.
- Never change `id` values — they're used as stable keys across the app.
- When adjusting colors, update **both** `team.ts` and `globals.css` together. Drift between them breaks the promise of a single source of truth.
- Alex's stats max is 100 (`"97"`, `"94"`, etc.) — keep string-formatted so the StatBar component can parse.

## Fortnite UI Component System (added 2026-04-12)

COCREATORS uses a Fortnite/Overwatch-inspired interaction framework. This is NOT a design — it's a **keuze-machine**. Every screen has one clear focus, max 1 primary action, and visual leadership without text explanation.

### Core Principle

> "Keuzes voelen direct, duidelijk en high-impact — zonder cognitieve load."

Everything follows: **Focus → Snelheid → Hiërarchie → Visuele feedback.**

### Angled Cards (`sf-angled-card`)

Every interactive card that represents a character, task, or action uses angled cards with a diagonal cut bottom-right corner. This gives speed + dynamism — the signature Fortnite feel.

**CSS class**: `sf-angled-card` in `app/src/app/globals.css`
**Custom property**: `--card-color` sets the character accent color for border + gradient bar + glow

Features:
- Diagonal clip-path cut bottom-right (`--card-cut: 1.5rem` default, sm=0.875rem, lg=2rem)
- Glass background (`rgba(255,255,255,0.82)` + `backdrop-filter: blur(24px)`)
- Gradient top accent bar via `::before` (character color → transparent)
- Hover: lift (-0.25rem) + border brightens + glow shadow burst
- **Shine sweep on hover** via `::after` — diagonal white gradient slides across the card (0.5s ease)
- Size variants: `sf-angled-card-sm`, `sf-angled-card-lg`

Usage:
```html
<div class="sf-angled-card" style="--card-color: #6D28D9">
  <div class="p-[1.75rem]">...</div>
</div>
```

### AVATARFRAME Pattern (goedgekeurd 2026-04-12)

Het AVATARFRAME is het primaire character display pattern in COCREATORS. De avatar is GEEN los element — het is de **linker sectie** van een schuine card. Portret links, content rechts, één geheel.

**Structuur:**
```
┌──────────┬────────────────────────────┐
│          │  Badges, titel, beschrijving│  ← hele card is skewX(-3deg)
│  PORTRET │  Agent chain               │  ← content is skewX(3deg) counter
│  (9rem)  │  CTA buttons               │
│          │                            │
└──────────┴────────────────────────────┘
```

**Hoe het werkt:**

1. **Hele card** = `skewX(-3deg)` → parallellogram vorm
2. **Linker sectie** = `w-[9rem]` portrait, `position: absolute; inset: 0; object-fit: cover; object-position: center 15%` — foto vult de hele linkerkant
3. **Rechter sectie** = `skewX(3deg)` counter-skew → tekst staat recht
4. **Naam label** onderaan het portret met gradient overlay (`linear-gradient(transparent, ${color}CC)`)
5. **Geen witte glow/fade** op de overgang van portret naar content — harde overgang
6. **minHeight: 12rem** op alle cards — consistent formaat
7. **Shine sweep** (`sf-btn-approve`) alleen op de GOEDKEUREN button, NIET op avatars of cards

**Alle cards zijn DEZELFDE grootte:**
- Portrait breedte: `9rem` (approval én task cards)
- Min-height: `12rem`
- Padding content: `1.5rem` horizontaal, `1.25rem` verticaal

**Files:**
- `app/src/components/inbox/CharacterApprovalCard.tsx` — approval AVATARFRAME
- `app/src/components/inbox/InboxTaskCard.tsx` — task AVATARFRAME
- `app/src/components/inbox/InboxNotificationCard.tsx` — notification card (geen portret)

**RULES:**
- NOOIT losse avatar circles/diamonds/frames IN een card
- NOOIT `border-radius: 50%` ronde avatars
- NOOIT `rotate(45deg)` diamond shapes
- NOOIT witte gradient fade op portret-naar-content overgang
- NOOIT shine sweep op avatars — alleen op primaire CTA buttons
- ALTIJD `skewX(-3deg)` op de hele card container
- ALTIJD `skewX(3deg)` counter-skew op de content sectie
- ALTIJD dezelfde card grootte (9rem portrait, 12rem min-height)
- ALTIJD foto als `absolute inset-0` zodat die de hele sectie vult

### CTA Buttons (Fortnite Style)

Primary action buttons use the same diagonal clip-path as the cards:
```css
clip-path: polygon(0 0, 100% 0, 100% calc(100% - 0.75rem), calc(100% - 0.75rem) 100%, 0 100%);
```

Rules:
- **Primary CTA** (Goedkeuren): `font-black uppercase tracking-[0.06em]`, green gradient, full-width, large padding (1rem vertical)
- **Secondary CTA** (Afwijzen): same clip-path, outline style, never louder than primary
- CTAs always positioned at the **bottom** of the card — the "GO" button pattern
- Hover: `brightness-110` + `scale(1.02)`, active: `scale(0.97)`

### 3-Layer Layout Model (per screen)

1. **Background Layer** — gradient mesh canvas (`sf-canvas`), low opacity, no interaction
2. **Mid Layer** — hero content (stat cards, character showcases), centered, 60-70% visual weight
3. **Foreground UI Layer** — angled cards with actions, semi-transparent, floating above content

### Visual Hierarchy (max 3 levels)

1. **PRIMARY** → The thing you're choosing/acting on (approval card, task card)
2. **SECONDARY** → Context panels (sidebar, stats bar, section headers)
3. **TERTIARY** → Labels, timestamps, counts

Contrast: CTA = fel color, UI = neutraal (wit/grijs), Background = gedempt

### Interaction Design

| State | Visual |
|-------|--------|
| Default | Neutraal glass card |
| Hover | Lift + glow + shine sweep + border brightens |
| Active/Pressed | Scale(0.97) snap |
| Pending | Amber pulse dot + avatar pulse ring |
| Locked/Resolved | Reduced opacity (0.6), muted colors |

All transitions: 200-300ms, ease-out. No delays. Feels: **instant + responsive**.

## Surfaces That Use This System

| Surface | File | What it renders |
|---------|------|----------------|
| `/onboard` choose phase | `app/src/app/onboard/page.tsx` (`FounderCard`) | Fortnite-style split-screen picker |
| `/onboard` reveal phase | `app/src/app/onboard/page.tsx` (`RevealPhase`, `PartnerCard`, `SpecialistCard`) | Partner circle + 10-card team grid with typewriter intro |
| Spotlight modal | `app/src/app/onboard/page.tsx` (`SpotlightModal`) | Full bio modal triggered by clicking a specialist |
| **Inbox** | `app/src/app/inbox/page.tsx` + `components/inbox/` | Angled cards + diamond avatars + Fortnite CTAs (Goedkeuren/Afwijzen) |
| Global CSS tokens | `app/src/app/globals.css` (`:root` + `sf-*` classes) | `--{id}-primary/secondary/accent` + `sf-angled-card` + `sf-avatar-frame` |

**All future surfaces MUST use this system:** Agent list pages, chat avatars, dashboard, employee profiles, CRM cards, project cards, notification cards, approval flows. Use AVATARFRAME for character cards, `sf-angled-card` for non-character interactive cards. Never fall back to round avatars or rectangular cards without skew.

### Card Transition Animations (goedgekeurd 2026-04-12)

Wanneer een card van de ene sectie naar de andere verplaatst (bijv. Goedkeuren → card verhuist van "Wacht op goedkeuring" naar "Afgehandeld"), gebruik deze animaties:

**Exit animation** (`sf-card-exit`): Card vliegt naar rechts uit de pagina
- `translateX(120%)` — volledig uit beeld naar rechts
- `opacity: 0` — fade out
- `0.5s cubic-bezier(0.55, 0, 1, 0.45)` — snelle acceleratie
- `pointer-events: none` — geen klikbaar tijdens animatie

**Enter animation** (`sf-card-enter`): Card schuift vanuit rechts het scherm in
- Start op `translateX(100%)` → eindigt op `translateX(0)`
- `opacity: 0 → 1`
- `0.6s cubic-bezier(0.34, 1.56, 0.64, 1)` — bouncy overshoot easing

**Timing pattern** (optimistic, instant feel):
```
Klik → DIRECT exit animatie starten (geen API wachten)
       ↳ API call in background (fire & forget)
       ↳ Na 500ms: state updaten + enter animatie in nieuwe sectie
       ↳ Na 1100ms: enter animatie class verwijderen
```

**REGEL: NOOIT wachten op API response voor de animatie.** De animatie moet instant voelen bij klik. API call loopt op de achtergrond. Dit is het "game-feel" principe — direct feedback, geen vertraging.

CSS classes in `app/src/app/globals.css`:
- `.sf-card-exit` — exit naar rechts
- `.sf-card-enter` — enter vanuit rechts

**Shine sweep** (`sf-btn-approve`) alleen op de primaire CTA (Goedkeuren button), NIET op cards of avatars.

## Layout Rules (for `/onboard`)

Chris has iterated on these proportions several times. **Do not change without explicit request.**

- Choose phase grid: `md:grid-cols-2 md:gap-0` with diagonal divider + VS badge in the middle.
- FounderCard: vertical stack of image on top + bio panel below (not side-by-side).
- Image aspect ratio: `3 / 4` with `height: clamp(22rem, 54vh, 36rem)` — taller than wide.
- Bio panel layout: bio + inline quote → 4-column stats strip → inline signature-moves strip → full-width CTA. Compact, target ~200px tall.
- The entire choose phase must fit within a 900px viewport without scrolling — verified with gstack-browse at 1440×900 and 1680×1050.
- Background is **light** (`#F7F7F9` base with radial founder-color glows at 10–20% alpha).
- Reveal phase: `lg:grid-cols-[22rem_1fr]` split with partner card on the left and team grid on the right.
- Team grid: `grid-cols-2 md:grid-cols-3 xl:grid-cols-4` with aspect-3/4 cards.
- Reveal sequence auto-advances on a 1.9s timer (first slot waits 2.6s for the founder intro to read).

## Instruction Priorities (from Chris)

1. **Keep layout proportions 1:1 when asked to change colors only.** Chris explicitly said "alleen qua kleur redesignen" on 2026-04-10.
2. **Light mode is non-negotiable** on `/onboard` since 2026-04-10. No switching back to dark without explicit request.
3. **Alex uses the LIGHT variant palette** (`#3BA7E0`) not the old dark navy (`#0B1F3A`). That navy is retired.
4. **Videos on hover play once, no repeat, no scale transform.**
5. **Both co-founders have video.** Specialists currently don't.
6. **Chris speaks Dutch** — UI copy is Dutch, character bios are Dutch, button labels are Dutch.
7. **Never rename characters** or change their `role` / `title`. They're brand assets.

## When Working On Anything Avatar-Related

Ask yourself: **"Is there a risk I'll end up with the wrong hex, the wrong image path, the wrong title, or a new palette that breaks the roster?"** If yes, open this skill first.

Check in this order:
1. **This skill** — master reference (you are here).
2. **`app/src/lib/onboard/team.ts`** — live code truth.
3. **`app/src/app/globals.css`** `:root` block — CSS tokens.
4. **`app/public/team/`** — asset presence.
5. **`app/src/app/onboard/page.tsx`** — reference implementation for how the data is rendered.

When extending the system (e.g. adding avatars to the chat sidebar), **copy the render patterns from `onboard/page.tsx`** — don't re-invent how the stats, pills, and CTAs are drawn. The visual language is already codified there.

## CLAUDE.md entries to keep in sync

Whenever you change the character roster, the color palette, or the avatar-related layout rules, also update:
- `CLAUDE.md` → "Current Status" and the relevant feature section
- `docs/memory/LATEST.md` (if there's an active memory pointer about the onboarding design)

Never let this skill drift from the code. If the code says Alex's primary is `#3BA7E0` and this skill says `#0B1F3A`, the skill is wrong — update the skill, not the code.

## Portrait Studio (live sinds 2026-04-15)

Portretten + intro clips zijn **niet meer statisch** — admins regenereren ze via `/portrait-studio` (admin-gated). De `team.ts` `image` en `video` velden dienen nu als *fallback* voor karakters zonder actieve DB variant.

**Runtime resolutie:**
- `getCharacterMeta(character)` in `app/src/lib/chat/character-routing.ts` retourneert `image: /api/team-image/<id>` + `video: /api/team-clip/<id>`.
- `/api/team-image/<id>` streamt de actieve `CharacterPortrait` uit storage, of 302 naar `/team/<id>.png`.
- `/api/team-clip/<id>` streamt de actieve `CharacterClip` (MP4, range support), of 302 naar `/team/<id>.mp4` (alleen alex + linn statisch), of 404.

**NOOIT handmatig portretten in `app/public/team/` vervangen** — upload ze via Portret Studio zodat de `CharacterPortrait` DB row geupdate wordt en alle UI surfaces via Socket.IO (`portrait:promoted` event) automatisch refreshen.

**UI surfaces die door Portrait Studio getoucht worden** (allemaal al geupdate):
- `dashboard-content.tsx` hero + roster
- `FounderCard.tsx` hover video + fallback image
- `PartnerCard.tsx` onboard thumbnail
- `CoCeoHeaderIcon.tsx` + `CoCeoOverlay.tsx` + `CoCeoSpotlight.tsx`
- `AgentLiveCard.tsx`, `agents/page.tsx`
- Inbox: `CharacterApprovalCard`, `InboxTaskCard`, `BuildApprovalCard`

Wanneer je een nieuwe surface toevoegt die een character-avatar toont: gebruik `/api/team-image/<id>` + `/api/team-clip/<id>`, nooit meer `character.image` / `character.video` direct.
