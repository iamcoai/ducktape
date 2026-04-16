# Variabelen & State Management

## Zustand Store: `useSetupStore`

**Bestand**: `app/src/lib/stores/setup-store.ts`
**localStorage key**: `cocreators-setup`
**Persist**: zustand persist middleware v1

### State Velden

| Veld | Type | Default | Beschrijving |
|---|---|---|---|
| `phase` | `1\|2\|3\|4\|5` | `1` | Huidige fase |
| `step` | `SetupStep` | `'account'` | Huidige stap (router key) |
| `accountCreated` | `boolean` | `false` | Account aangemaakt |
| `providerConnected` | `boolean` | `false` | AI provider verbonden |
| `websiteUrl` | `string\|null` | `null` | Ingevoerde website URL |
| `inputMethod` | `'website'\|'manual'` | `'website'` | URL of handmatig pad |
| `selectedCoCeo` | `'alex'\|'linn'\|null` | `null` | Gekozen Co-CEO |
| `teamIntroCompleted` | `boolean` | `false` | Team reveal afgerond |
| `scrapeStatus` | `ScrapeStatus` | `'idle'` | Crawl status |
| `scrapeData` | `unknown[]` | `[]` | Gescrapte pagina's (CrawledPage[]) |
| `scrapeAssets` | `Record\|null` | `null` | Asset discovery resultaten |
| `downloadedAssets` | `DiscoveredAssetSummary[]` | `[]` | Gedownloade assets |
| `currentSpecialist` | `SpecialistId\|null` | `null` | Actieve specialist |
| `specialistCompleted` | `SpecialistId[]` | `[]` | Voltooide specialists |
| `specialistSkipped` | `SpecialistId[]` | `[]` | Overgeslagen specialists |
| `specialistResults` | `Record` | `{}` | Analyse resultaten per specialist |
| `companyIntelligence` | `Record` | `{}` | Alle sectie data |
| `validationVisited` | `boolean` | `false` | Dashboard bezocht |
| `selectedAgents` | `string[]` | `[]` | Geselecteerde agents |
| `generationStatus` | `'idle'\|'running'\|'done'\|'error'` | `'idle'` | Generatie status |
| `generationProgress` | `number` | `0` | Generatie percentage |

### SetupStep Union

```typescript
type SetupStep =
  | 'account' | 'provider' | 'url'           // Phase 1
  | 'choose-ceo' | 'team-intro'              // Phase 2
  | 'scrape'                                   // Phase 3
  | 'specialist:alex' | 'specialist:lisa' ...  // Phase 3 (per specialist)
  | 'validate'                                 // Phase 4
  | 'team-select' | 'generate' | 'first-action' // Phase 5
```

### Specialist Order

```typescript
const SPECIALIST_ORDER = ['alex', 'lisa', 'sanne', 'sophie', 'max', 'tom', 'mark', 'victor'];
```

### Completeness Berekening

Gewogen gemiddelde:
- identity (alex): 1.5x
- brand (lisa): 1.0x
- customers (sanne): 1.2x
- customerSuccess (sophie): 1.0x
- sales (max): 1.2x
- product (tom): 1.0x
- operations (mark): 0.8x
- growth (victor): 1.0x

## Prisma Model: CompanyIntelligence

**Bestand**: `app/prisma/schema.prisma`

| Kolom | Type | Beschrijving |
|---|---|---|
| `id` | String (cuid) | Primary key |
| `identity` | String? (JSON) | Alex analyse |
| `brand` | String? (JSON) | Lisa analyse |
| `customers` | String? (JSON) | Sanne analyse |
| `customerSuccess` | String? (JSON) | Sophie analyse |
| `sales` | String? (JSON) | Max analyse |
| `product` | String? (JSON) | Tom analyse |
| `operations` | String? (JSON) | Mark analyse |
| `growth` | String? (JSON) | Victor analyse |
| `completeness` | Float (0-1) | Overall completeness |
| `sectionScores` | String? (JSON) | Per-sectie scores |
| `scrapeData` | String? (JSON) | Ruwe CrawledPage[] |
| `scrapeAssets` | String? (JSON) | Asset discovery |
| `websiteUrl` | String? | Website URL |
| `analysisLog` | String? (JSON) | Analyse metadata |
| `userId` | String (unique) | FK naar User |

## User Onboarding Velden

| Kolom | Type | Beschrijving |
|---|---|---|
| `onboardingCompleted` | Boolean | `true` na Phase 5 |
| `onboardingStep` | String? | Crash recovery step key |

## BrandConfig — Gesyncte Velden

Na workspace generatie worden deze BrandConfig velden gevuld uit CompanyIntelligence:

| BrandConfig Veld | Bron CI Veld | Beschrijving |
|---|---|---|
| `companyName` | `identity.companyName` | Bedrijfsnaam |
| `branch` | `identity.branche` | Branche key |
| `selectedCoFounder` | Phase 2 keuze | alex of linn |
| `toneOfVoice` | `brand.toneOfVoice` | Tone array → string |
| `targetAudience` | `customers.idealCustomer` | ICP |
| `valueProposition` | `identity.usp` | USP |
| `businessProfile` | Volledige CI JSON | Backup |

**KRITIEK**: Als deze sync niet draait → alle 16 AI characters verliezen bedrijfscontext uit hun Soul System prompts.

## Socket.IO Events

| Event | Richting | Beschrijving |
|---|---|---|
| `overlay:switch-specialist` | Client → Server | Wisselt active character in overlay |
| `overlay:specialist-ready` | Server → Client | Specialist is klaar |
| `chat:message` | Bidirectioneel | Chat berichten in overlay |
| `chat:typing` | Server → Client | Typing indicator |

## localStorage Keys

| Key | Beschrijving |
|---|---|
| `cocreators-setup` | Zustand store (JSON, versioned) |
| `cocreators-onboarding` | Oude Co-CEO tour state (deprecated) |
| `cocreators-theme` | Theme preference |
