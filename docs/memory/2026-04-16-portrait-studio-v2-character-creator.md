# 2026-04-16 — Portrait Studio v2 (Character Creator + Scene Variant Director + Turnaround Generator)

**Status**: Gebouwd in één lange sessie boven op v1. Alle 12 business-team karakters gegseed met structured DNA + identity lock + differentiation + role object + scene defaults + allowed_scene_options. Single-shot generator én batch turnaround draaien beide door dezelfde structured prompt-builder. Variant-delete is hard-delete met FK protection. Image sync sweep gedaan over chat / setup / projects / onboard / agents zodat promoties uit Portret Studio overal doorslaan.

## Wat er nu werkt (volledig)

### 1. Identity DNA per karakter
- Schema: `CharacterIdentity` model met 60+ velden (DNA, identity_lock, differentiation_rules, role_object, reference_stack_policy, variant_intent_defaults, allowed_scene_options, anchors)
- Seed: `npx tsx scripts/seed-portrait-identities.ts` — idempotente upsert van 12 characters (Alex, Linn, Sanne, Lisa, Max, Tim, Mark, Kevin, Jess, Sophie, Tom, Victor)
- Dev team (Ravi/Daan/Eva/Nina) bewust NIET in deze laag — blijft `team.ts` only
- API: GET list, GET/PUT detail, POST preview voor live prompt-rendering zonder generation

### 2. Character Creator UI (volledige rewrite van CharacterEditor)
- Mode switch: **Bestaande medewerker · Re-render** ↔ **Nieuwe medewerker · Design from scratch**
- 7 secties: Style Lock (read-only) / Identity DNA (13 dropdowns + 3 colors) / Identity Lock Policy (6 strict-medium-soft sliders) / Differentiation Rules (uniqueness fields + must_not_overlap_with team-pills) / Role Object Lock (exact_count=1 hardcoded) / Scene Variant (zie #3) / Reference Stack (zie #4)
- Live overlap warnings — als jouw silhouette/hair/outfit/object botst met een teamgenoot uit `must_not_overlap_with` toont een banner "X collides with Y" en zelfde warning gaat in de prompt mee als "TEAM OVERLAP WARNINGS"
- Prompt preview collapsible — toont volledige 7-block JSON die naar de adapter gaat
- Field-level PUTs naar identity API zodat elke wijziging direct in DB landt

### 3. Rich Scene Variant (presentatie-regie)
- 10 variant velden: pose, action, crop, lighting, mood, cameraAngle, expressionIntensity, objectPresentation, gradientStyle, outfitVariation
- 3 subblokken in UI: **A. Framing** (pose/crop/cameraAngle/expressionIntensity), **B. Interaction** (action/objectPresentation/outfitVariation), **C. Atmosphere** (mood/lighting/gradientStyle/gradientColors)
- 6 preset-packs als 1-klik knoppen: 🎯 Profile Portrait, 👋 Friendly Intro, 💻 Working Moment, 🧠 Thought Leader, 🤝 Customer Ready, 🪪 Team Card
- Paarse **Surprise me** knop randomiseert binnen `allowed_scene_options` per karakter (Alex/Kevin/Sophie 1-op-1 uit Chris's spec, andere 9 role-passend gecureerd)
- "Terug naar defaults" knop wist alle overrides
- Dropdowns gefilterd via `filterAllowed()` — Alex zie je dus alleen z'n 3 toegestane poses, niet alle 27

### 4. Editable Identity Anchor (Slot 1)
- 3 toestanden via `AnchorState`:
  - **auto**: actieve portret uit `/api/team-image/<id>` (default), dashed blue border, badge "Auto"
  - **override**: user-uploaded image, solid blue border, badge "Custom"
  - **cleared**: dashed grey border, "Geen anchor" placeholder, inline upload knop, badge "Leeg"
- Hover-controls: ✏️ Pencil (vervang via upload) + ✕ X (clear) + ↺ RotateCcw (reset naar auto)
- Backend: `skipAutoAnchor: boolean` body-flag op generate-image — server injecteert dan NIET meer stiekem het actieve portret
- Bij override: storage-key van upload als refs[0]
- Bij cleared + geen andere refs in existing-mode: heldere 400 "Existing mode vereist ten minste een identity anchor"

### 5. Character Turnaround Generator
- Schema: `CharacterIdentityPack` + `CharacterIdentityPackShot` (cascading delete)
- 8 angles: front, three_quarter_left/right, profile_left/right, slight_low, full_body_front, half_body_seated
- 5 expressions: neutral, friendly_smile, focused, mid_speech, warm_smile
- 3 angle presets: Basic (3) / Standard (5) / Full Turnaround (8)
- 3 expression presets: Minimal (1) / Standard (3) / Full (5)
- 3 output modes: Portrait / Fullbody / **Higgsfield optimized** (consistente bg, identical outfit, neutral perspective, sharp focus, uniform lighting + collapse naar 1 expressie per angle)
- BASE prompt pattern: `{name}, same person, same identity, same face, same hairstyle, same clothing, same proportions. Do not change identity.` + DNA + role object + angle clause + expression clause + negatives + render directives
- Sequentieel per shot, dezelfde identity anchor voor alle, `fidelity:'high'` altijd
- API: POST generate-kit, GET packs/[characterId] list, GET packs/detail/[packId] + `?export=higgsfield` voor JSON download met `Content-Disposition: attachment`
- UI: paarse KitGenerator section onderaan CharacterEditor met preset radios + live `shotCount × cost`, packs-list met collapsible cards (status pill, JSON download knop, 4-8col shot tile grid met spinner/checkmark/error per tile)

### 6. Hard-delete varianten (bug-fix in deze sessie)
- Was soft-archive zonder filter → leek of trash niets deed → na refetch leek "alles weg" omdat alle eerder-archived rijen plotseling verborgen werden
- Nu: hard-delete (file van disk + DB row weg + previousId-pointers null + pack-shot pointers naar deze variant gemarkeerd `failed:variant_deleted`)
- 409 protection als variant nu actief is — heldere boodschap "promote eerst een andere variant"
- Per-card confirm pattern in UI: trash → ✕/✓ inline op die ene kaart → ✓ verwijdert ALLEEN die variant
- Error banner boven grid bij failures
- GET filtert `status:'archived'` weg (one-time cleanup van legacy soft-archived rijen)

### 7. Image sync sweep — promotie propageert door hele app
Plekken die nu `/api/team-image/<id>` (of `CharacterMeta.image`/`FOUNDER_CONFIG`) gebruiken in plaats van `character.image` direct uit team.ts:

**Chat surfaces (deze sessie)**
- `components/chat/team-badge.tsx` (3 spots: avatar stack header + in-room popover + add-list popover)
- `components/chat/MentionPicker.tsx` (@mention dropdown)
- `components/chat/CharacterBubble.tsx` (via CharacterMeta — al dynamisch)
- `app/chat/[sessionId]/page.tsx` (2 spots: empty-state team grid + planning preview)
- `app/chat/page.tsx` (chat-home grid)

**Setup / projects / agents (deze sessie)**
- `app/setup/phase5/StepTeamSelect.tsx` (onboarding team picker)
- `app/projects/[projectId]/agents/page.tsx` (3 spots in project agents grid)
- `app/projects/[projectId]/board/page.tsx` (kanban task avatar)
- `app/agents/team/[characterId]/page.tsx` (specialist detail BIG portrait)

**Onboard cinematic (deze sessie)**
- `components/onboard/SpecialistCard.tsx` (cinematic team reveal kaarten)
- `components/onboard/SpotlightModal.tsx` (per-specialist big popup)

**Al dynamisch sinds v1**
- Dashboard hero + roster
- FounderCard image + video, PartnerCard
- CoCeoHeaderIcon, CoCeoOverlay (FOUNDER_CONFIG), CoCeoSpotlight
- AgentLiveCard, agents/page grid
- Inbox: CharacterApprovalCard, InboxTaskCard, BuildApprovalCard, InboxNotificationCard

**Caveat Next/Image cache**: ~60s TTL voor Next image optimizer. Hard refresh (⌘⇧R) toont nieuw portret direct. Voor instant cross-tab updates kan optioneel een `?v={promotedAt}` query bust toegevoegd worden.

## Files added this session

```
app/prisma/schema.prisma                                              (+CharacterIdentity, CharacterIdentityPack, CharacterIdentityPackShot)
app/src/lib/portrait-studio/style-lock.ts                            (STYLE_LOCK_V3, GLOBAL_NEGATIVE_CONSTRAINTS)
app/src/lib/portrait-studio/identity-prompt.ts                       (buildIdentityPrompt, summarizeIntent, VariantIntent)
app/src/lib/portrait-studio/identity-seeds.ts                        (12 IDENTITY_SEEDS + SCENE_OVERRIDES + BASE_ALLOWED_SCENE_OPTIONS)
app/src/lib/portrait-studio/turnaround.ts                            (ANGLES, EXPRESSIONS, presets, planTurnaround, OUTPUT_MODE_TWEAKS)
app/src/app/api/portrait-studio/identity/route.ts                    (GET list)
app/src/app/api/portrait-studio/identity/[characterId]/route.ts      (GET, PUT)
app/src/app/api/portrait-studio/identity/[characterId]/preview/route.ts (POST preview)
app/src/app/api/portrait-studio/generate-kit/route.ts                (POST batch)
app/src/app/api/portrait-studio/packs/[characterId]/route.ts         (GET pack list)
app/src/app/api/portrait-studio/packs/detail/[packId]/route.ts       (GET pack + ?export=higgsfield)
app/src/app/portrait-studio/scene-presets.ts                         (6 presets + surpriseMe helper)
app/src/app/portrait-studio/identity-options.ts                      (15 enums + humanize)
app/src/app/portrait-studio/KitGenerator.tsx
app/src/app/portrait-studio/hooks/useGenerateKit.ts
app/scripts/seed-portrait-identities.ts
docs/memory/2026-04-16-portrait-studio-v2-character-creator.md       (this file)
```

## Files modified this session

```
app/prisma/schema.prisma                                             (extended scene-variant fields + allowed-list JSON columns)
app/src/lib/portrait-studio/identity-prompt.ts                       (3-subblock scene_variant: framing/interaction/atmosphere)
app/src/lib/chat/character-routing.ts                                (already had getCharacterMeta returning /api/team-image/<id>)
app/src/middleware.ts                                                (already admin-gating /portrait-studio + signed ref-image)

# UI rewrite
app/src/app/portrait-studio/CharacterEditor.tsx                      (full Character Creator: mode switch + 7 sections + scene presets + Surprise me + KitGenerator wired in + anchor state)
app/src/app/portrait-studio/RosterList.tsx                           (filter to TEAM_12_CHARACTER_IDS)
app/src/app/portrait-studio/PortraitStudioShell.tsx                  (filter to TEAM_12_CHARACTER_IDS)
app/src/app/portrait-studio/ReferenceStack.tsx                       (AnchorState auto/override/cleared with hover controls)
app/src/app/portrait-studio/VariantGallery.tsx                       (per-card delete confirm + error banner + hard-delete)
app/src/app/portrait-studio/hooks/useGenerate.ts                     (VariantIntentBody all 11 fields + skipAutoAnchor)

# API rewires
app/src/app/api/portrait-studio/generate-image/route.ts              (v2 contract: mode + variant + skipAutoAnchor)
app/src/app/api/portrait-studio/variants/route.ts                    (hard-delete + 409 active protection + GET filters archived)

# Image sync sweep
app/src/components/chat/team-badge.tsx                               (3 spots → /api/team-image/${char.id})
app/src/components/chat/MentionPicker.tsx
app/src/app/chat/[sessionId]/page.tsx                                (2 spots)
app/src/app/chat/page.tsx
app/src/app/setup/phase5/StepTeamSelect.tsx
app/src/app/projects/[projectId]/agents/page.tsx                     (3 spots)
app/src/app/projects/[projectId]/board/page.tsx
app/src/app/agents/team/[characterId]/page.tsx
app/src/components/onboard/SpecialistCard.tsx
app/src/components/onboard/SpotlightModal.tsx
```

## Workflow Higgsfield → Seedance (geverifieerd in code, te testen na key-config)

1. Promote een goed Alex portret in Portret Studio → wordt identity anchor
2. Klik **Genereer Character Set** → kies Standard (5) of Full Turnaround (8) + Higgsfield optimized + High 1024² → ~$0.70-$1.12 per pack
3. Pack komt binnen sequentieel; elke shot gebruikt zelfde anchor + zelfde DNA + zelfde BASE prompt + alleen angle/pose variatie
4. Click **JSON** download knop → Higgsfield-ready JSON met absolute image URLs
5. Upload pack naar Higgsfield → bouw character rig
6. Rig dump naar Seedance i2v → animated intro clips
7. Promote clip in Portret Studio Intro Clip tab → `/api/team-clip/<id>` serveert overal in de app

## Volgende stappen

- **OpenAI org verification** check op platform.openai.com (anders 429 op elke gpt-image-1.5 call)
- **fal.ai key** toevoegen via `/admin?tab=ai-provider → Provider toevoegen → fal.ai` als je Seedream of Seedance wilt
- Eerste echte test: regenereer Alex portret (zit nu op stale variant), promote nieuwe, check of dashboard hero + chat avatars meebewegen na refresh
- Daarna: Surprise me 5x voor Alex om presentatie-regie te valideren
- Daarna: Genereer Character Set Standard (5 angles) Higgsfield optimized voor Alex → 5 angles, $0.70 → JSON download → eerste Higgsfield rig

## Niet gebouwd in v2 (v3 backlog)

- NewEmployeeWizard met step-by-step DNA designer (mode `new_employee` werkt wel maar zonder wizard)
- Consistency Score per pack (face/hair/outfit similarity %)
- Per-tab Socket.IO portrait broadcast met cache bust query (hot-reload werkt, Next/Image cache 60s)
- Bulk Surprise Me die N varianten in één call genereert
- Pack-level "Promote alle shots als pack" knop
- Drafts tabel + Custom characters runtime loader (schema staat klaar, geen UI)
