# UserAccessSection

Regel 1667-1891 in `ai-provider-tab.tsx` (~225 regels). Beheert **per-user AI access** — welke modellen een individuele user mag gebruiken, of ze AI überhaupt mogen gebruiken, budget overrides.

## Doel

Globale guardrails (zie `guardrails.md`) gelden voor role-level access. Per individuele user kun je **overrides** instellen:
- `aiEnabled: false` — user heeft geen AI access tegardless of role
- `aiModelAllowlist: "..."` — user kan alleen deze specifieke modellen gebruiken
- `aiBudgetOverride: X` — user heeft zijn eigen maandelijks budget ipv de default

## Data source

`GET /api/admin/users` — alle users met hun AI permissions:

```typescript
const [users, setUsers] = useState<AIUser[]>([])

interface AIUser {
  id: string
  email: string
  name: string
  role: 'ADMIN' | 'USER'
  aiEnabled: boolean
  aiModelAllowlist: string  // Comma-separated
  aiBudgetOverride: number | null
}
```

## UI layout

```
┌─────────────────────────────────────────────────────────┐
│  User Access                                             │
│                                                           │
│  Email              Role     AI  Allowed models  Budget │
│  ─────              ─────    ──  ──────────────  ────── │
│  chris@co-...       ADMIN    ✓   All models      —      │
│                                                 [Edit]   │
│                                                           │
│  jan@example.com    USER     ✓   2 models        $50    │
│                                                 [Edit]   │
│                                                           │
│  test@test.com      USER     ✗   —               —      │
│                                                 [Edit]   │
└─────────────────────────────────────────────────────────┘
```

## Edit dialog (regel 1837-1875)

Admin klikt "Edit" op een user row → dialog opent:

```
┌─────────────────────────────────────────────┐
│  AI Access — Jan Janssen                     │
│                                                │
│  Email: jan@example.com                       │
│  Role: USER                                   │
│                                                │
│  [✓] AI Enabled                               │
│                                                │
│  Model Allowlist:                             │
│   ( ) Use default user allowlist              │
│   (•) Override with specific models:          │
│       [x] anthropic/claude-haiku-3.5          │
│       [x] google/gemini-2.0-flash             │
│       [ ] anthropic/claude-opus-4.6           │
│       [ ] openai/gpt-5.4                      │
│                                                │
│  Monthly Budget Override:                     │
│   ( ) Use default ($50)                       │
│   (•) Override: [ $100       ] USD            │
│                                                │
│  [Cancel] [Save]                              │
└─────────────────────────────────────────────┘
```

## `openEdit()` — regel 1699

```typescript
const openEdit = (user: AIUser) => {
  setEditDialog(user)  // Opens dialog met user data
}
```

## Save flow

```typescript
const saveUserAccess = async () => {
  if (!editDialog) return
  
  await fetch(`/api/admin/users/${editDialog.id}/permissions`, {
    method: 'PATCH',
    body: JSON.stringify({
      aiEnabled: editDialog.aiEnabled,
      aiModelAllowlist: editDialog.aiModelAllowlist,
      aiBudgetOverride: editDialog.aiBudgetOverride,
    })
  })
  
  // Refresh lijst
  await loadUsers()
  setEditDialog(null)
  toast.success('User access updated')
}
```

**Backend**: `/api/admin/users/[id]/permissions/route.ts` (bestaat volgens eerder find output). Update de User Prisma rij met de 3 velden.

## User Prisma schema velden (uit CLAUDE.md)

```prisma
model User {
  id                 String   @id @default(cuid())
  email              String   @unique
  name               String?
  role               String   @default("USER")  // ADMIN | USER
  // ... andere velden
  aiEnabled          Boolean  @default(true)
  aiModelAllowlist   String   @default("")      // Comma-separated
  aiBudgetOverride   Float?                     // null = use default
  canAccessKnowledge Boolean  @default(true)
  // ...
}
```

## Wat admin kan doen

### 1. Disable AI voor een user

```typescript
user.aiEnabled = false
```

Na save: `checkGuardrails()` returnt `{ allowed: false, reason: 'AI access disabled for your account' }` voor elke call. User ziet een error in de chat.

**Use case**: suspended account, training user die geen real AI calls moet doen, etc.

### 2. Restrict modellen

```typescript
user.aiModelAllowlist = "anthropic/claude-haiku-3.5,google/gemini-2.0-flash"
```

User kan alleen deze specifieke modellen gebruiken. Als user een ander model kiest in de chat selector → 403.

**Use case**: marketing team mag alleen goedkope modellen. Junior developer mag Opus niet gebruiken.

### 3. Custom budget

```typescript
user.aiBudgetOverride = 200  // $200/maand voor deze user
```

Override van de `perUserMonthlyBudget` in guardrails. Specifiek voor power users die meer nodig hebben.

**Use case**: CEO gebruikt veel, krijgt $500 budget. Stagiair $10.

## Toevoegen van nieuwe users

**Niet in deze sectie** — gebruik de Users tab in `/admin` (apart van AI Provider tab).

`/api/admin/users` (POST) creëert users. Nadat een user bestaat, verschijnt hij automatisch in UserAccessSection.

## Observaties

### Sterke punten

✅ **Per-user granulatie** — niet alleen role-based
✅ **Dialog pattern** — net uitziende edit flow
✅ **3 dimensies** — enabled, models, budget
✅ **PATCH endpoint** — alleen changed velden

### Zwakke punten

❌ **Comma-separated string** — `aiModelAllowlist` is fragiel, geen escaping, breaks als model ID een komma bevat
❌ **Geen bulk edit** — admin moet per user klikken
❌ **Geen template/group** — "alle sales mensen zelfde settings" niet mogelijk
❌ **Geen audit trail** — wie heeft wanneer een user setting gewijzigd?
❌ **Model selection is checkbox list van enabled models** — als een model enabled wordt na deze config is de user's allowlist niet automatisch geüpdatet
❌ **Geen preview** — "if this user calls model X, what happens?" niet getoond
❌ **Budget display zonder current spend** — admin ziet budget maar niet "heeft al $45 van $50 gebruikt"

## Cross-references met andere secties

- **GuardrailsSection** — default values voor user allowlist en budget worden daar ingesteld
- **ModelsSection** — de enabled modellen zijn de pool waaruit user allowlist kan kiezen
- **UsageSection** — toont per-user spend (zou handig zijn om hier te duplicate)

## File:line reference

| Item | File:line |
|---|---|
| `UserAccessSection` component | `ai-provider-tab.tsx:1667-1891` |
| `openEdit` function | `:1699` |
| Edit dialog | `:1837-1875` |
| Dialog header | `:1839-1843` |
| Form fields | `:1844-1874` |
| Dialog footer (save/cancel) | `:1875` |
| Backend permissions endpoint | `api/admin/users/[id]/permissions/route.ts` |
| Users list endpoint | `api/admin/users/route.ts` |
| User Prisma model | `prisma/schema.prisma` (zoek `model User`) |
