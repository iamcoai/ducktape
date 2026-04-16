# 2026-04-15 — Portrait Studio v1 LIVE

**Status**: Gebouwd, getest via gstack-browse. Draait lokaal op `http://localhost:3000/portrait-studio`. Wacht alleen op OpenAI + fal.ai API keys voordat er daadwerkelijk beeld kan worden gegenereerd.

## Wat nu werkt

1. **Admin-gate** — `info@co-creatie.ai` (role `ADMIN`) ziet het. Middleware redirect alle anderen van `/portrait-studio` en 403s op `/api/portrait-studio/*`.
2. **Dynamic assets** — `/api/team-image/<id>` serveert het actieve portret of 302't naar `/team/<id>.png`. Dashboard, FounderCard, PartnerCard, CoCeo-overlay, AgentLiveCard, inbox cards gebruiken deze route allemaal.
3. **Provider registry** — `fal.ai` staat in `recommended` groep. Admin kan key toevoegen via `/admin?tab=ai-provider → Direct Providers → Provider toevoegen → fal.ai`.
4. **Apps registry** — Portret Studio staat in `/admin?tab=apps`, default uit. Tijdens test geflipt → sidebar toont het icoon direct.
5. **Adapter failover** — `generateImageWithFallback(['openai','fal-seedream'])` vangt content_policy / rate_limit / 5xx en schuift door naar de volgende adapter. Refund op de eerste, charge op de tweede. Emit `portrait:fallback` Socket.IO event.
6. **Budget** — `PortraitBudget` model, dagcap $50, `breakdownByProvider`, PATCH endpoint voor cap-verhogen. Reserve/charge/refund rond elke generatie.
7. **Variant persistence** — elke uitgekomen variant landt in `CharacterPortraitVariant` of `CharacterClipVariant`. Promote schrijft `CharacterPortrait` / `CharacterClip` met `previousId` zodat revert werkt.
8. **UI** — alle 16 karakters in de roster. Tabs Portret / Intro clip. Reference stack slot 0 = identity anchor (auto-geladen uit actief of static). Provider-picker (Automatisch / OpenAI / Seedream) met disabled tooltips voor missing keys. Live cost estimate. VariantGallery met promote/download/delete. VariantZoomModal. BudgetBanner met breakdown-hover. FallbackToast. Socket.IO invalidate van TanStack Query.

## Volgende stappen voor Chris

1. Open `/admin?tab=ai-provider` en voeg **OpenAI** api_key toe. OpenAI org moet geverifieerd zijn (anders 429 op elke gpt-image-1.5 call).
2. Maak een fal.ai account, voeg betaalmethode toe, genereer een key op `fal.ai/dashboard/keys`, plak in **Provider toevoegen → fal.ai**.
3. Open `/portrait-studio`, kies een karakter (bv. Ravi of Daan — die hebben nog geen static portret), laat seeds staan of tweak `promptCharacter` / `promptScene`, klik **Genereer variant**.
4. Herhaal voor alle 4 dev-team karakters (Ravi, Daan, Eva, Nina) want die hebben `/team/*.png` nog niet — overal in de app staat Alex als fallback.
5. Voor intro clips: kies Sanne, Mark, of iemand anders, switch naar **Intro clip** tab, tweak motion prompt, klik **Genereer clip**. Kosten ~€ 1.21 per 5s clip @ 720p fast.

## Wat NIET gebouwd is (v2 follow-up in plan)

- `NewEmployeeWizard` (step-by-step form om volledig nieuwe AI medewerker te kneden)
- `CharacterDraft` CRUD endpoints
- Soul template auto-generator voor gedrafte karakters
- Runtime character loader die `Character` rows merget in `ALL_CHARACTERS`

Schema voor deze v2 stubs is al gemigreerd, dus ready voor een volgende sprint.

## Test bewijs

- `npx tsc --noEmit --skipLibCheck` → clean
- Server draait via `npx tsx server.ts` met Socket.IO
- `/portrait-studio` HTTP 200, rendert alle 16 karakters + hero + tabs + controls
- POST `/api/portrait-studio/generate-image` met `provider: openai` zonder key → 409 `{error:"api_key_required", cta:"/admin?tab=ai-provider", missing:["openai"]}`
- `/api/portrait-studio/providers` lijst 3 adapters met `configured:false`
- `/api/team-image/alex` → 302 `/team/alex.png`
- `/admin?tab=apps` toggle voor Portret Studio geflipt → sidebar toont het icoon

## Files toegevoegd

```
app/prisma/schema.prisma                                       (+7 models, +2 User relations)
app/src/lib/portrait-studio/
├── index.ts                 (public barrel)
├── prompt.ts                (STYLE_SYSTEM_PROMPT + SEEDS voor 16 karakters)
├── pricing.ts               (OPENAI_IMAGE_PRICE_CENTS + Seedance per-sec)
├── storage.ts               (sharp thumbs, signed refs, clip poster gradient)
├── budget.ts                (reserve/charge/refund)
├── idempotency.ts           (10-min LRU per requestId)
└── providers/
    ├── types.ts             (ImageAdapter/VideoAdapter/AdapterError/CredentialMissingError)
    ├── registry.ts          (IMAGE_ADAPTERS map + generateImageWithFallback)
    ├── credentials.ts       (getOpenAIApiKey, getFalApiKey, hasApiKey)
    ├── openai-image.ts      (gpt-image-1.5 → gpt-image-1)
    ├── fal-seedream.ts      (fal-ai/bytedance/seedream/v4/edit)
    ├── fal-seedance.ts      (bytedance/seedance/v1/pro of /lite/image-to-video)
    └── index.ts             (barrel met self-register imports)
app/src/lib/socket/portrait-events.ts
app/src/app/api/portrait-studio/{upload-ref,ref-image/[...key],generate-image,generate-video,portraits/[characterId],clips/[characterId],variants,variants/[id]/{image,video},providers,budget,audit}/route.ts
app/src/app/api/team-image/[characterId]/route.ts
app/src/app/api/team-clip/[characterId]/route.ts
app/src/app/portrait-studio/
├── page.tsx                 (server auth gate)
├── PortraitStudioShell.tsx  (hero + layout + Socket.IO)
├── RosterList.tsx
├── CharacterEditor.tsx      (Portret/Intro clip tabs + controls)
├── ReferenceStack.tsx       (drag-drop, paste, 16 slots)
├── VariantGallery.tsx       (grid + zoom modal)
├── BudgetBanner.tsx
├── FallbackToast.tsx
├── types.ts
└── hooks/{usePortraitSocket,useGenerate}.ts
```

## Files gewijzigd

- `app/prisma/schema.prisma` — 7 nieuwe models + 2 inverse relations op User
- `app/src/middleware.ts` — admin-gate op `/portrait-studio` en `/api/portrait-studio/*`, signed path voor `/api/portrait-studio/ref-image/`
- `app/src/lib/chat/character-routing.ts` — `getCharacterMeta()` returnt nu dynamic URLs
- `app/src/lib/app-registry.ts` — `portrait-studio` entry
- `app/src/lib/providers/registry.ts` — `fal` provider entry
- `app/src/app/admin/page.tsx` — `Image: ImageIcon` in APPS_ICON_MAP
- 8 UI componenten — `/team/<id>.png` → `/api/team-image/<id>` (dashboard-content, FounderCard, PartnerCard, CoCeoHeaderIcon, CoCeoOverlay, CoCeoSpotlight, AgentLiveCard, agents/page, inbox cards)

## Dependencies

```
npm install openai@^5 @fal-ai/client@^1 sharp@^0.33 --save --legacy-peer-deps
```

(legacy-peer-deps is vanwege pre-existing @emoji-mart/react React 18 peer conflict, niet gerelateerd aan deze feature.)
