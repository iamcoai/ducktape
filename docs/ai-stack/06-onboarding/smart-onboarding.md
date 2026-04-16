# Smart Onboarding Wizard

De **tweede** onboarding laag: na provider setup wordt een AI-driven workspace generation flow gestart. Gebaseerd op `app/src/components/onboarding/` — 11 step componenten + wizard + navigation + progress.

## Doel

Van een **lege COCREATORS install** naar een **volledig opgezette bedrijfs-workspace** in 10 minuten, met:
- Business profile uit website scrape
- Branche detection + 3-5 branche-specifieke knowledge docs
- 4 universele agents + 2-3 branche-specifieke agents
- 8 universele knowledge docs (platform uitleg, MKB tutorials)
- Brand colors + tone of voice
- Eerste suggested actie

**Doelgroep**: MKB ondernemer die COCREATORS net heeft geïnstalleerd en overweldigd is door een lege interface. Smart onboarding geeft een "klaar voor gebruik" ervaring.

## De 11 componenten

Alle in `app/src/components/onboarding/`:

| Component | Doel |
|---|---|
| `OnboardingWizard.tsx` | Wrapper met step state management, 121 regels |
| `WizardProgress.tsx` | Progress indicator (dots/bar boven de wizard) |
| `WizardNavigation.tsx` | Next/back knoppen onderaan |
| `StepUrlInput.tsx` | User voert website URL in |
| `StepCrawlProgress.tsx` | SSE events van Playwright crawl tonen |
| `StepAnalysis.tsx` | AI analyse van gescrapete content |
| `StepBusinessProfile.tsx` | Business profile review + edit |
| `StepBrandReview.tsx` | Brand colors + tone of voice review |
| `StepKnowledgeReview.tsx` | Preview van 8 + 3-5 + dynamic knowledge docs |
| `StepConfirmCreate.tsx` | Bevestiging voor workspace generation |
| `StepGenerating.tsx` | Progress tijdens generation |
| `StepFirstAction.tsx` | Post-generation suggested eerste actie |
| `StepManualInput.tsx` | Fallback: user zonder website |

## De flow

```
┌──────────────────────────────────────────────────────────────┐
│  OnboardingWizard (wrapper, 121 regels)                       │
│                                                                │
│  Step state: 'url' | 'crawl' | 'analysis' | 'profile' |      │
│              'brand' | 'knowledge' | 'confirm' |              │
│              'generating' | 'first-action'                    │
│                                                                │
│  State wordt bewaard in Zustand store (onboarding-store.ts)   │
└────────────────────────┬─────────────────────────────────────┘
                         │
                         ▼
         ┌─────────────────────────────┐
         │  StepUrlInput                │
         │  Input: "https://example.nl" │
         │                              │
         │  OR: "Geen website" →        │
         │      StepManualInput         │
         └──────────────┬───────────────┘
                        │
                        ▼
         ┌─────────────────────────────┐
         │  StepCrawlProgress          │
         │                              │
         │  POST /api/admin/crawl       │
         │  SSE stream events:          │
         │   - phase: "connecting"      │
         │   - page-done: title+url     │
         │   - page-error: url+err      │
         │   - complete: pages[]        │
         │                              │
         │  Toont per pagina ✓/✗       │
         │  Playwright deep crawl       │
         │  ~5-15 min                   │
         └──────────────┬───────────────┘
                        │
                        ▼
         ┌─────────────────────────────┐
         │  StepAnalysis                │
         │                              │
         │  POST /api/onboarding/       │
         │       analyze                │
         │  Body: { pages: [...] }      │
         │                              │
         │  AI extracts:                │
         │   - companyName              │
         │   - industry                 │
         │   - services                 │
         │   - targetAudience           │
         │   - toneOfVoice              │
         │   - coreValues               │
         └──────────────┬───────────────┘
                        │
                        ▼
         ┌─────────────────────────────┐
         │  StepBusinessProfile         │
         │                              │
         │  Form met alle extracted     │
         │  velden, user kan bewerken   │
         │  voordat verder              │
         └──────────────┬───────────────┘
                        │
                        ▼
         ┌─────────────────────────────┐
         │  StepBrandReview             │
         │                              │
         │  - Primary color picker      │
         │  - Secondary color picker    │
         │  - Tone of voice textarea    │
         │  - Logo upload (optioneel)   │
         └──────────────┬───────────────┘
                        │
                        ▼
         ┌─────────────────────────────┐
         │  StepKnowledgeReview         │
         │                              │
         │  Toont preview van docs:     │
         │   - 8 universele docs        │
         │   - 3-5 branche-specifiek    │
         │   - X AI-gegenereerd         │
         │                              │
         │  Plus: recommended agents    │
         │  lijst met checkboxes om     │
         │  te enablen/disablen         │
         └──────────────┬───────────────┘
                        │
                        ▼
         ┌─────────────────────────────┐
         │  StepConfirmCreate           │
         │                              │
         │  "Je gaat nu aanmaken:       │
         │   - X knowledge docs         │
         │   - Y agents                 │
         │   - Z projects               │
         │   - Brand config             │
         │                              │
         │   Weet je zeker?"            │
         └──────────────┬───────────────┘
                        │
                        ▼
         ┌─────────────────────────────┐
         │  StepGenerating              │
         │                              │
         │  POST /api/onboarding/       │
         │       generate               │
         │                              │
         │  Server-side actions:        │
         │   - Create BrandConfig rij   │
         │   - Create KnowledgeFile     │
         │     rijen (8+3+dynamic)      │
         │   - Create Agent rijen       │
         │     met juiste config        │
         │   - Create default Project   │
         │   - Kanban board + columns   │
         │                              │
         │  Progress updates via SSE    │
         └──────────────┬───────────────┘
                        │
                        ▼
         ┌─────────────────────────────┐
         │  StepFirstAction             │
         │                              │
         │  "Klaar! Hier is een         │
         │   suggested eerste actie:"   │
         │                              │
         │  - Verken de kennisbank      │
         │  - Start je eerste agent     │
         │  - Maak een project aan      │
         │                              │
         │  [ Naar dashboard → ]        │
         └─────────────────────────────┘
```

## Zustand store (`onboarding-store.ts`)

```typescript
// Pseudocode gebaseerd op patterns
interface OnboardingState {
  // Progress
  currentStep: Step
  
  // Step 1: URL
  websiteUrl: string
  
  // Step 2: Crawl results
  scrapedPages: Array<{ url: string; title: string; content: string; category: string }>
  
  // Step 3: Business profile
  businessProfile: {
    companyName: string
    industry: string
    services: string[]
    targetAudience: string
    toneOfVoice: string
    coreValues: string[]
  } | null
  
  // Step 4: Brand
  brandConfig: {
    primaryColor: string
    secondaryColor: string
    logo?: string
  } | null
  
  // Step 5: Knowledge preview
  knowledgeFiles: Array<{ name: string; content: string; category: string }>
  
  // Step 6: Agents
  recommendedAgents: Array<Agent>
  selectedAgents: Set<string>  // agent IDs user wil enablen
  
  // Actions
  setWebsiteUrl: (url: string) => void
  setBusinessProfile: (profile) => void
  setBrandConfig: (config) => void
  toggleAgent: (id) => void
  setCurrentStep: (step) => void
}
```

Bewaard in localStorage via Zustand persist. Zo kan user refreshen zonder progress te verliezen.

## De 25 branch templates

`app/src/lib/branch-templates.ts` bevat 25 branche templates. Elke template definieert:

```typescript
interface BranchTemplate {
  id: string                  // bv. "bouwbedrijf", "advocaten", "horeca"
  name: string                 // Display naam
  description: string
  keywords: string[]           // Voor detection
  knowledgeDocs: Array<{       // 3-5 per template
    name: string
    content: string
    category: string
  }>
  recommendedAgents: Array<{   // 2-3 per template
    name: string
    role: string
    systemPrompt: string
    model: string
  }>
}
```

**Detection** in `StepAnalysis`:
```typescript
// Server-side in /api/onboarding/analyze
const profile = await extractBusinessProfile(scrapedContent)  // LLM call
const branch = matchBranch(profile.industry, BRANCH_TEMPLATES)  // Keyword match

return {
  profile,
  branch,
  knowledgeDocs: [
    ...UNIVERSAL_DOCS,       // 8 docs
    ...branch.knowledgeDocs, // 3-5 docs
    ...generateCustomDocs(profile),  // LLM-generated
  ],
  recommendedAgents: [
    ...UNIVERSAL_AGENTS,     // 4 agents: CEO, Marketing, Sales, Ops
    ...branch.recommendedAgents,  // 2-3 agents
  ]
}
```

## `/api/onboarding/analyze` route

Input:
```typescript
{ websiteUrl, scrapedPages }
```

Process:
1. Concatenate scraped content (truncate naar 50KB)
2. LLM call met prompt: "Extract business profile uit deze website content..."
3. Returns business profile JSON
4. Match industry tegen branch templates
5. Generate custom docs (missions, values, unique selling points)
6. Return profile + branch + docs preview

Uses `getModelForUser(adminUserId, defaultModel)` voor de LLM call. Dus de eerste provider die de admin heeft verbonden wordt gebruikt voor analyse.

**Fallback** als geen provider: hardcoded template with generic placeholder values.

## `/api/onboarding/generate` route

Input:
```typescript
{
  businessProfile,
  brandConfig,
  selectedAgentIds,
  knowledgeDocs  // Final curated list
}
```

Process (sequentially):
1. Upsert `BrandConfig` rij met colors, tone, industry, businessProfile JSON
2. Create knowledge folder structure (`/Onboarding/`, `/Bedrijf/`, `/Branche/`)
3. INSERT alle `KnowledgeFile` rijen met content + metadata
4. Run `processDocument()` op elke file (extract abstract, keywords, category)
5. Create `Agent` rijen voor elke selected recommended agent
6. Create default `Project` met default kanban board
7. Return `{ success: true, counts: { files, agents, projects } }`

**Side effect**: de BrandConfig's `businessProfile` JSON field wordt gebruikt door `/agents` page om "aanbevolen bedrijfs-agents" te tonen.

## Key kennispunten

### Universele docs (hardcoded)

`UNIVERSAL_DOCS` = 8 tutorials over COCREATORS platform zelf. Uit `lib/branch-templates.ts`:

Ongeveer:
1. Welkom bij COCREATORS
2. Hoe werkt de AI chat
3. Kennisbank gebruiken
4. Projecten en kanban
5. Agents aanmaken en inzetten
6. CRM en contacten
7. Facturen en sales
8. Admin en instellingen

Plain text in Nederlands, B1 niveau. Worden bij elke onboarding identiek aangemaakt.

### Universele agents (hardcoded)

`UNIVERSAL_AGENTS`:
1. **CEO / Directie Assistent** — strategy, planning
2. **Marketing Assistent** — content, campaigns
3. **Verkoop Assistent** — CRM, leads, offertes
4. **Operations Assistent** — taken, projecten

Elk met een vaste `systemPrompt` template die gesubstitueerd wordt met company name, industry, tone of voice.

### Branche-specifieke agents

Per branche ~2-3 specialist agents. Bijvoorbeeld voor "Bouwbedrijf":
- **Projectleider Assistent**
- **Calculatie Assistent**
- **Veiligheid & VCA Assistent**

Deze worden getoond in de StepKnowledgeReview lijst zodat user kan kiezen welke te enablen.

### AI-gegenereerde documents

Naast de templates genereert `/api/onboarding/analyze` ook **dynamic docs** op basis van de business profile:
- `over-ons.md` — companyName, mission, vision
- `diensten.md` — lijst van extracted services
- `doelgroep.md` — extracted target audience
- `kernwaarden.md` — extracted core values

Deze zijn bedrijf-specifiek, niet template-based.

## StepManualInput — fallback zonder website

Voor users die **geen website hebben** of niet willen scrapen:

```typescript
<form>
  <Input name="companyName" placeholder="Bedrijfsnaam" />
  <Select name="industry">
    <option>Bouwbedrijf</option>
    <option>Advocaten</option>
    <option>Horeca</option>
    {/* 25 branches */}
  </Select>
  <Textarea name="services" placeholder="Wat doen jullie?" />
  <Textarea name="toneOfVoice" placeholder="Hoe klinken jullie?" />
  <Button>Verder →</Button>
</form>
```

Direct invullen, skip de scrape + analyze stappen. Goed voor:
- Bedrijven zonder (goede) website
- Test/demo installations
- Power users die snel willen

## "Product Owner" agent perspectief

Per CLAUDE.md sectie Sprint 3: er is een **Product Owner agent** gemaakt die de onboarding designs reviewt vanuit 3 MKB persona perspectieven. Uit die reviews zijn features toegevoegd:
- StepManualInput (voor bedrijven zonder website)
- StepFirstAction (guided eerste actie na onboarding)
- B1 Nederlandse UI overall

Dit wordt gedocumenteerd in `docs/superpowers/specs/2026-04-02-smart-onboarding-design.md`.

## Agent policy opslag

Recommended agents worden opgeslagen in `Agent.tools` als JSON metadata:

```json
{
  "knowledgeMode": "manual",
  "knowledgeIds": ["kf_123", "kf_456"],
  "allowedTools": ["read_file", "web_search"],
  "subagentType": "general-purpose",
  "policyScope": "company",
  "allowSummary": ["...uitleg van wat hij mag..."],
  "denySummary": ["...wat hij niet mag..."],
  "deniedToolNames": ["bash"]
}
```

Zodat de `/agents` page later kan tonen wat elke agent wel/niet mag.

## File:line reference

| Item | File:line |
|---|---|
| OnboardingWizard wrapper | `components/onboarding/OnboardingWizard.tsx:1-121` |
| Step components folder | `components/onboarding/` |
| Branch templates | `lib/branch-templates.ts` (25 templates) |
| Analyze API | `api/onboarding/analyze/route.ts` |
| Generate API | `api/onboarding/generate/route.ts` |
| Zustand store | `lib/stores/onboarding-store.ts` |
| Smart Onboarding spec | `docs/superpowers/specs/2026-04-02-smart-onboarding-design.md` |

## Observaties

### Wat werkt goed

✅ **Step-based UX** — niet overweldigend, één ding tegelijk
✅ **Branch templates** — MKB gets instant value
✅ **Fallback voor geen website** — breedere doelgroep
✅ **AI-driven content generation** — gepersonaliseerd per bedrijf
✅ **State preservation** — refresh verliest geen progress
✅ **Product Owner review** — extra UX polish vanuit MKB perspectief

### Wat niet goed werkt of onaf is

❌ **Crawl SSE stream bug** — uit CLAUDE.md "Known Issues": "SSE Crawl streaming werkt niet in browser" — Next.js 15 dev proxy buffert de fetch ReadableStream. Er is een polling workaround maar niet stable
❌ **25 branche templates — veel maar selectief** — sommige branches zijn specifiek NL (bouwbedrijf), andere ontbreken (tech startup bv.)
❌ **Analyze LLM call kan duur zijn** — 50KB content naar Claude Opus voor business extraction
❌ **Geen preview van agents system prompts** — user kan ze niet aanpassen voor confirmation
❌ **Geen undo** — na generation staat alles in de DB. Reset = database wipe via `--reset`
❌ **Geen progressive disclosure** — als user halverwege stopt, geen "hervat later" mechanism

## Cross-references

- De `/setup` state machine die dit triggert: `setup-page.md`
- Provider selection (voorstap): `provider-selection.md`
- Admin UI voor post-onboarding beheer: `../07-admin-ui/`
- Agent systeem dat de gegenereerde agents gebruikt: (elders in docs)
