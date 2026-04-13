# Onboarding Flow Architectuur

## Route
`/setup` — één route, full-page, geen modals.

## 5 Phases, 11+ Steps

```
PHASE 1 — SETUP (geen character, clean forms)
├── Stap 1: Account aanmaken (POST /api/auth/setup)
├── Stap 2: AI Provider koppelen (OAuth / API key routes)
└── Stap 3: Website URL invoeren

PHASE 2 — KENNISMAKING (cinematic, eigen TopHud)
├── Stap 4: Kies je Co-CEO — Alex of Linn (POST /api/admin/branding)
└── Stap 5: Co-CEO stelt het team voor (auto-advance typewriter)

PHASE 3 — BEDRIJF ONTDEKKEN (specialist per specialist)
├── Stap 6:  Co-CEO scrapt de website (polling: POST /api/admin/crawl → GET poll)
├── Stap 7a: Alex/Linn — bedrijfsprofiel, kernbusiness
├── Stap 7b: Lisa — branding, tone of voice, messaging
├── Stap 7c: Sanne — doelgroep/ICP, funnel, groeimotor
├── Stap 7d: Sophie — FAQ, bezwaren, klanttypes
├── Stap 7e: Max — pipeline, pricing, offerteflow
├── Stap 7f: Tom — aanbod, productstructuur, complexiteit
├── Stap 7g: Mark — operations, workflows, delivery
└── Stap 7h: Victor — groei, bottlenecks, KPI's

PHASE 4 — VALIDATIE
└── Stap 8: "Je bedrijf: X% compleet" dashboard (8 cards)

PHASE 5 — WORKSPACE GENERATIE
├── Stap 9:  AI team samenstellen (agent selectie)
├── Stap 10: Workspace genereren (SSE) + Wiki document synthese (SSE)
└── Stap 11: Eerste actie (4 CTA cards)
```

## Component Tree

```
app/src/app/setup/
├── page.tsx                    → 5-phase state machine router
├── SetupProgress.tsx           → Top phase bar (5 dots)
├── phase1/
│   ├── StepAccount.tsx         → Account form (sf-card)
│   ├── StepProvider.tsx        → Provider grid (OAuth + API key)
│   └── StepUrl.tsx             → URL input + "Start handmatig"
├── phase2/
│   └── StepOnboard.tsx         → Wraps ChoosePhase + RevealPhase
├── phase3/
│   ├── StepScrape.tsx          → Polling crawl API + activity log
│   └── SpecialistStep.tsx      → Generic per-specialist (key={charId})
├── phase4/
│   └── ValidationDashboard.tsx → 8 cards + completeness rings
├── phase5/
│   ├── StepTeamSelect.tsx      → Agent toggle grid
│   ├── StepGenerate.tsx        → Workspace SSE + Wiki SSE progress
│   └── StepFirstAction.tsx     → 4 CTA cards (window.location.href)
└── components/
    ├── FieldCard.tsx           → Accept/edit per veld
    ├── FieldChips.tsx          → Multi-value chip editor (in FieldCard)
    └── CompletionRing.tsx      → SVG circular progress
```

## Decomposed /onboard Components

```
app/src/components/onboard/
├── BackgroundField.tsx   → Gradient mesh + grid + scanlines
├── TopHud.tsx            → Phase indicators (configurable steps)
├── ChoosePhase.tsx       → Alex vs Linn cards
├── FounderCard.tsx       → Video + stats + signature moves
├── RevealPhase.tsx       → Auto-advance team reveal
├── PartnerCard.tsx       → Co-CEO sidebar with typewriter
├── SpecialistCard.tsx    → Grid card (+ status prop for Phase 3)
└── SpotlightModal.tsx    → Specialist detail modal
```

## API Routes

| Route | Method | Doel |
|---|---|---|
| `/api/auth/setup` | POST | Account aanmaken |
| `/api/auth/provider/{id}/oauth-start` | POST | OAuth flow |
| `/api/auth/provider/apikey` | POST | API key opslaan |
| `/api/admin/branding` | POST | Co-CEO keuze opslaan |
| `/api/admin/crawl` | POST | Start crawl (retourneert crawlId) |
| `/api/admin/crawl?id=X&after=N` | GET | Poll crawl events |
| `/api/onboarding/intelligence` | GET/POST | CompanyIntelligence CRUD |
| `/api/onboarding/intelligence/[section]` | PATCH | Update één sectie |
| `/api/onboarding/generate` | POST | Workspace generatie (SSE) |
| `/api/onboarding/seed-documents` | POST | Wiki document synthese (SSE) |
| `/api/onboarding/complete` | POST | Mark onboarding done |

## Specialist → Sectie Mapping

| Specialist | Character | Sectie | CI Veld | Template |
|---|---|---|---|---|
| 1 | Alex/Linn | Bedrijfsprofiel | `identity` | `bedrijfsprofiel.md` |
| 2 | Lisa | Branding & Tone | `brand` | `brand-identity.md` |
| 3 | Sanne | Doelgroep & Groei | `customers` | `doelgroep-groei.md` |
| 4 | Sophie | Klanten & CS | `customerSuccess` | `klantinzicht.md` |
| 5 | Max | Sales & Pipeline | `sales` | `sales-playbook.md` |
| 6 | Tom | Aanbod & Product | `product` | `product-analyse.md` |
| 7 | Mark | Operations | `operations` | `operations-handboek.md` |
| 8 | Victor | Groei & KPI's | `growth` | `groei-dashboard.md` |

## Crawl API Event Types

```typescript
type CrawlEvent =
  | { type: 'phase'; phase: 'discovery'; progress: number; totalUrls?: number }
  | { type: 'page-start'; url: string; index: number; total: number }
  | { type: 'page-done'; url: string; title: string; category: string; index: number; total: number }
  | { type: 'page-error'; url: string; error: string; index: number; total: number }
  | { type: 'phase'; phase: 'analysis'; progress: number }
  | { type: 'phase'; phase: 'structuring'; progress: number }
  | { type: 'complete'; pages: CrawledPage[]; branding: BrandingData }
  | { type: 'error'; message: string };
```

## Seed Documents SSE Events

```typescript
| Event | Velden |
|---|---|
| start | total, mode ('llm'/'template') |
| generating | sectionKey, title, specialist, index, total |
| done | sectionKey, title, specialist, wordCount, index, total |
| error | sectionKey, message |
| complete | totalDocs, totalWords, mode |
```
