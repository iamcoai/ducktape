# Provider Selection Flow

De UI en logica voor het kiezen en verbinden van een AI provider tijdens onboarding. Leeft in `app/src/app/setup/page.tsx` als onderdeel van de `'provider'` step.

## Wat user ziet

```
┌──────────────────────────────────────────────────────┐
│  Kies een AI provider om te beginnen                 │
│                                                       │
│  Aanbevolen                                          │
│  ┌────────┐ ┌────────┐ ┌────────┐                   │
│  │ OpenAI │ │Anthropic│ │ Google │                   │
│  │  OAuth │ │ API Key│ │ OAuth  │                   │
│  │  APIKey│ │        │ │ API Key│                   │
│  └────────┘ └────────┘ └────────┘                   │
│                                                       │
│  [ Meer providers ▼ ]                                │
│                                                       │
│  ──────────────────────────                          │
│                                                       │
│  Verbonden:                                          │
│   ● OpenAI (chris@gmail.com)                         │
│                                                       │
│  [ Verdergaan → ]                                    │
└──────────────────────────────────────────────────────┘
```

## Data source

```typescript
const ALL_PROVIDERS = getAllProviders()  // Uit lib/providers/registry.ts
```

Hardcoded lijst uit de registry. Niet runtime-fetched. Als de registry wijzigt moet de setup page opnieuw builden.

**Groups**:
```typescript
const GROUP_ORDER: ProviderGroup[] = ['recommended', 'popular', 'gateway', 'more', 'custom']
// Note: 'china' mist, Moonshot CN is dus verborgen
```

De 3 recommended providers (OpenAI, Anthropic, Google) worden by default getoond. Andere groups achter een "Meer providers" toggle.

## De twee verbindingsmodes

Elk provider card kan twee flows tonen, afhankelijk van `authMethods` in de registry:

### Mode 1: OAuth (voor providers met `oauthConfig`)

**Welke providers**: OpenAI (heeft oauthConfig), Google (heeft oauthConfig).

**Flow**:
1. User klikt "Verbind met OAuth"
2. Browser navigeert naar `/api/auth/provider/[provider]/authorize`
3. Server bouwt authorize URL met PKCE + state
4. Redirect naar provider (auth.openai.com / accounts.google.com)
5. User logt in, approves scopes
6. Provider redirect terug naar `/api/auth/provider/[provider]/callback?code=...&state=...`
7. Server verifies state, exchanges code voor access + refresh tokens
8. Server fetcht userinfo (email) van provider
9. Server `encrypt()` tokens en creëert `ProviderConnection` row
10. Server redirect naar `/setup?status=success&provider=openai&email=chris@example.com`
11. Setup page leest URL params, toont success banner, toevoegt aan `connectedProviders` lijst

**Code in setup page**:
```typescript
useEffect(() => {
  const status = searchParams.get('status')
  const provider = searchParams.get('provider')
  const email = searchParams.get('email')
  const error = searchParams.get('error')
  
  if (status === 'success' && provider) {
    setStep('provider')  // Stay on provider step
    // Refresh connected providers
    fetch('/api/auth/provider/connections')
      .then(res => res.json())
      .then(data => setConnectedProviders(data))
    // Show success toast
  }
  
  if (error) {
    setErrorMessage(error)
  }
}, [searchParams])
```

### Mode 2: API key (voor providers met `api-key` in `authMethods`)

**Welke providers**: alle 14 providers behalve `custom-openai`/`custom-anthropic` die ook een baseUrl vragen.

**UI state**:
```typescript
const [apiKeyInput, setApiKeyInput] = useState('')
const [activeApiKeyProvider, setActiveApiKeyProvider] = useState<string | null>(null)
const [testingProvider, setTestingProvider] = useState(false)
const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null)
```

**Flow**:
1. User klikt "API Key" op een provider card
2. `setActiveApiKeyProvider('openai')` — expand het card met een input field
3. User plakt key
4. User klikt "Test" knop
5. Frontend: `await validateApiKey(provider, key)` — checkt prefix (bv. `sk-` voor OpenAI)
6. Frontend: `POST /api/auth/provider/test` met provider + key
7. Server roept provider API aan (bv. GET `/v1/models`) met de key
8. Server returnt success/failure
9. Als success: user klikt "Save" → `POST /api/auth/provider/apikey` → creëert ProviderConnection
10. `connectedProviders` wordt geüpdatet, card toont "✓ Verbonden"

**Validatie client-side**:
```typescript
// Uit lib/providers/registry.ts
export function validateApiKey(providerId: string, key: string): boolean {
  const provider = providerMap.get(providerId)
  if (!provider?.keyPrefix) return key.length > 0
  return key.startsWith(provider.keyPrefix)
}
```

Prefix checks:
- `openai` → `sk-`
- `anthropic` → `sk-ant-`
- `xai` → `xai-`
- `openrouter` → `sk-or-`
- `huggingface` → `hf_`
- Anderen: geen prefix, alleen non-empty check

Dit voorkomt dat user per ongeluk een key van provider X plakt in provider Y's veld. Maar het is cosmetic — een volledige test wordt gedaan server-side met een echte API call.

## Custom endpoint flow

Voor `custom-openai` en `custom-anthropic` providers is de UI iets rijker:

```
┌─────────────────────────────────────┐
│  Custom (OpenAI-compatible)         │
│                                      │
│  Base URL:                           │
│  [ https://my-api.local/v1        ] │
│                                      │
│  API Key (optioneel):                │
│  [ •••••••                         ] │
│                                      │
│  [ Test ]  [ Save ]                 │
└─────────────────────────────────────┘
```

Bij save:
```typescript
await fetch('/api/auth/provider/apikey', {
  method: 'POST',
  body: JSON.stringify({
    provider: 'custom-openai',
    key: apiKeyInput || 'dummy',  // Ollama wil geen key
    metadata: JSON.stringify({ baseUrl: customBaseUrl }),
  })
})
```

De `metadata` JSON wordt opgeslagen in `ProviderConnection.metadata` en later gelezen door `provider-routing.ts:46-54` om de baseUrl te overriden.

**Dit is de enige manier om Ollama / LM Studio te verbinden** in de huidige COCREATORS. Maar:
- De UI documenteert dit niet expliciet ("voor Ollama: zet base URL op http://localhost:11434/v1")
- Er is geen model discovery — admin moet model IDs blind typen in de chat
- De `apiType` blijft `openai-completions` wat prima werkt voor Ollama's `/v1` endpoint

## Test connection endpoint

`POST /api/auth/provider/test` (bestaat als route, exacte impl niet in deze docs):

```typescript
// Pseudocode
export async function POST(req) {
  const { provider, key, metadata } = await req.json()
  const providerDef = getProvider(provider)
  if (!providerDef) return { success: false, message: 'Unknown provider' }
  
  try {
    // Lightweight check: fetch /v1/models
    const baseUrl = metadata?.baseUrl || providerDef.baseUrl
    const res = await fetch(`${baseUrl}/models`, {
      headers: { Authorization: `Bearer ${key}` }
    })
    
    if (res.ok) {
      const data = await res.json()
      return { success: true, message: `Found ${data.data?.length || 0} models` }
    } else {
      return { success: false, message: `HTTP ${res.status}: ${await res.text()}` }
    }
  } catch (err) {
    return { success: false, message: err.message }
  }
}
```

**Doel**: valideer dat de key werkt voordat hij wordt opgeslagen. Voorkomt gebruiker die een foutieve key opslaat en dan vastloopt op de eerste chat attempt.

**Beperking**: alleen OpenAI-compatible providers hebben een `/models` endpoint. Anthropic heeft dat ook (als `/v1/models`). Google's `generativelanguage.googleapis.com` heeft een anders gevormde discovery endpoint. De test flow moet per `apiType` anders werken.

## Connected providers state

```typescript
const [connectedProviders, setConnectedProviders] = useState<
  Array<{ provider: string; email: string }>
>([])

useEffect(() => {
  // Bij page load
  fetch('/api/auth/provider/connections')
    .then(res => res.json())
    .then(data => setConnectedProviders(data))
}, [])
```

De list komt uit `/api/auth/provider/connections` (GET) die alle active `ProviderConnection` rijen voor de current user returnt.

**UI toont bij elke connected provider**:
- Provider naam
- Email (voor OAuth) of `"API Key"` label
- "Ontkoppel" knop
- Status dot (groen als active)

## "Meer providers" toggle

```typescript
const [showMoreProviders, setShowMoreProviders] = useState(false)
```

Default: alleen `recommended` group wordt getoond. Na klik op "Meer providers": ook `popular`, `gateway`, `more`, `custom` verschijnen.

**Rationale**: voorkom overwhelming. MKB user wil een simpele keuze. De 3 recommended dekken 90% van de use cases.

## Wanneer door naar team step?

```typescript
const canContinue = connectedProviders.length > 0
```

Minstens 1 verbonden provider = user mag door. Dit voorkomt dat een user doorgaat zonder werkende AI access.

## File:line reference

| Item | File:line |
|---|---|
| Imports + registry getter | `setup/page.tsx:27-28` |
| `ALL_PROVIDERS` constant | `setup/page.tsx:46` |
| Provider state | `setup/page.tsx:52-61` |
| OAuth callback handler | `setup/page.tsx:76-110` |
| Provider group order | `setup/page.tsx:43` |
| Group labels | `setup/page.tsx:34-41` |
| `validateApiKey` import | `setup/page.tsx:27` |
| Provider connections fetch | in useEffect on mount |
| OAuth flow start routes | `api/auth/provider/[provider]/authorize/route.ts` |
| API key save route | `api/auth/provider/apikey/route.ts` |
| Test connection route | `api/auth/provider/test/route.ts` |
| Provider registry | `lib/providers/registry.ts:347-519` |

## Bekende issues

1. **China group verborgen** — `GROUP_ORDER` mist `'china'`. Moonshot CN + andere Chinese providers onbereikbaar via UI
2. **Custom endpoint UX slecht** — geen hint dat dit voor Ollama gebruikt kan worden
3. **Geen tooltip met docs links** — user weet niet welke OpenAI OAuth scopes worden aangevraagd
4. **Geen provider health check** — verbonden betekent niet dat de provider **nu** werkt
5. **`validateApiKey` prefix check is te streng** — voor sommige providers accepteren de servers ook keys zonder de standaard prefix
6. **No guidance voor Anthropic OAuth** — Anthropic `authMethods: ['api-key']` only, geen OAuth flow geboden (terwijl Claude Code technisch OAuth support)
