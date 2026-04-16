# `/setup` Page — 5 Stappen Onboarding

`app/src/app/setup/page.tsx` (745 regels). Het eerste wat een user ziet na `cocreatie /installeer`. Een 5-stappen state machine voor initial infrastructuur + provider setup.

## State machine

```typescript
type Step = 'account' | 'provider' | 'team' | 'scrape' | 'complete'
```

**Default start**: `'account'` (eerste run) of `'provider'` (als al ingelogd).

De step state leeft in React `useState` in de parent component `SetupContent`. De routes zijn niet Next.js pages — het is één page met conditional rendering per step.

## Wat de page importeert (regel 1-29)

```typescript
'use client'

import { Suspense, useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { signIn } from 'next-auth/react'
import {
  Zap, ArrowRight, Check, Sparkles, ExternalLink,
  Users, KeyRound, Shield,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { OnboardingWizard } from '@/components/onboarding/OnboardingWizard'
import { useOnboardingStore } from '@/lib/stores/onboarding-store'
import { getAllProviders, getProvidersByGroup, validateApiKey } from '@/lib/providers/registry'
import type { ProviderGroup } from '@/lib/providers/types'
```

**Observaties**:
- **'use client'** — client component, geen SSR voor de state machine
- **`getAllProviders()` + `getProvidersByGroup()`** — importeert direct uit registry.ts. Dit betekent de provider lijst komt **van de bundled code**, niet van een API call
- **`validateApiKey()`** — voor keyPrefix validatie bij manual key input
- **`OnboardingWizard`** — wordt gebruikt voor de scrape step en daarna
- **Zustand store**: `useOnboardingStore` — bewaart staat tussen steps

## Provider group labels (regel 33-42)

```typescript
const GROUP_LABELS: Record<ProviderGroup, string> = {
  recommended: 'Aanbevolen',
  popular: 'Populair',
  gateway: 'Gateway',
  more: 'Meer providers',
  china: 'China',
  custom: 'Custom endpoint',
}

const GROUP_ORDER: ProviderGroup[] = ['recommended', 'popular', 'gateway', 'more', 'custom']
```

**Volgorde in UI**: recommended → popular → gateway → more → custom. **China group wordt niet getoond** in de default UI (ontbreekt in `GROUP_ORDER`). Moonshot CN is dus onbereikbaar via onboarding zonder code change.

## De 5 stappen

### Stap 1: `account` — admin account aanmaken

**State**:
```typescript
const [formData, setFormData] = useState({
  name: '',
  email: '',
  password: '',
  openrouterKey: '',  // Bewaard voor team step
})
```

**UI**: card met naam, email, password inputs + "Account aanmaken" knop.

**API call**:
```typescript
POST /api/auth/setup
Body: { name, email, password }
```

**`/api/auth/setup/route.ts`** creëert een user met `role: 'ADMIN'` — de **eerste** user krijgt automatisch admin rechten. Subsequent setups zijn niet meer mogelijk (route checkt of er al een admin bestaat).

Na success: `signIn('credentials', { email, password })` via NextAuth → redirect naar dezelfde page met sessie. Stap wordt doorgeschoven naar `'provider'`.

### Stap 2: `provider` — provider kiezen en koppelen

Dit is de hoofdstap van de setup. User kiest een AI provider en verbindt met OAuth of API key.

**Lijst van providers**: `getProvidersByGroup('recommended')` → 3 providers (OpenAI, Anthropic, Google).

Plus een "Meer providers" knop die de andere groups toont (popular, gateway, more, custom).

**Twee modes per provider**:

**OAuth mode** (voor providers met `oauthConfig`):
```typescript
// User klikt OpenAI OAuth knop
window.location.href = `/api/auth/provider/openai/authorize`
// Browser gaat naar auth.openai.com
// User logs in
// Provider redirect terug naar /api/auth/provider/openai/callback?code=...
// Callback store's token als ProviderConnection
// Redirect terug naar /setup?status=success&provider=openai&email=chris@example.com
```

De page heeft een `useEffect` die `searchParams` checkt op `status=success` en toont een success melding met de connected email.

**API key mode** (voor providers met `authMethods` incl. `api-key`):
```typescript
// User klikt OpenAI "API Key" knop
// Toont input field + "Test & Save" knop
// Op submit:
await validateApiKey('openai', apiKeyInput)  // Checkt prefix
const testRes = await fetch('/api/auth/provider/test', {
  method: 'POST',
  body: JSON.stringify({ provider: 'openai', key: apiKeyInput })
})
// Als test succesvol:
await fetch('/api/auth/provider/apikey', {
  method: 'POST',
  body: JSON.stringify({ provider: 'openai', key: apiKeyInput })
})
// Creates ProviderConnection met authType='api_key'
```

**Connected providers display**:
```typescript
const [connectedProviders, setConnectedProviders] = useState<
  Array<{ provider: string; email: string }>
>([])
```

Bij mount fetcht de page `GET /api/auth/provider/connections` en toont welke providers al verbonden zijn. Als er minstens 1 is, mag user door naar de volgende stap.

**Custom endpoint provider**:

Users kunnen een "Custom (OpenAI-compatible)" provider kiezen die een custom base URL accepteert. De flow is dan:
1. Kies "Custom"
2. Voer base URL + (optioneel) API key
3. Daemon stores in `ProviderConnection.metadata` als JSON `{ baseUrl: "..." }`

Dit is het enige pad om **Ollama of een self-hosted endpoint** te verbinden. Maar de UX is niet goed gedocumenteerd in de UI — een casual user zou niet weten dat "Custom" voor Ollama werkt.

### Stap 3: `team` — OpenRouter team key (optioneel)

**Doel**: admin kan een OpenRouter key instellen die door alle team leden gebruikt wordt (in plaats van dat elke user zijn eigen keys moet hebben).

**Flow**:
1. Input voor OpenRouter API key
2. Optioneel overslaan
3. Op submit: `POST /api/admin/openrouter/key` met encrypted key

De key wordt opgeslagen in `AppSettings["openrouter_api_key"]` (encrypted). Wordt gebruikt door `getOpenRouterApiKey()` helper in `lib/openrouter-config.ts`.

Na deze stap: volgende = scrape.

### Stap 4: `scrape` — website scrape (optioneel)

**UI**: input voor website URL + "Scrape starten" knop of "Overslaan".

**Op submit**: de `OnboardingWizard` component wordt gerendered die de **smart onboarding flow** start. Zie `smart-onboarding.md`.

**Kern proces**:
1. User voert `https://example.nl`
2. POST `/api/admin/crawl` met URL → SSE stream
3. Playwright deep crawl — 30-50 pagina's, 5-15 minuten
4. Events streamen: `page-done`, `page-error`, `phase`, `complete`
5. Daarna: business profile extraction, branche detection, workspace generation

Na afloop van de wizard: stap wordt `complete`.

### Stap 5: `complete` — klaar

**UI**: success card met "COCREATORS is klaar" + CTA naar dashboard.

```typescript
<Card>
  <CardHeader>
    <Sparkles />
    <CardTitle>Klaar!</CardTitle>
    <CardDescription>COCREATORS is opgezet en klaar voor gebruik.</CardDescription>
  </CardHeader>
  <CardContent>
    <Button onClick={() => router.push('/dashboard')}>
      Naar dashboard
    </Button>
  </CardContent>
</Card>
```

Redirect naar `/dashboard`.

## State preservation tussen stappen

**Zustand store**: `useOnboardingStore` (`app/src/lib/stores/onboarding-store.ts`):

```typescript
interface OnboardingState {
  websiteUrl: string
  businessProfile: BusinessProfile | null
  brandConfig: BrandConfig | null
  knowledgeFiles: KnowledgeFile[]
  recommendedAgents: Agent[]
  selectedAgents: Set<string>
  // ... setters
}
```

Bewaard in localStorage (default Zustand persist) zodat een refresh de progress niet verliest.

## URL parameters

```typescript
const searchParams = useSearchParams()
const status = searchParams.get('status')
const provider = searchParams.get('provider')
const email = searchParams.get('email')
const error = searchParams.get('error')
```

**`?status=success&provider=openai&email=chris@example.com`** — gezet door de OAuth callback route bij succesvolle verbinding.

**`?error=something`** — gezet bij OAuth errors (state mismatch, cancelled, provider error).

De `useEffect` watcher leest deze params en toont success/error banners.

## Wat het setup page wel doet

✅ Account creation (eerste run)
✅ Provider selection met OAuth + API key modes
✅ Test connection voor manual keys
✅ OpenRouter team key setup (optioneel)
✅ Website scrape trigger → smart onboarding
✅ Provider lijst gegroepeerd uit registry
✅ State preservation via Zustand store
✅ URL param handling voor OAuth callbacks

## Wat het setup page niet doet

❌ **Geen provider validation voor chinese providers** (China group is verborgen)
❌ **Geen guided Custom endpoint flow** — power user feature
❌ **Geen skip naar dashboard** — user moet door het hele flow
❌ **Geen "ik heb al een bestaande install" pad** — assumeert first-run state
❌ **Geen health check van providers na verbinden** — verbonden != werkend
❌ **Geen automatische ModelConfig enable** — na provider connect zijn nog geen modellen enabled in de chat

## Post-setup state

Na `/setup` flow completion:
- User is ingelogd als ADMIN
- 1+ ProviderConnection bestaat
- Optioneel: OpenRouter key in AppSettings
- Optioneel: Website scraped, business profile extracted, workspace gegenereerd

Wat **nog niet** gebeurd is:
- ModelConfig smart sync — moet admin handmatig in /admin doen
- Guardrails config — default is "geen guardrails"
- User's aiEnabled — default true
- Knowledge base indexing — alleen voor geupload tekst content

## File:line reference

| Item | File:line |
|---|---|
| Imports | `setup/page.tsx:1-29` |
| `Step` type | `setup/page.tsx:30` |
| `ProviderMode` type | `setup/page.tsx:31` |
| `GROUP_LABELS` + `GROUP_ORDER` | `setup/page.tsx:34-43` |
| `ALL_PROVIDERS` constant | `setup/page.tsx:46` |
| `SetupContent` component start | `setup/page.tsx:48` |
| Form state | `setup/page.tsx:50-74` |
| OAuth callback useEffect | `setup/page.tsx:76-110` |
| Account step UI | ~`setup/page.tsx:130+` |
| Provider step UI | ~`setup/page.tsx:250+` |
| Team step UI | ~`setup/page.tsx:450+` |
| Scrape step (OnboardingWizard) | ~`setup/page.tsx:600+` |
| Complete step UI | ~`setup/page.tsx:700+` |

*(exact line numbers voor de UI sections zijn approximations op basis van file size 745 regels)*
