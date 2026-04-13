# SOLARIF Onboarding — Test Tracking

## Hoe te testen

Zeg `test onboarding` of `/solarif-onboarding-test` in Claude Code. De skill bevat het volledige protocol (217 punten), quick start commando's, bekende gotchas, en error herkenning patronen.

## Test Geschiedenis

| Datum | Bedrijf | Score | Woorden | Wiki Tijd | Verdict | Folder |
|---|---|---|---|---|---|---|
| 2026-04-13 | Driftawave | ~145/171* | 8.849 | ~13 min (seq) | PASS WITH CONCERNS | [2026-04-13-driftawave/](2026-04-13-driftawave/) |

*Score op oude scorecard (171 punten). Nieuwe scorecard heeft 217 punten.

## Focuspunten Volgende Test

### P0 — Kritiek
1. **Idempotent seeding verifiëren** — Re-run na page reload moet docs skippen (server log: `⏭ skipped`)
2. **Parallel batches timing** — Moet ~7 min zijn i.p.v. ~13 min (batches van 2)
3. **BrandConfig sync** — Na generatie moeten ALLE velden gevuld zijn (anders verliezen characters context)

### P1 — Hoog
4. **Error recovery** — Browser sluiten mid-flow → hervat bij juiste stap
5. **Server logging** — Verifieer `[onboarding]` prefix op alle routes
6. **Geschatte doorlooptijd** — Nog niet geïmplementeerd, gebruiker weet niet hoelang het duurt

### P2 — Medium
7. **Handmatig pad** — Test zonder website URL (skip scrape, directe vragen)
8. **Tweede website** — Test met een ander type bedrijf (bijv. SaaS, e-commerce)
9. **Document kwaliteit deep dive** — Lees elk document volledig, check citaten

## Baseline Metrics (Driftawave)

| Metric | Waarde | Doel |
|---|---|---|
| Scrape pagina's | 38 | n/a |
| Scrape tijd | ~30s | <45s |
| Wiki documenten | 8/8 | 8/8 |
| Woord count totaal | 8.849 | ≥7000 |
| Minimum per doc | 872 | ≥800 |
| Maximum per doc | 1.307 | n/a |
| Wiki synthese tijd | ~13 min (seq) | <10 min (parallel) |
| Totale test tijd | ~21 min | <15 min |
| LLM mode | llm-synthesized | altijd LLM als provider beschikbaar |
