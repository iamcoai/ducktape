# AI Agnostic Score — 6 / 10

**Datum**: 9 april 2026
**Methodologie**: parallelle deep dive audits door code exploration agents, vergeleken met OpenClaw + Open-WebUI reference implementaties.

## Het oordeel

COCREATORS is **matig agnostic**: structureel opgezet om meerdere providers te ondersteunen, maar operationeel gekoppeld aan een kleine subset door verschillende vormen van hardcoding en drift.

**Sterke punten** (waarom 6 en niet lager):
- Vercel AI SDK als abstractielaag met 14 providers in registry
- OpenAI-compatible pattern — nieuwe provider met OpenAI-achtige API is triviaal
- Multi-credential rotation + cooldowns (geport uit OpenClaw)
- Runtime model discovery voor OpenRouter
- Rijke admin UI (1891 regels) voor provider beheer
- Encryption (AES-256-GCM) netjes geïmplementeerd
- Per-user guardrails + per-role allowlists

**Zwakke punten** (waarom 6 en niet 8 of 9):
- Daemon (cocreatie-cli/server.js) heeft volledig gescheiden provider routing met **3** hardcoded providers
- 3 gedupliceerde pricing tables die uit sync kunnen raken
- Geen runtime discovery voor directe providers (alleen OpenRouter)
- Geen Ollama / self-hosted provider support in registry
- OpenAI dual-auth hardcoded special case in routing code
- OAuth provider whitelist hardcoded: `VALID_PROVIDERS = ['openai', 'google']`
- Schema defaults: `ChatSession.model @default("openai/gpt-4o")`, `Agent.model @default("openai/gpt-4o")`
- Support chat hardcoded op `google/gemini-2.0-flash-001`
- pi-ai Codex adapter hardcoded model map `gpt-4o → gpt-5.4`
- Geen cross-model fallback chain (alleen intra-provider credential rotation)

## Vergelijkingsmatrix

| Feature | COCREATORS | OpenClaw | Open-WebUI |
|---|---|---|---|
| Aantal providers | 14 in registry | 40+ in plugin SDK | Onbeperkt via parallel arrays |
| Multi-credential rotation | ✅ | ✅ (auth profiles) | ⚠️ (simpele parallel arrays) |
| Exponential backoff | ✅ 1s-60s cap | ✅ 1m-1u cap | ❌ |
| Billing vs rate-limit differentiatie | ❌ | ✅ (5u-24u billing) | ❌ |
| Cross-model fallback chain | ❌ | ✅ `fallbacks: [...]` | ❌ |
| Runtime model discovery | ⚠️ alleen OpenRouter | ✅ via plugin hooks | ✅ via provider /models endpoints |
| Self-hosted / Ollama support | ❌ | ✅ first-class | ✅ first-class |
| Plugin SDK voor providers | ❌ hardcoded switch | ✅ 23 hooks | ⚠️ Python HTTP pipelines |
| Admin UI | ✅ 1891 regels rich | ❌ CLI only | ✅ vergelijkbaar |
| Encrypted credentials | ✅ AES-256-GCM | ⚠️ files in ~/.openclaw | ⚠️ env + plain DB |
| Daemon + web split | ❌ gescheiden | N/A (is CLI) | ❌ mono web app |
| Per-user budget/limits | ✅ | ⚠️ via cost hooks | ❌ |
| Session stickiness (cache warming) | ❌ | ✅ | ❌ |
| OAuth for non-OpenAI/Google | ❌ | ✅ per provider | ⚠️ per provider |

**Conclusie uit matrix**: COCREATORS zit tussen OpenClaw en Open-WebUI qua features. Rijker dan Open-WebUI in sommige opzichten (multi-credential rotation, encryption), minder rijk dan OpenClaw in andere (plugin SDK, cross-model fallback, billing differentiation).

## Wat "6/10" praktisch betekent

**Je kunt**:
- Een nieuwe OpenAI-compatible provider toevoegen in ~2 uur (registry entry + icon + label)
- Meerdere credentials per provider roteren
- OAuth gebruiken voor OpenAI en Google
- Admin UI gebruiken om modellen te enablen/disablen
- Per-user budget en allowlist instellen
- OpenRouter als catch-all fallback gebruiken

**Je kunt niet (zonder code change)**:
- Ollama of LM Studio verbinden
- Een nieuwe provider met niet-OpenAI-compatible API toevoegen (bv. Cohere native)
- Admin chat naar een nieuwe provider routen
- Cross-model fallback chains instellen (primary → fallback1 → fallback2)
- Nieuwe modellen voor directe providers zien verschijnen zonder code push
- OAuth gebruiken voor andere providers dan OpenAI/Google
- De daemon een ander model laten gebruiken dan de 3 hardcoded

## Schaal van 1-10 breakdown

### 1-3: Hardcoded
Eén provider, geen flexibiliteit. Typisch een vroege prototype fase. **Niet COCREATORS.**

### 4-5: Multi-provider via switch
Switch statements per provider, nieuwe provider = code push, geen runtime flexibility. COCREATORS's daemon alleen.

### 6: **Matig agnostic** ← COCREATORS is hier
Abstractielaag aanwezig, werkt voor meerdere providers, maar met operationele beperkingen. Defaults zijn nog hardcoded, niet alle providers zijn gelijk behandeld, sommige paden hebben speciale cases.

### 7-8: Goed agnostic
Runtime model discovery, gedeelde code over alle paden, geen schema-level defaults op specifieke providers, config-driven allowlists, echte cross-model fallback. OpenClaw + Open-WebUI zitten hier.

### 9-10: Volledig agnostic
Plugin SDK met runtime provider registration, zonder code push een nieuwe provider toevoegen, per-provider capability discovery, gedistribueerde credential management. Geen bekende reference implementatie.

## Waarom 6 en niet 5 of 7?

**Waarom niet 5**: COCREATORS heeft **substantiele** agnostic infrastructure. De registry.ts abstractie is schoon, multi-credential rotation werkt, de admin UI is rijk, encryption is correct. Dit zijn geen 5-niveau indicatoren.

**Waarom niet 7**: de bottlenecks zijn niet cosmetisch. De daemon is een **volledig gescheiden** codebase met hardcoded providers. De pricing tables zijn **3x gedupliceerd**. Geen runtime discovery voor direct providers. Geen cross-model fallback. Deze zijn structureel, niet "nice to have".

**Dus 6**: de fundering is er, de invulling is onaf.

## Impact van fix prioritering

Als de top 7 bottlenecks worden gefixed:

| Bottleneck gefixed | Nieuwe score |
|---|---|
| Alleen #1 (pricing dedup) | 6.5 |
| #1 + #2 (daemon unified) | 7.5 |
| #1 + #2 + #3 (strategy pattern voor apiType) | 8.0 |
| Alle top 7 | 8.5-9 |

Om **9-10** te halen is een plugin SDK refactor nodig (à la OpenClaw's 23 hooks), wat een **meerdere-sprint** project is.

## Hoe geüpdated

Deze score moet worden heroverwogen wanneer:
- Een bottleneck uit `bottlenecks.md` wordt gefixed
- Nieuwe providers worden toegevoegd aan registry
- De daemon wordt geconsolideerd met de web app
- Runtime model discovery wordt uitgebreid naar directe providers
- Ollama/self-hosted support wordt toegevoegd

De "6/10" is een **snapshot** van 9 april 2026.

## Cross-references

- Detailed bottlenecks met file:line: `bottlenecks.md`
- Hardcoded references sweep: `hardcoded-sweep.md`
- Structurele issues: `breuklijnen.md`
- Target state: `../11-vision/target-architecture.md`
- OpenClaw vergelijking: `../10-references/openclaw.md`
- Open-WebUI vergelijking: `../10-references/openwebui.md`
