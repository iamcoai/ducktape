# COCREATORS AI Stack — Documentatie

Dit is de complete documentatie van COCREATORS's AI stack: provider routing, model management, credential handling, chat paden, de `cocreatie-cli` daemon en installer, onboarding, en het admin UI. Alles wat te maken heeft met "hoe komt een user prompt bij een AI model" en "hoe wordt die keuze beheerd".

**Bedoeld voor**: Bob (CTO agent), Chris (founder), en elke toekomstige engineer die de AI laag moet begrijpen of wijzigen.

**Datum**: 9 april 2026 — snapshot van de huidige staat
**Scope**: alleen de AI stack. Knowledge Base / Projects / CRM / etc. zijn elders gedocumenteerd in `docs/`.

## Hoe te lezen

Deze docs zijn opgebouwd in lagen. Lees ze bij voorkeur in deze volgorde:

1. **`00-overview/`** — begin hier. Master organogram, glossary, 1‑pagina status.
2. **`01-provider-layer/`** — de kern: hoe modellen gerouteerd worden naar providers.
3. **`02-credentials/`** — hoe API keys / OAuth tokens worden opgeslagen, geroteerd en gerefresht.
4. **`03-models/`** — model catalog, runtime discovery, pricing, defaults, guardrails.
5. **`04-chat-paths/`** — de twee aparte chat pipelines (web vs admin daemon).
6. **`05-cocreatie-cli/`** — de CLI, installer en Admin Chat daemon.
7. **`06-onboarding/`** — /setup flow en smart onboarding wizard.
8. **`07-admin-ui/`** — de 1891‑regels admin AI provider tab.
9. **`08-organograms/`** — alle visuele diagrammen bij elkaar (sequence flows, credential resolution, etc.).
10. **`09-audit/`** — de AI agnostic audit bevindingen (6/10 verdict + top 7 bottlenecks).
11. **`10-references/`** — externe referenties: Open-WebUI, OpenClaw, pi-framework analyses.
12. **`11-vision/`** — de doelstaat die Chris heeft geformuleerd en de gap naar die staat.

Files in elke subfolder zijn zelfstandig leesbaar en cross‑referencen naar elkaar.

## Conventies

- **File:line references** — elke claim over code is geankerd aan `file_path:line_number`. Als je een claim verifieert, kijk eerst naar de exacte lijn.
- **Nederlands** — hoofdtekst in B1 Nederlands. Code identifiers, file paths, en direct geciteerde code blijven Engels.
- **Feitelijk** — geen lovende taal, geen wishful thinking. Als iets niet werkt of onaf is staat dat er expliciet.
- **Gedateerd** — waar getallen relevant zijn (regels code, provider counts, modellen) staat er een datum bij zodat je weet wanneer het gecheckt is.

## Folder index

| Folder | Inhoud | Aantal files |
|---|---|---|
| `00-overview/` | Master organogram, glossary, status summary | 3 |
| `01-provider-layer/` | registry, routing, auth-profiles, streaming, pi-ai-adapter | 6 |
| `02-credentials/` | ProviderConnection schema, encryption, cooldowns, OAuth | 4 |
| `03-models/` | ModelConfig, discovery, pricing, defaults, guardrails | 5 |
| `04-chat-paths/` | Web AI chat vs Admin daemon chat + divergentie | 4 |
| `05-cocreatie-cli/` | Binaries, installer, server.js, claude-engine, commands, tools | 8 |
| `06-onboarding/` | /setup page + smart onboarding wizard + branch templates | 4 |
| `07-admin-ui/` | ai-provider-tab 7 secties | 8 |
| `08-organograms/` | Alle ASCII diagrammen | 6 |
| `09-audit/` | AI agnostic score + bottlenecks + hardcoded sweep | 5 |
| `10-references/` | Open-WebUI + OpenClaw + pi-framework | 4 |
| `11-vision/` | Target state + gap analysis | 3 |

## Wanneer updaten

Dit document moet worden bijgewerkt wanneer een van deze dingen verandert:

- **Provider layer code** — iets in `app/src/lib/providers/*` wordt gewijzigd
- **ProviderConnection schema** — Prisma migration die dit model raakt
- **Provider registry** — nieuwe provider toegevoegd, of modellen toegevoegd/verwijderd
- **Chat paths** — `/api/chat/[id]/stream` of `cocreatie-cli/server.js` wijziging
- **cocreatie-cli** — nieuwe command, gewijzigde installer, nieuw entry binary
- **Admin UI** — `ai-provider-tab.tsx` wijziging
- **Onboarding** — `/setup/page.tsx` of `components/onboarding/*` wijziging
- **Audit bevindingen** — bottleneck opgelost of nieuwe ontdekt

De "Wanneer updaten" regel sluit aan op CLAUDE.md's onderhoudsplicht: Bob updatet dit document proactief na elke belangrijke wijziging aan de AI stack.

## Bronnen voor dit document

Alle inhoud komt uit directe lezing van de COCREATORS codebase (9 april 2026):
- `app/src/lib/providers/` — alle files
- `app/src/lib/provider-routing.ts`
- `app/prisma/schema.prisma`
- `cocreatie-cli/` — alle files behalve `node_modules/` en `claude-engine.js` (binary bundle)
- `app/src/app/api/admin/openrouter/models/route.ts`
- `app/src/app/admin/ai-provider-tab.tsx`
- `app/src/app/setup/page.tsx`
- `app/src/components/chat/model-selector.tsx`
- `app/src/components/chat/cocreatie-chat.tsx`
- `ecosystem.config.js`

En vergelijkingen met externe projecten:
- Open-WebUI bron (`/tmp/open-webui-research/backend/open_webui/*` — shallow clone)
- OpenClaw docs (`/opt/homebrew/lib/node_modules/openclaw/docs/*`)
- pi-agent-core metadata (`npm view @mariozechner/pi-agent-core`)
