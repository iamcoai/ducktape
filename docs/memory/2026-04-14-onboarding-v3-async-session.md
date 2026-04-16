# 2026-04-14 — Onboarding V3 + Async Flow + Stop-fix + Multi-site tests

## Context

Sessie van 4+ uur met Chris. Startpunt: V2 onboarding met 6 launch blockers na hands-off test op cocreators.com (131/148 PASS met concerns). Eindpunt: V3 met async background synthesis, 3 tests volledig geslaagd, 1 self-check test geverifieerd, 1 mystery fail (cocreators async run met maar 1/8 docs).

Volledig sessie-log: `docs/crawl-research/_SESSION-LOG-2026-04-14.md` — lees EERST dat bestand voor volledige context voordat je hier verder werkt.

## Repo overzicht

Geen nieuwe modules. Alle wijzigingen in bestaande onboarding pipeline:

- `app/prisma/schema.prisma` — `User.skippedOnboardingSteps String?` toegevoegd (regel 72)
- `app/src/lib/scrape/asset-discovery.ts` — V2.1 enrichment scripts (socialLinks, contactInfo, contentBlocks)
- `app/src/lib/crawl/crawler.ts` — homepage + per-page enrichment wiring + asset download
- `app/src/lib/crawl/types.ts` — BrandingData uitgebreid met socialLinks + contactInfo
- `app/src/lib/crawl/content-extractor.ts` — extractBranding returnt volledige BrandingData
- `app/src/lib/scrape/enhanced-scraper.ts` — `downloadDiscoveredAssets` + `persistDownloadedAssets` helpers
- `app/src/lib/onboarding/source-document-mapper.ts` — MapOptions met branding + contentBlocks enrichment (renderContactSection, renderFaqBlocks, renderTestimonialBlocks, renderPricingBlocks, renderCompanyMeta)
- `app/src/lib/onboarding/specialist-source-map.ts` — VICTOR_TIMEOUT_MS=240s, PER_SPECIALIST_TIMEOUT_MS=120s
- `app/src/lib/onboarding/specialist-templates-v2.ts` — alle 8 V3 templates (XML + framework-naming)
- `app/src/lib/soul/turn-executor.ts` — `activeAbortControllers` registry + abortSignal op beide streamText calls
- `app/src/lib/stores/chat-socket.ts` — `stoppedAt` state + STOP_GUARD_MS filter + onmiddellijke UI reset in stopChat
- `app/src/app/api/onboarding/seed-sources/route.ts` — syncBrandConfig + scrapeAssets consumptie + persistDownloadedAssets
- `app/src/app/api/onboarding/seed-documents/route.ts` — hasEnoughSourceData self-check + countMeaningfulWords + timeouts + handover-template fallback
- `app/src/app/api/onboarding/seed-documents/background/route.ts` — NIEUW, fire-and-forget
- `app/src/app/api/onboarding/seed-documents/status/route.ts` — uitgebreid met running/allComplete/specialists array
- `app/src/app/api/onboarding/skip-step/route.ts` — NIEUW
- `app/src/app/setup/SkipStepButton.tsx` — NIEUW, herbruikbaar
- `app/src/app/setup/page.tsx` — SkipStepButton integratie in WithProgress
- `app/src/app/setup/phase3/StepScrape.tsx` — SSE complete forward branding+blocks+assets
- `app/src/app/setup/phase5/StepGenerate.tsx` — legacy SSE code verwijderd, async background trigger + direct setPhase('done')
- `app/src/app/setup/phase5/StepFirstAction.tsx` — WikiSynthesisCard geïntegreerd
- `app/src/components/onboarding/WikiSynthesisCard.tsx` — NIEUW, polling widget
- `app/src/components/dashboard/dashboard-content.tsx` — WikiSynthesisCard bovenaan
- `.claude/skills/cocreators-onboarding-test/SKILL.md` — V2.1 checks + server log audit + 167-punt scorecard

## Belangrijkste subsystemen

1. **V2.1 enrichment** — verified werkt (social/emails/phones/adres/KvK/BTW aggregate in log)
2. **V3 templates** — verified produceren 1087-2057w per specialist
3. **Data self-check** — verified werkt exact zoals ontworpen op claudeskills.nl one-pager (4 skipped, 4 generated)
4. **Async background synthesis** — verified werkt voor co-creatie.ai + keyholders.agency. Status onbekend voor laatste cocreators run (zie bevindingen)
5. **Stop-knop fix** — verified <50ms abort (Chris bevestigd)

## Belangrijkste bevindingen

1. **Sonnet 4.6 + V3 templates produceert consistent 1087-2057w per specialist**. Lisa-regressie (622w chronisch in V2) is definitief opgelost — nu 1137-1346w per test.
2. **Victor's 90s timeout was de bottleneck bij v1 cocreators test (19m51s, over cap)**. Fix naar 240s brengt alle tests onder 9min.
3. **One-pager test (claudeskills.nl) laat self-check werken**: 4 specialists zichzelf correct geskipt, 4 specialists wel geschreven. Chris's vereiste "AI medewerker kijkt of er bruikbare data is, zoniet, geen document, NEXT" is werkend bewezen.
4. **Async background flow haalt wachttijd terug van 6-7min naar 30s** — user gaat direct door naar first-action, wiki groeit zichtbaar op dashboard widget.
5. **Custom server `npx tsx server.ts` vs `npm run dev`**: Socket.IO chat (Co-CEO overlay, team chat) vereist tsx server. Voor pure onboarding is npm run dev voldoende. Chris wilde chat testen na onboarding, dus tsx server is default tijdens deze sessie.

## Samenwerkingsafspraken / werkstijl (deze sessie gebleken)

- **Transparantie vooraf bij HMR-pushes**: als Bob UI-code aanpast terwijl Chris in browser zit, Chris ziet het direct. Bob moet expliciet zeggen "ik pas X aan, je ziet het zo updaten". Gebeurde vandaag fout 1× — UI toonde "Je kennisbank is gedeeltelijk klaar" vanuit HMR push, Chris dacht het was echte progress.
- **Onderscheid echte bugfix vs ad-hoc DB patch**: DB state fixen voor één test case is GEEN production fix. Altijd benoemen welke is welke.
- **Commit per milestone**: grote refactors zonder git commit tussendoor verliezen context bij dev-server restart. Niet genoeg gedaan vandaag.
- **Hard restart = lost running state**: `pkill tsx server.ts` tijdens een lopende background synthesis kapt die. Voorzichtig met restarts tijdens actieve user flows.
- **Chris tolereert geen zwijgend pleisters plakken**. Als ik iets fix moet ik melden wat + waarom voordat ik het doe.

## Wat is af

- V2.1 enrichment wired end-to-end (crawler → seed-sources → BrandConfig)
- V3 templates voor alle 8 specialists met expert frameworks
- Sonnet 4.6 + timeouts goed afgesteld
- Data self-check + skip flow
- Structured handover (vervangt template-dump fallback)
- Background wiki synthesis + polling widget
- Stop-knop fix (OpenWebUI pattern)
- Activity log UI in StepGenerate
- Skip-step tracking (User.skippedOnboardingSteps)
- Test skill uitgebreid met server log audit + V2.1/V3 checks + 167-punts scorecard

## Wat staat open

1. **Test #5 cocreators async root cause** — onbekend waarom maar 1/8 wiki doc. Server log heeft geen POST calls naar background endpoint. Eerste prioriteit volgende sessie.
2. **Manuele test mode** — Chris klikt, Bob tracked via server log alles (tokens, timing, errors, clicks, streaming). Vereist logging-uitbreiding in turn-executor (token usage per call, streaming chunk count, elapsed time per specialist) + nieuwe skill-sectie "Manual tracking".
3. **Category overwrite op wiki docs** (cosmetic bug — path-first in categorizeDocument gereverteerd want Chris wilde root cause, niet pleister).
4. **GPT deep-research prompt fire** — Chris heeft hem nog niet aan ChatGPT gegeven. Templates v4 vocabulary uplift wacht op die output.
5. **Resterende bugs**: branch="overig" voor niche, stall-banner threshold, "Workspace klaar!" title bij 7/8, businessProfile leeg JSON, assets download UI "0" vs werkelijke favicon.
6. **SEO Machine** als productcategorie — blueprint klaar (`docs/superpowers/specs/2026-04-14-seo-machine-reverse-engineering.md`). 5-8 dagen sprint om v1 te shippen voor Driftawave/Gina.
7. **Machines-laag architectuur** — SEO/Sales/Ops/Growth Machines als producten bovenop onboarding. Template-laag bestaat volledig niet.

## Volgende stap volgens Bob

Volgende sessie start met:

1. **Chris doet manuele onboarding** op een site naar keuze
2. Bob tracked in `/tmp/cocreators-logs/server.log` + evt nieuwe logging in turn-executor
3. **Focus op Test #5 root cause** — waarom werd de background call niet gedaan? Is het StepGenerate fetch error? UI navigation? Middleware?
4. Na root cause fix: nieuwe hands-off test → should be reliable 8/8 in <10 min
5. Dan pas GPT deep-research prompt fire + v4 templates

NIET doen totdat bovenstaande stabiel is:
- Nieuwe features toevoegen
- Machines-laag bouwen
- Template vocabulary uplift
- Co-CEO Overlay "retry skipped steps"

## Relevante bestanden

Specs:
- `docs/superpowers/specs/2026-04-14-scraper-decision-memo.md`
- `docs/superpowers/specs/2026-04-14-seo-machine-reverse-engineering.md`
- `docs/superpowers/specs/2026-04-14-gpt-deep-research-prompt.md`

Research library:
- `docs/crawl-research/README.md` (master index)
- `docs/crawl-research/_SESSION-LOG-2026-04-14.md` (volledige sessie-verhaal)
- `docs/crawl-research/10-template-rewrite-v3-requirements/synthesis-and-checklist.md`
- `docs/crawl-research/02-model-selection/sonnet-4-6-vs-opus-4-6.md`
- `docs/crawl-research/05-specialist-behavior-findings/what-we-observe-in-runs.md`

Tests:
- `docs/tests/2026-04-14-cocreators-v3/scorecard.md` (V2.1 test met Victor timeout blocker)
- `docs/tests/README.md` (overzicht all runs)

Skill:
- `.claude/skills/cocreators-onboarding-test/SKILL.md` (V2.1 checks + Stap 10b server log audit + 167-punt scorecard)
