# UsageSection

Regel 1100-1346 in `ai-provider-tab.tsx` (~247 regels). Toont **usage analytics** — wie heeft wat gebruikt, hoeveel tokens, hoeveel kosten. Plus export naar CSV.

## Doel

Admin monitort:
- Totaal tokens deze maand / vandaag
- Total cost deze maand / vandaag
- Per-model breakdown
- Per-user breakdown
- Recente calls

Voor budget tracking + billing transparantie.

## Data source

`GET /api/admin/openrouter/usage` — aggregate query's over de `UsageLog` tabel:

```typescript
// Pseudo-query's
const totalsToday = await prisma.usageLog.aggregate({
  where: { createdAt: { gte: startOfToday } },
  _sum: { tokens: true, cost: true },
  _count: true,
})

const totalsMonth = await prisma.usageLog.aggregate({
  where: { createdAt: { gte: startOfMonth } },
  _sum: { tokens: true, cost: true },
  _count: true,
})

const perModel = await prisma.usageLog.groupBy({
  by: ['model'],
  where: { createdAt: { gte: startOfMonth } },
  _sum: { tokens: true, cost: true },
  _count: true,
  orderBy: { _sum: { cost: 'desc' } },
})

const perUser = await prisma.usageLog.groupBy({
  by: ['userId'],
  where: { createdAt: { gte: startOfMonth } },
  _sum: { tokens: true, cost: true },
  _count: true,
})

const recent = await prisma.usageLog.findMany({
  orderBy: { createdAt: 'desc' },
  take: 50,
  include: { user: true, agent: true }
})
```

## Wat er in UsageLog zit

Uit Prisma schema:

```prisma
model UsageLog {
  id              String   @id @default(cuid())
  userId          String
  model           String                    // bv. "anthropic/claude-opus-4.6"
  tokens          Int      @default(0)      // totaal
  promptTokens    Int?
  completionTokens Int?
  cost            Float    @default(0)      // USD
  endpoint        String                    // bv. "/api/chat/[id]/stream"
  agentId         String?                   // als gelinkt aan agent
  latencyMs       Int?
  createdAt       DateTime @default(now())
  user            User     @relation(fields: [userId], references: [id])
  agent           Agent?   @relation(fields: [agentId], references: [id])
  
  @@index([userId, createdAt])
  @@index([createdAt])
  @@index([agentId])
}
```

## UI layout

```
┌────────────────────────────────────────────────────────────┐
│  Usage                                      [Export CSV]    │
│                                                              │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐       │
│  │ Today    │ │ Month    │ │ Total    │ │ Today    │       │
│  │ Tokens   │ │ Tokens   │ │ Cost     │ │ Cost     │       │
│  │ 12,450   │ │ 1.2M     │ │ $45.67   │ │ $0.34    │       │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘       │
│                                                              │
│  ── Per Model ─────────────────────────────────────         │
│  anthropic/claude-opus-4.6    $23.45  450K tokens  120 calls│
│  openai/gpt-5.4                $12.30  280K tokens  80 calls│
│  google/gemini-2.5-flash        $0.12   95K tokens  45 calls│
│                                                              │
│  ── Per User ──────────────────────────────────────         │
│  chris@co-creatie.ai           $32.40  780K tokens  150 calls│
│  jan@example.com                $8.20  200K tokens   60 calls│
│                                                              │
│  ── Recent Calls ──────────────────────────────────         │
│  2026-04-09 14:35 chris openai/gpt-5.4 1,234 tokens $0.006  │
│  2026-04-09 14:30 jan anthropic/sonnet 567 tokens $0.003   │
│  ...                                                          │
└────────────────────────────────────────────────────────────┘
```

## `handleExport` — regel 1126

```typescript
const handleExport = () => {
  window.open('/api/admin/openrouter/usage/export', '_blank')
}
```

Opent `/api/admin/openrouter/usage/export` endpoint die een CSV returnt. De browser downloadt het file automatisch.

De export route (niet gelezen in deze sessie) doet waarschijnlijk:

```typescript
// Pseudo
export async function GET(req) {
  const usage = await prisma.usageLog.findMany({
    orderBy: { createdAt: 'desc' },
    include: { user: true, agent: true }
  })
  
  const csv = [
    'timestamp,user,model,endpoint,tokens,cost,latency',
    ...usage.map(u => 
      `${u.createdAt},${u.user.email},${u.model},${u.endpoint},${u.tokens},${u.cost},${u.latencyMs}`
    )
  ].join('\n')
  
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv',
      'Content-Disposition': `attachment; filename="cocreators-usage-${Date.now()}.csv"`
    }
  })
}
```

## Aggregate periods

Meestal geïmplementeerd via period filter:

```typescript
const [period, setPeriod] = useState<'today' | 'week' | 'month' | 'year' | 'all'>('month')

const fetchUsage = async () => {
  const res = await fetch(`/api/admin/openrouter/usage?period=${period}`)
  setUsage(await res.json())
}
```

Per period een aparte aggregate call.

## Wat je wel ziet

✅ Total tokens + cost (today, month)
✅ Per model breakdown
✅ Per user breakdown
✅ Recent calls list
✅ Export to CSV

## Wat je niet ziet (of beperkt)

❌ **Admin chat daemon usage ontbreekt** — de daemon (`cocreatie-cli/server.js`) schrijft **niets** naar UsageLog (zie `../05-cocreatie-cli/server-daemon.md`). Dus admin chat kosten zijn onzichtbaar.

❌ **Wiki Maintainer + heartbeat usage onzeker** — of die wel naar UsageLog schrijven is implementation-dependent. Eerder in de docs geflagged dat `lib/wiki/maintainer.ts` `generateText` gebruikt zonder `UsageLog.create` achteraf.

❌ **Real-time updates** — je moet de pagina refreshen om nieuwe data te zien. Geen WebSocket polling.

❌ **Geen cost forecasting** — "op dit tempo geeft u deze maand $X uit"

❌ **Geen drilldown** — je kunt niet op een model klikken en filter op calls alleen voor dat model

❌ **Geen per-provider aggregatie** — alleen per model, niet per upstream provider

## Cost accuracy concerns

**Van bottleneck #1**: de `cost` waarde in UsageLog hangt af van **welke pricing table** de caller gebruikte:

| Caller | Pricing bron | UsageLog.cost klopt? |
|---|---|---|
| `/api/chat/[id]/stream` | ? onbekend, mogelijk registry cost | ⚠️ onzeker |
| `/api/agents/[id]/execute` | `estimateAgentCost()` in de route | ⚠️ gedupliceerde table |
| `heartbeat-service.ts` | `COST_RATES` in de file | ⚠️ gedupliceerde table |
| Daemon (`server.js`) | Geen UsageLog schrijving | ❌ onzichtbaar |
| Wiki Maintainer | Onzeker | ⚠️ |

**Gevolg**: Usage sectie toont **waarschijnlijk** een onderschatting van de echte kosten, doordat:
1. Daemon usage volledig ontbreekt
2. Nieuwe modellen die niet in de hardcoded tables staan krijgen default `0.000003` rate
3. Verschillende tables kunnen out-of-sync zijn

Voor serieus budget tracking is deze sectie **onbetrouwbaar** totdat bottleneck #1 is gefixed.

## Latency tracking

`UsageLog.latencyMs` wordt wel bijgehouden (voor web chat + agent execute). De UsageSection zou dit kunnen tonen per model (p50, p95, p99) maar geen concrete evidence gevonden dat dat gebeurt. Waarschijnlijk niet — admin ziet alleen totals.

## File:line reference

| Item | File:line |
|---|---|
| `UsageSection` component | `ai-provider-tab.tsx:1100-1346` |
| `handleExport` | `:1126` |
| Usage endpoint | `api/admin/openrouter/usage/route.ts` |
| Export endpoint | `api/admin/openrouter/usage/export/route.ts` |
| UsageLog Prisma schema | `prisma/schema.prisma` (zoek `model UsageLog`) |
