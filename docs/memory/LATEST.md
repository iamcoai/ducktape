# Latest Memory Pointer

Gebruik bij `continue` eerst:

- **[2026-04-16-portrait-studio-v2-character-creator.md](/Users/christianbleeker/Desktop/cocreators/docs/memory/2026-04-16-portrait-studio-v2-character-creator.md) — ALLERMEEST RECENT**: Portrait Studio **v2** — Character Creator + Scene Variant Director + Turnaround Generator. Boven op v1: structured `CharacterIdentity` per karakter (60+ velden, 12 business chars geseed), 7-block prompt builder met team-overlap warnings, mode switch (Bestaande Re-render ↔ Nieuwe From Scratch), 3-subblock Scene Variant (Framing/Interaction/Atmosphere) met 6 preset-packs + paarse Surprise Me binnen role-safe allowed_scene_options, editable identity anchor (Slot 1 hover-controls auto/override/cleared + skipAutoAnchor backend flag), Character Kit Generator met 8 angles × 5 expressions, Higgsfield optimized output mode + Higgsfield-ready JSON export, hard-delete varianten met 409 active-protection en per-card confirm, image sync sweep zodat promoties doorslaan naar chat / setup / projects / onboard / agents.
  - Ship doc: `docs/memory/2026-04-16-portrait-studio-v2-character-creator.md`
  - v1 Ship doc: `docs/memory/2026-04-15-portrait-studio-ship.md`
  - PRD: `docs/superpowers/specs/2026-04-15-portrait-studio-prd.md`
  - Plan: `docs/superpowers/plans/2026-04-15-portrait-studio-plan.md`
- [2026-04-15-portrait-studio-ship.md](/Users/christianbleeker/Desktop/cocreators/docs/memory/2026-04-15-portrait-studio-ship.md) — Portrait Studio v1 (multi-provider adapter laag, single-shot generator, dynamic /api/team-image route).
- [2026-04-15-portrait-studio-prd-drafted.md](/Users/christianbleeker/Desktop/cocreators/docs/memory/2026-04-15-portrait-studio-prd-drafted.md) — PRD + plan voorafgaand aan de bouw (historische context voor de keuzes die tijdens implementatie vastgelegd zijn).
- [2026-04-15-ui-polish-dashboard-onboarding.md](/Users/christianbleeker/Desktop/cocreators/docs/memory/2026-04-15-ui-polish-dashboard-onboarding.md) — Dashboard hero gesynced met BrandConfig.selectedCoFounder (Alex↔Linn dynamisch), RevealPhase typewriter tempo 18→45ms + dynamische auto-advance, `/setup` auto-reset wanneer DB leeg is, user lifecycle scripts. Klaar voor demo opname `info@co-creatie.ai` / `admin123`.
- [2026-04-14-onboarding-v3-async-session.md](/Users/christianbleeker/Desktop/cocreators/docs/memory/2026-04-14-onboarding-v3-async-session.md) — Onboarding V3 + async background wiki synthesis + stop-fix + 4 multi-site tests. **1 test open (Test #5 cocreators async mystery — 1/8 wiki docs, root cause onbekend). BLOCKER voor SEO Machine en voor Portrait Studio bouwbeslissing.**
- Volledig sessie-verhaal 14 april (4 uur): [docs/crawl-research/_SESSION-LOG-2026-04-14.md](/Users/christianbleeker/Desktop/cocreators/docs/crawl-research/_SESSION-LOG-2026-04-14.md)
- [2026-04-13-masterplan-complete.md](/Users/christianbleeker/Desktop/cocreators/docs/memory/2026-04-13-masterplan-complete.md) — Multica Master Plan VOLLEDIG gebouwd, alle fases klaar, MOET NOG GETEST WORDEN
- [2026-04-13-multica-integration-devteam.md](/Users/christianbleeker/Desktop/cocreators/docs/memory/2026-04-13-multica-integration-devteam.md) — Fase 0+1 (security + reliability + dev team)

## Direct volgende stap (2026-04-16 — Portrait Studio v2 LIVE, OpenAI key actief)

OpenAI API key staat al actief in DB (Alex heeft al een custom portret van vorige sessie). fal.ai key staat nog niet — pas toevoegen als je Seedream/Seedance wilt.

1. **Validate Character Creator** — open `/portrait-studio`, kies Alex, scroll naar Identity DNA: alle 13 dropdowns moeten gevuld zijn met Chris's spec waarden (early_30s, male, dark_blonde etc.). Surprise me knop test in Scene Variant: dropdown waarden moeten binnen Alex's allow-list blijven (4 moods: calm_strategic / friendly_confident / executive_calm / approachable_competent).
2. **Test Slot 1 anchor controls** — hover op Identity anchor tile: ✏️ Pencil opent file picker → uploaden vervangt anchor, ✕ X wist 'm, ↺ herstelt naar auto.
3. **Single-shot generation** — kies een preset (bv. Working Moment), klik **Genereer variant** met n=1, bekijk variant in gallery.
4. **Character Set generation** (Higgsfield workflow) — KitGenerator section onderaan, kies Standard (5) + Higgsfield optimized + High 1024² → ~$0.70 → wacht 60-90s → klik JSON download knop → upload naar Higgsfield voor character rig.
5. **Sync verificatie** — promote nieuwe variant → refresh `/chat`, `/agents`, `/onboard` → check of avatar overal mee verandert (cache hint: ⌘⇧R voor instant).
6. **Hard delete** — klik trash op een niet-actieve variant → bevestig met ✓ → row weg, file weg, gallery refresh. Op actieve variant: 409 banner.

Dependencies al geïnstalleerd: `openai@^5`, `@fal-ai/client@^1`, `sharp@^0.33`. Lokaal gebruikt `shouldUseDataUris()` automatisch base64 data URIs voor fal ref images zolang `PUBLIC_BASE_URL` nog op `http://localhost:3000` staat.

## Speciale Triggers

Bij **"GA DOOR"**:
1. Check OpenAI + fal.ai keys: `sqlite3 app/prisma/dev.db "SELECT provider, authType FROM ProviderConnection WHERE isActive=1"`
2. Genereer de 12 business-team portretten via Portret Studio Character Creator (single-shot eerst, dan Character Set voor turnaround)
3. Voor dev team (Ravi/Daan/Eva/Nina): die zitten NIET in v2 identity laag — gebruik nog de oude single-shot flow met manuele prompts of breid `IDENTITY_SEEDS` uit met dev karakters

Bij **"PORTRAIT STUDIO BUG"**:
- Ship docs: `docs/memory/2026-04-16-portrait-studio-v2-character-creator.md` (v2) + `2026-04-15-portrait-studio-ship.md` (v1)
- Backend: `app/src/lib/portrait-studio/` — adapters self-registreren via barrel import in `providers/index.ts`
- Als generate 500't: check server log voor `[portrait-studio]` prefix; meestal credential_missing of fal upload URL issue
- Als delete "ALLES wist": waarschijnlijk legacy soft-archived rijen die nu één-keer verborgen worden door nieuwe GET filter → niet echt een bug, alleen visuele cleanup
- Als prisma.X is undefined: dev server restart nodig na schema migration (`pkill -f "tsx server.ts" && npx tsx server.ts`)
- Client crash met `child_process` / `sharp`: UI importeert per ongeluk uit `@/lib/portrait-studio` barrel (bevat sharp). Importeer alleen uit specifieke files: `@/lib/portrait-studio/prompt` + `pricing`.

Bij **"NIEUWE SCENE / IDENTITY VELDEN"**:
- Schema: `app/prisma/schema.prisma` → `CharacterIdentity` model
- Enums: `app/src/app/portrait-studio/identity-options.ts`
- Seeds + per-character overrides: `app/src/lib/portrait-studio/identity-seeds.ts` (`SCENE_OVERRIDES` map)
- Prompt builder: `app/src/lib/portrait-studio/identity-prompt.ts` (`sceneVariant()` + JSON shape)
- UI dropdowns: `app/src/app/portrait-studio/CharacterEditor.tsx` (Section F. Scene Variant)
- Re-seed: `npx tsx scripts/seed-portrait-identities.ts` (idempotent)
- Restart dev server na Prisma schema change.

Bij **"TEST"**:
- `cd app && npx tsx server.ts` (custom server met Socket.IO + Next.js)
- Pre-flight: DB reset + `/setup` auto-reset doet de rest + `/tmp/cocreators-logs/server.log` + `test-start-marker`
- Chris klikt de flow, Bob kijkt mee via log

Bij **"CHAT BUGS"**:
- Lees `memory/project_chat_interface_qa.md`
- Stop-knop fix (2026-04-14): OpenWebUI pattern — direct abort via registry, geen polling

Bij **"SEO MACHINE"**:
- Lees `docs/superpowers/specs/2026-04-14-seo-machine-reverse-engineering.md`
- Eerste echte user: Gina (Driftawave). 5-8 dagen sprint voor v1.
- Prerequisite: onboarding stable (blocker Test #5 opgelost).
