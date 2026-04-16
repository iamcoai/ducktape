# 2026-04-15 — Portrait Studio PRD + implementation plan drafted — MULTI-PROVIDER (NOT BUILT)

**Update later op 15 april 2026**: Chris vroeg om óók Seedance 2.0 via API te ondersteunen. PRD + plan zijn uitgebreid naar een multi-provider architectuur achter een unified `ImageAdapter` / `VideoAdapter` interface. Drie providers in v1:
- **OpenAI gpt-image-1.5** (image, primary, enige met `input_fidelity:"high"` deterministic identity lock)
- **ByteDance Seedream 4.5 via fal.ai** (image, failover + 4K + permissievere filter, $0.04 flat)
- **ByteDance Seedance 2.0 via fal.ai** (video image-to-video, $0.2419/sec fast 720p)

Fal.ai is de toegangsroute voor beide ByteDance modellen — direct Volcano Engine blokkeert Westerse devs met Chinese KYC (zie `UI-TARS-desktop#826`).

Schema uitbreidingen: `CharacterPortrait` + `CharacterPortraitVariant` (met `provider` kolom) + nieuwe `CharacterClip` + `CharacterClipVariant` + shared `PortraitBudget` ($50/dag default).

API uitbreidingen: aparte `/generate-image` en `/generate-video` routes, nieuwe `/api/team-clip/[id]` dynamic route voor video fallback (huidige Alex/Linn `/team/*.mp4` intro clips blijven werken).

Plan schaal: 9 stages → 11 stages, ~100 subtaken → ~140 subtaken, 9-12u → 14-18u.

## Originele context (eerste helft van de dag)

## Context
Chris was op weg uit en gaf een 1.5 uurs ULTRATHINK briefing: ontwerp een admin-app binnen `/admin?tab=plugins` → Apps tab waarmee portretten van AI medewerkers gegenereerd worden via OpenAI's image generation, met de COCREATORS "stylized 3D AI employee" system prompt + een reference image van de specifieke character voor consistentie. Toekomstvisie: ook volledig nieuwe AI medewerkers tot leven roepen via dezelfde app.

Instructie was: PRD + plan + ULTRATHINK deep research op basis van bewezen open-source repos, niks bouwen, geen vragen stellen.

## Wat is afgerond (geen code, alleen docs)

### Vier parallel research agents
1. **Admin plugins/apps mapping** — `/admin` gebruikt client state (geen search params), Apps tab zit op `app/src/app/admin/page.tsx:357`. App registry in `app/src/lib/app-registry.ts` (één-regel toevoeging voldoende). Admin-gate via `middleware.ts:34-37` role=ADMIN check. Nieuwe internal app registreren = append to `APP_DEFINITIONS` + page onder `/src/app/{appId}/page.tsx`.
2. **Image storage + character rendering** — 16 characters in `app/src/lib/onboard/team.ts` (FOUNDERS + SPECIALISTS + DEV_TEAM). DEV_TEAM heeft nog GEEN portret files. Alle surfaces die `char.image` lezen gemapped (23 plekken). Storage `IStorageBackend.putBuffer` is klaar voor gegenereerde PNGs. Drie swap-opties A/B/C gepresenteerd.
3. **OpenAI provider auth** — `ProviderConnection` model, AES-256-GCM in `app/src/lib/encryption.ts`. `getDecryptedCredential(connectionId)` retourneert `{apiKey}`. `resolveProviderCredentialOrder(userId, 'openai')` sorteert oauth > token > api_key. **KRITIEK**: image gen MOET via api.openai.com, OAuth via chatgpt.com ondersteunt geen `/images/edits`. Official `openai` SDK niet geïnstalleerd — alleen `@ai-sdk/openai` — moet nog toegevoegd worden.
4. **Deep web research gpt-image-1** — `gpt-image-1.5` (16 dec 2025) is het target model: 20% goedkoper dan v1 + beter face preservation (de KEY improvement voor consistent character art). `/v1/images/edits` accepteert tot **16 reference images**. `input_fidelity: "high"` is dé knob voor identity lock. Output altijd `b64_json` — direct decoden en persisten. Pricing high 1024x1024 = $0.167/image → 5 variants = $0.85. Retries nodig voor `content_policy_violation` (strip adjectives). Rate limits: Tier 3 = 25 RPM. Canonical referentie: **openai/build-hours** `13-image-gen/imagegen-demo/src/app/api/generate/route.ts` (MIT).

### Geleverde docs

1. **PRD**: `docs/superpowers/specs/2026-04-15-portrait-studio-prd.md` (~560 regels)
   - 16 secties: summary, why now, non-goals, glossary, personas, success metrics, experience requirements, functional reqs (v1: F1-F25 must/should + v2: F26-F30), non-functional, user flows (happy + 4 error paths), architecture (provider routing + SDK + storage + data model + API surface + Socket.IO events + integratiepunten), COCREATORS style prompt LOCKED verbatim, risks, prior-art, rollout, DoD checklist.
   - Belangrijkste architecturale keuzes:
     - Model `gpt-image-1.5` primary, `gpt-image-1` fallback
     - Official `openai` npm package naast bestaande `@ai-sdk/openai`
     - Option C hybrid storage: team.ts blijft default, DB row override, dynamic route `/api/team-image/[characterId]` — dus `getCharacterMeta()` update = 1 regel die alle surfaces meeneemt
     - Nieuwe Prisma models: `CharacterPortrait`, `CharacterPortraitVariant`, `PortraitBudget` (v1) + `Character`, `CharacterDraft` (v2 stubs geschreven maar leeg)
     - `authType === 'api_key'` filter op credential resolution; 409 error met CTA voor OAuth-only users
     - Budget cap default $20/day per user

2. **Plan**: `docs/superpowers/plans/2026-04-15-portrait-studio-plan.md` (~380 regels)
   - 9 stages, ~100 checkbox sub-tasks, 9-12 uur werk geschat
   - Stage 0 pre-flight: OpenAI org verification + API key check eerst (blocker als ontbreekt)
   - Stage 1 schema + deps in één migration (incl. v2 stubs om dubbele migration te voorkomen)
   - Stage 2-3 helpers + 10 API routes
   - Stage 4 wiring in `character-routing.ts` + 23 UI call sites waar `/team/` hardcoded staat
   - Stage 5 app-registry registratie (1 regel)
   - Stage 6 UI shell + 10 components (RosterList, CharacterEditor, ReferenceStack, PromptComposer, GenerationControls, VariantGallery, VariantZoomModal, BudgetBanner, ActivityDrawer, useGenerate hook)
   - Stage 7 Socket.IO real-time variant streaming + cross-tab portrait invalidation
   - Stage 8 DoD — gstack-browse evidence per feature, volledig 16-char refresh als real-world demo
   - Stage 9 docs + memory updates

### COCREATORS style prompt is verbatim vastgelegd
De volledige "You are designing a stylized 3D AI employee..." prompt van Chris staat in PRD §12 als locked SYSTEM prompt. Admin kan 'm alleen lezen, niet wijzigen. Alleen `promptCharacter` (subject beschrijving) + `promptScene` (pose/achtergrond) zijn editable. Seeds per character worden afgeleid uit `team.ts` velden (personality, experience, signatureMoves[0]).

## Wat NIET is gedaan
- Geen code geschreven. Nul regels in `app/src/`.
- Geen Prisma migration uitgevoerd.
- Geen npm install.
- Geen skill update (cocreators-avatar-design kan later).

## Referenties verzameld
- [openai/build-hours — imagegen-demo](https://github.com/openai/build-hours/tree/main/13-image-gen/imagegen-demo) — PRIMARY port target
- [LibreChat OpenAIImageTools.js](https://github.com/danny-avila/LibreChat/blob/main/api/app/clients/tools/structured/OpenAIImageTools.js) — multipart + persistence patterns
- [OpenAI Cookbook — high-fidelity edits](https://developers.openai.com/cookbook/examples/generate_images_with_high_input_fidelity)
- [OpenAI API Reference — images.edit](https://developers.openai.com/api/reference/resources/images/methods/edit)
- Alle bronnen met dates + stars in PRD §14

## Direct volgende stap
Chris moet beslissen of Portrait Studio NU gebouwd wordt of na onboarding V3 blocker (Test #5 cocreators async mystery — zie `2026-04-14-onboarding-v3-async-session.md`). Als hij GO geeft:
1. Stage 0 pre-flight eerst (org verification, API key check)
2. Volg plan sequentieel, tick elke box
3. Geen DoD-skip — elke surface via gstack-browse bewezen

## Afspraken / werkstijl
- Deze hele output is geschreven zonder Chris te storen tijdens zijn 1.5u afwezigheid.
- ULTRATHINK met 4 parallel research agents = ~4 min verzamelen, 30 min schrijven.
- Research samengevat in sourced markdown met expliciete `verified via URL` footnotes.
- Zero "ongeveer" claims: alle stars/pricing/params komen uit geciteerde bronnen.

## Relevante bestanden
- `docs/superpowers/specs/2026-04-15-portrait-studio-prd.md` — PRD
- `docs/superpowers/plans/2026-04-15-portrait-studio-plan.md` — executie plan
- `app/src/lib/onboard/team.ts` — character roster source of truth
- `app/src/lib/chat/character-routing.ts` — `getCharacterMeta()` target voor 1-regel swap
- `app/src/lib/app-registry.ts` — toevoegen van `portrait-studio` entry
- `app/src/lib/providers/auth-profiles.ts` — `resolveProviderCredentialOrder` + `getDecryptedCredential` hergebruik
- `app/src/lib/storage/local-backend.ts` — `putBuffer` target voor gegenereerde PNGs
