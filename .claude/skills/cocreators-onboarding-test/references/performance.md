# Performance Benchmarks & Optimalisatie

## Gemeten Tijden (Driftawave, 38 pagina's, april 2026)

| Fase | Duur | Bottleneck |
|---|---|---|
| Account + Provider + URL | ~30s | Handmatige input |
| CEO keuze + Team reveal | ~25s | Auto-advance animatie (1.9s per specialist) |
| Website scrape | ~25s | Playwright: 3 concurrent pages, 15s timeout per pagina |
| Specialist analyse (8 stappen) | Variabel | Afhankelijk van hoeveel velden ingevuld |
| Validatie dashboard | ~5s | Instant render |
| Team selectie | ~5s | Instant render |
| Workspace generatie | ~30s | SSE stream naar /api/onboarding/generate |
| Wiki document synthese | **~13 min** | 8 LLM calls × ~90s per document |
| **TOTAAL** | **~15-20 min** | Wiki synthese domineert |

## Wiki Synthese Detail

| Document | Woorden | Geschatte LLM tijd |
|---|---|---|
| Bedrijfsprofiel (Alex) | ~1000 | ~90s |
| Brand Identity (Lisa) | ~1100 | ~90s |
| Doelgroep & Groei (Sanne) | ~1000 | ~90s |
| Klantinzicht (Sophie) | ~1100 | ~90s |
| Sales Playbook (Max) | ~1500 | ~120s |
| Product Analyse (Tom) | ~900 | ~80s |
| Operations Handboek (Mark) | ~1100 | ~90s |
| Groei Dashboard (Victor) | ~1000 | ~90s |
| **Totaal** | **~8800** | **~13 min** |

Documenten worden in batches van 1 gegenereerd (sequentieel, niet parallel) om rate limits te vermijden.

## Optimalisatie Tips

### 1. Wiki Synthese Sneller Maken
- **Parallel batches vergroten**: Van 1 naar 2-3 tegelijk (risico: rate limiting)
- **Kleiner model**: `claude-haiku-4-5` voor minder complexe secties (operations, product)
- **Streaming output**: Toon tekst terwijl het gegenereerd wordt i.p.v. wachten tot het klaar is
- **Async background**: Gebruiker kan al verder terwijl documenten nog worden geschreven

### 2. Scrape Sneller Maken
- **Concurrency verhogen**: Van 3 naar 5 concurrent pages (risico: website blocking)
- **Timeout verlagen**: Van 15s naar 10s per pagina (risico: JS-heavy pages missen)
- **Sitemap-first**: Als sitemap beschikbaar, skip link discovery

### 3. Specialist Flow Versnellen
- **AI pre-fill**: Specialist velden automatisch invullen via LLM op basis van scrape data
- **Bulk accept**: "Alles accepteren" button per specialist
- **Skip all**: "Sla alle specialists over" voor snelle setup

### 4. UX Verbeteringen
- **Geschatte doorlooptijd tonen**: "Dit duurt ongeveer 15-20 minuten" bij start
- **Timer tonen**: Elapsed time zichtbaar tijdens wiki synthese
- **Achtergrond notificatie**: Browser notification als wiki klaar is
- **Progressive enhancement**: Workspace bruikbaar voordat wiki klaar is

## Rate Limiting Overwegingen

- Anthropic API: ~60 requests/min voor Sonnet, minder voor Opus
- 8 sequentiële calls met 4000 output tokens elk = ~32K output tokens totaal
- Bij rate limit 429: automatische retry met exponential backoff
- seed-documents route heeft `maxDuration = 300` (5 minuten) ingesteld

## DB Performance

- CompanyIntelligence: enkele row per user, JSON velden tot ~50KB per sectie
- KnowledgeFile: 16 rows voor wiki + analyse documenten, content tot ~10KB per file
- Geen indexes nodig voor onboarding — queries zijn altijd op userId (unique)

## Bekende Issues

1. **scrapeData in localStorage**: Bij grote websites (100+ pagina's) kan localStorage vol raken (5MB limit). Overweeg scrapeData NIET in localStorage te bewaren en alleen in de backend.
2. **SSE timeout**: Next.js dev mode kan SSE streams na 60s droppen. `maxDuration = 300` is gezet maar werkt alleen in production mode.
3. **HMR na code changes**: Hot Module Replacement reset soms de setup store state. Hard refresh nodig na code wijzigingen.
