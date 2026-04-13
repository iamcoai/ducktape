# Admin UI — AI Provider Tab

`app/src/app/admin/ai-provider-tab.tsx` — **1891 regels** React component dat het hele AI beheer surface aanbiedt voor admins. Wordt gerendered in de `/admin` page als een van meerdere tabs.

## Overzicht

De file exporteert één hoofdfunctie `AIProviderTab()` op regel 72 die 7 sub-secties rendert, elk een eigen component:

| # | Sectie | Regel | Doel |
|---|---|---|---|
| 1 | `DirectProvidersSection` | 130 | OAuth verbindingen voor directe API calls |
| 2 | `ConnectionSection` | 276 | Test connections + credential management |
| 3 | `ModelsSection` | 482 | Model catalog browser + enable/disable |
| 4 | `RoutingSection` | 775 | OpenRouter routing config (fallbacks, provider order) |
| 5 | `UsageSection` | 1100 | Usage tracking + export |
| 6 | `GuardrailsSection` | 1347 | Allowlists + budgets + limits |
| 7 | `UserAccessSection` | 1667 | Per-user AI access controls |

## Subdocs

Elk van de 7 secties krijgt een eigen document:

| Document | Sectie |
|---|---|
| `direct-providers.md` | DirectProvidersSection |
| `connections.md` | ConnectionSection |
| `models.md` | ModelsSection |
| `routing.md` | RoutingSection |
| `usage.md` | UsageSection |
| `guardrails.md` | GuardrailsSection |
| `user-access.md` | UserAccessSection |

## De `AIProviderTab()` hoofdcomponent

```typescript
// Pseudo-structuur op basis van de export
export function AIProviderTab() {
  return (
    <div className="space-y-[2rem]">
      <DirectProvidersSection />
      <ConnectionSection />
      <ModelsSection />
      <RoutingSection />
      <UsageSection />
      <GuardrailsSection />
      <UserAccessSection />
    </div>
  )
}
```

Geen tab navigation — alle secties zijn stacked verticaal met `space-y-[2rem]`. User scrollt door ze heen.

## Admin page rendering

`app/src/app/admin/page.tsx` rendered `<AIProviderTab />` als één van meerdere tabs (AI, Users, Branding, Audit, etc.). Op basis van de CLAUDE.md status-beschrijving is "/admin" een multi-tab UI waar AI Provider één tab is.

## Totaal aantal API routes gebruikt

Uit grep naar `fetch(` in de file, de sectie roept minstens deze endpoints aan:

- `GET /api/auth/provider/connections` — DirectProvidersSection
- `DELETE /api/auth/provider/connections/:id` — DirectProvidersSection
- `POST /api/auth/provider/connections/:id/refresh` — DirectProvidersSection
- `GET /api/admin/providers/connections` — ConnectionSection
- `POST /api/admin/providers/connections/:id/test` — ConnectionSection
- `PATCH /api/admin/providers/connections/:id/priority` — ConnectionSection
- `GET /api/admin/openrouter/models` — ModelsSection
- `POST /api/admin/openrouter/models` — ModelsSection (smart sync)
- `POST /api/admin/openrouter/models/config` — ModelsSection (enable/disable)
- `GET /api/admin/openrouter/routing` — RoutingSection
- `POST /api/admin/openrouter/routing` — RoutingSection (save config)
- `GET /api/admin/openrouter/usage` — UsageSection
- `GET /api/admin/openrouter/usage/export` — UsageSection (CSV)
- `GET /api/admin/openrouter/guardrails` — GuardrailsSection
- `POST /api/admin/openrouter/guardrails` — GuardrailsSection (save)
- `GET /api/admin/users` — UserAccessSection
- `PATCH /api/admin/users/:id/permissions` — UserAccessSection (aiEnabled, allowlist)
- `GET /api/admin/openrouter/status` — status checks
- `GET /api/admin/openrouter/key` — OpenRouter key management
- `POST /api/admin/openrouter/key` — save key

**~20 API endpoints** worden door deze ene tsx file aangeroepen. Het is een substantieel surface.

## Waarom 1891 regels?

De file is groot omdat:
1. **Geen uitsplitsing** — alle 7 secties in één file in plaats van separate files per sectie
2. **Inline types** — interfaces en types zijn in-file gedefinieerd
3. **Veel dialogs** — edit dialogs voor users, routing config, model details
4. **Form state** — veel useState voor inputs en draft configs
5. **Optimistic updates** — UI updates eerst, dan API call

Dit is **technische schuld** — het zou opgesplitst moeten worden in 7 files + shared types. Maar functioneel werkt het.

## State management pattern

Geen Zustand store voor deze tab — alles via React useState per sectie. Elke sectie fetcht zijn eigen data op mount. Geen gedeelde cache.

**Gevolg**: als je van Models sectie naar Usage sectie scrollt, wordt Usage opnieuw gefetched. Voor een interne admin tool geen probleem, maar wel inefficient.

## Toegangscontrole

Elke API call returnt `403 Forbidden` als de user geen ADMIN role heeft. Check gebeurt server-side:

```typescript
// Uit /api/admin/providers/route.ts:7-10
const session = await auth()
if (!session?.user?.id || (session.user as any).role !== "ADMIN") {
  return NextResponse.json({ error: "Admin required" }, { status: 403 })
}
```

De tab zelf checkt ook client-side of de user admin is (in `admin/page.tsx`) en redirect anders.

## Common patterns

### Loading state

```typescript
const [loading, setLoading] = useState(true)
// ...
if (loading) return <Loader2 className="animate-spin" />
```

### Error handling

```typescript
try {
  await fetch(...)
  toast.success('Saved!')
} catch (err) {
  toast.error('Failed: ' + err.message)
}
```

### Optimistic updates

```typescript
// Update UI eerst
setModels(prev => prev.map(m => m.id === id ? { ...m, enabled: true } : m))
// Dan API call
try {
  await fetch('/api/admin/openrouter/models/config', { method: 'POST', body: ... })
} catch (err) {
  // Revert on failure
  setModels(prev => prev.map(m => m.id === id ? { ...m, enabled: false } : m))
  toast.error(...)
}
```

## File:line reference

| Item | File:line |
|---|---|
| Hele file | `admin/ai-provider-tab.tsx:1-1891` |
| `AIProviderTab` export | `:72` |
| `DirectProvidersSection` | `:130` |
| `ConnectionSection` | `:276` |
| `ConnectionSection.testConnection` | `:293` |
| `ModelsSection` | `:482` |
| `ModelsSection.formatPrice` | `:588` |
| `RoutingSection` | `:775` |
| `RoutingSection.addFallback` | `:816` |
| `RoutingSection.removeFallback` | `:826` |
| `RoutingSection.addProvider` | `:833` |
| `RoutingSection.removeProvider` | `:843` |
| `RoutingSection.addIgnore` | `:850` |
| `RoutingSection.removeIgnore` | `:860` |
| `UsageSection` | `:1100` |
| `UsageSection.handleExport` | `:1126` |
| `GuardrailsSection` | `:1347` |
| `UserAccessSection` | `:1667` |
| `UserAccessSection.openEdit` | `:1699` |
| Edit user dialog | `:1837-1875` |
