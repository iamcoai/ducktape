# Onboarding

Het onboarding pad dat een user doorloopt na `cocreatie /installeer`. Gebeurt volledig in de browser op `/setup`, niet in de terminal.

## Twee lagen van onboarding

COCREATORS heeft **twee** aparte onboarding flows die elkaar opvolgen:

### Laag 1: `/setup` page — infrastructuur + provider

`app/src/app/setup/page.tsx` (745 regels)

5 stappen:
1. **account** — eerste admin user aanmaken
2. **provider** — AI provider kiezen en koppelen (OAuth of API key)
3. **team** — team/OpenRouter configuratie (optioneel)
4. **scrape** — website scrape starten (optioneel)
5. **complete** — klaar melding

Dit is de **eerste run** onboarding. Brengt een lege COCREATORS install naar een werkbare staat met een verbonden provider.

### Laag 2: Smart Onboarding Wizard — business profile + workspace

`app/src/components/onboarding/*.tsx` (11 componenten)

Drijft een verdere flow die start **na** `/setup` scrape stap:

1. **StepUrlInput** — user geeft website URL
2. **StepCrawlProgress** — Playwright deep crawl toont SSE events
3. **StepAnalysis** — AI analyseert bedrijfsinfo
4. **StepBusinessProfile** — toont extracted profile, user bewerkt
5. **StepBrandReview** — brand colors, tone of voice review
6. **StepKnowledgeReview** — 8 universal + 3-5 branche docs preview
7. **StepConfirmCreate** — bevestiging voor workspace creation
8. **StepGenerating** — AI creëert agents, docs, projects
9. **StepFirstAction** — suggested eerste actie
10. **StepManualInput** — fallback voor users zonder website (PO suggestion)

Dit is **smart onboarding** — AI-gestuurde workspace creation met 25 branche templates en een product owner agent die MKB perspectief bewaakt.

## Documenten in deze sectie

| Document | Inhoud |
|---|---|
| `setup-page.md` | De 5-stappen flow in `/setup/page.tsx` |
| `provider-selection.md` | Provider picker UI + OAuth vs API key flow |
| `smart-onboarding.md` | De 11 wizard step componenten |

## Overzichtsdiagram

```
┌───────────────────────────────────────────────────────────┐
│                 cocreatie /installeer                     │
│                 installer.sh [1-7]                         │
└─────────────────────────┬─────────────────────────────────┘
                          │
                          │ [8] open browser
                          ▼
┌───────────────────────────────────────────────────────────┐
│   Browser: http://localhost:3000/setup                    │
│                                                             │
│   setup/page.tsx — 5 stappen state machine                │
│                                                             │
│   ┌────────────┐  ┌──────────┐  ┌────────┐  ┌────────┐  ┌──────────┐ │
│   │ account    │─►│ provider │─►│ team   │─►│ scrape │─►│ complete │ │
│   └────────────┘  └──────────┘  └────────┘  └────────┘  └──────────┘ │
│        │               │            │           │             │      │
│        │               │            │           │             │      │
│        ▼               ▼            ▼           ▼             ▼      │
│   POST              OAuth flow    Optional    Trigger      Redirect │
│   /api/auth/         of API key   OpenRouter  Playwright   to /     │
│   setup              flow         team key    crawl                 │
│                                                                      │
│                                                │                     │
│                                                │ scrape results      │
│                                                ▼                     │
│   ┌─────────────────────────────────────────────────────────┐       │
│   │ Smart Onboarding Wizard (OnboardingWizard.tsx)           │       │
│   │                                                          │       │
│   │ StepUrlInput → StepCrawlProgress → StepAnalysis →       │       │
│   │ StepBusinessProfile → StepBrandReview → StepKnowledge   │       │
│   │ Review → StepConfirmCreate → StepGenerating →           │       │
│   │ StepFirstAction                                          │       │
│   └─────────────────────────────────────────────────────────┘       │
│                                                                      │
└──────────────────────────────────────────────────────────────────┘
```

## Het resultaat na onboarding

Een compleet opgezette COCREATORS workspace met:

1. **Admin user** aangemaakt en ingelogd
2. **1-3 verbonden providers** (OAuth of API keys)
3. **OpenRouter key** (optioneel, voor team)
4. **Bedrijf geanalyseerd** — naam, branche, tone of voice, kernwaarden
5. **Workspace gegenereerd**:
   - 8 universele knowledge docs (tutorials, onboarding, platform uitleg)
   - 3-5 branche-specifieke docs (uit branch-templates.ts)
   - AI-gegenereerde bedrijfs-specifieke docs (missions, values, etc.)
   - 4 universele agents (CEO, Marketing, Sales, Operations)
   - 2-3 branche-specifieke agents (uit een pool van ~30)
6. **Eerste suggested actie** — wat nu te doen

## Key files

| Path | Doel |
|---|---|
| `app/src/app/setup/page.tsx` (745 regels) | Het 5-stappen setup wrapper |
| `app/src/components/onboarding/OnboardingWizard.tsx` (121 regels) | De wizard wrapper met step management |
| `app/src/components/onboarding/StepAnalysis.tsx` | Business profile extractor |
| `app/src/components/onboarding/StepBusinessProfile.tsx` | Business profile review + edit |
| `app/src/components/onboarding/StepBrandReview.tsx` | Brand colors + tone review |
| `app/src/components/onboarding/StepConfirmCreate.tsx` | Bevestiging voor workspace generation |
| `app/src/components/onboarding/StepCrawlProgress.tsx` | SSE event streaming display |
| `app/src/components/onboarding/StepFirstAction.tsx` | Post-onboarding CTA |
| `app/src/components/onboarding/StepGenerating.tsx` | Workspace generation progress |
| `app/src/components/onboarding/StepKnowledgeReview.tsx` | Knowledge docs preview |
| `app/src/components/onboarding/StepManualInput.tsx` | Fallback voor geen-website scenarios |
| `app/src/components/onboarding/StepUrlInput.tsx` | Website URL invoer |
| `app/src/components/onboarding/WizardNavigation.tsx` | Next/back knoppen |
| `app/src/components/onboarding/WizardProgress.tsx` | Progress indicator |
| `app/src/lib/branch-templates.ts` | 25 branche templates |
| `app/src/app/api/onboarding/analyze/route.ts` | Business profile extraction API |
| `app/src/app/api/onboarding/generate/route.ts` | Workspace generation API |

## Cross-references

- Infrastructuur setup (installer) gebeurt daarvoor: `../05-cocreatie-cli/installer.md`
- Provider layer die onboarding gebruikt: `../01-provider-layer/`
- Admin UI die workspace beheer doet na onboarding: `../07-admin-ui/`
- De vision van "terminal nooit meer nodig": `../11-vision/`
