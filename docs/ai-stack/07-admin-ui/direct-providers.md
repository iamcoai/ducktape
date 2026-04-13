# DirectProvidersSection

Regel 130-275 in `ai-provider-tab.tsx`. Beheert de **user's eigen OAuth verbindingen** voor directe provider API calls.

## Doel

Toon welke providers de huidige admin user verbonden heeft via OAuth. Sta toe om te disconnecten en tokens te refreshen.

## State

```typescript
const [connections, setConnections] = useState<ProviderConnectionData[]>([])
const [loading, setLoading] = useState(true)
const [actionLoading, setActionLoading] = useState<string | null>(null)
```

## Data fetch

```typescript
const loadConnections = useCallback(async () => {
  try {
    const res = await fetch('/api/auth/provider/connections')
    if (res.ok) {
      setConnections(await res.json())
    }
  } finally {
    setLoading(false)
  }
}, [])
```

Endpoint: `GET /api/auth/provider/connections` — returnt de **eigen** connections van de ingelogde user. Dit is anders dan `/api/admin/providers/connections` die ALLE users toont.

## Actions

### Disconnect

```typescript
const handleDisconnect = async (id: string) => {
  setActionLoading(id)
  try {
    await fetch(`/api/auth/provider/connections/${id}`, { method: 'DELETE' })
    await loadConnections()  // Refresh
  } finally {
    setActionLoading(null)
  }
}
```

**Gedrag**:
- DELETE endpoint verwijdert de `ProviderConnection` rij
- **Geen revoke call** naar de provider — het token blijft geldig bij de provider tot natural expiry
- Geen confirmation dialog — direct delete
- UI refresh na delete

**Veiligheidsopmerking**: als een gebruiker zijn OAuth disconnect, kan de token nog geldig zijn bij OpenAI/Google. Om echt te revoken moet de user naar de provider zelf (openai.com/account).

### Refresh

```typescript
const handleRefresh = async (id: string) => {
  setActionLoading(id)
  try {
    const res = await fetch(`/api/auth/provider/connections/${id}/refresh`, {
      method: 'POST',
    })
    if (!res.ok) {
      const data = await res.json()
      alert(data.error || 'Refresh failed')
    }
    await loadConnections()
  } finally {
    setActionLoading(null)
  }
}
```

**Gedrag**:
- Forceert `refreshOAuthToken()` voor deze connection
- Ook als het token nog binnen de 5-minuten buffer valt (forces refresh)
- Bij falen: `alert(error)` — oude school browser alert, geen toast
- UI refresh na refresh

**Use case**: debug wanneer een user klaagt dat zijn OAuth verbinding niet werkt. Force refresh triggert het token exchange flow en revealt of de refresh token nog geldig is.

## UI layout

```
┌────────────────────────────────────────────────────────────┐
│  Card: Direct Provider Connections                          │
│                                                              │
│  OAuth verbindingen voor directe API calls. Admin AI calls  │
│  gaan via deze verbindingen in plaats van OpenRouter.       │
│                                                              │
│  ●  OpenAI                                                   │
│      chris@gmail.com                                         │
│      [Refresh] [Disconnect]                                  │
│                                                              │
│  ●  Google                                                   │
│      chris@gmail.com                                         │
│      [Refresh] [Disconnect]                                  │
│                                                              │
│  ○  (Geen providers verbonden. Verbind een provider om     │
│      directe API calls te maken.)                            │
│                                                              │
└────────────────────────────────────────────────────────────┘
```

Structuur:
- **Card met title "Direct Provider Connections"**
- **Description**: uitleg dat admin calls hier via gaan
- **Per connection**:
  - Status dot (groen als `isActive: true`, rood als `false`)
  - Provider label (uit `PROVIDER_LABELS` constant, fallback op `conn.provider`)
  - Email (als beschikbaar)
  - "Verbinding verlopen" warning als `!isActive`
  - [Refresh] en [Disconnect] knoppen

## `PROVIDER_LABELS` constant

Ergens in de file (niet exact op regel gevonden):

```typescript
const PROVIDER_LABELS: Record<string, string> = {
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  google: 'Google',
  deepseek: 'DeepSeek',
  // ...
}
```

Voor user-vriendelijke weergave van provider IDs.

## Waarom een aparte sectie van ConnectionSection?

DirectProvidersSection toont alleen **OAuth** connections van de current user, met user-facing actions (disconnect, refresh).

ConnectionSection (volgende doc) toont **alle** connections met admin-centric data (priority, cooldown, eligibility, masked keys) voor beheer.

**Scheiding**:
- `DirectProvidersSection` = **"mijn eigen verbindingen"** vanuit user perspectief
- `ConnectionSection` = **"alle verbindingen in het systeem"** vanuit admin perspectief

Voor een single-admin install zijn ze grotendeels hetzelfde, maar voor multi-admin scenario's is het onderscheid betekenisvol.

## Observaties

1. **Geen cooldown indicator** — user ziet niet of zijn connection in cooldown zit. Alleen in ConnectionSection.
2. **Geen priority configuratie** — user kan de volgorde niet aanpassen.
3. **Geen lastError weergave** — user ziet niet waarom een refresh kan zijn gefaald.
4. **`alert()` voor errors** — browser alert ipv toast, inconsistent met de rest van de UI.
5. **Geen "add new connection" button** — dat gebeurt in `/setup` of via direct link naar OAuth flows. Zou handig zijn om hier te kunnen toevoegen.

## File:line reference

| Item | File:line |
|---|---|
| `DirectProvidersSection` component | `ai-provider-tab.tsx:130-275` |
| `connections` state | `:131` |
| `loadConnections` | `:135-144` |
| `handleDisconnect` | `:150-158` |
| `handleRefresh` | `:160-174` |
| Render start | `:179` |
| Per-connection row | `:204-260` |
