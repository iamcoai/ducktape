# Hardcoded Model Defaults

Waar COCREATORS `openai/gpt-4o` hardcoded als default heeft en wat de implicaties zijn.

## Prisma schema defaults

Uit `app/prisma/schema.prisma`:

### ChatSession

```prisma
model ChatSession {
  id        String    @id @default(cuid())
  title     String
  userId    String
  user      User      @relation(fields: [userId], references: [id])
  messages  Message[]
  model     String    @default("openai/gpt-4o")   // ← regel 113
  // ...
}
```

**Elke nieuwe chat start met `openai/gpt-4o` als model**, ongeacht of de user een OpenAI credential heeft. User kan het wisselen in de UI met de model selector, maar de initial value is altijd OpenAI.

### Agent

```prisma
model Agent {
  id                  String   @id @default(cuid())
  name                String
  systemPrompt        String
  model               String   @default("openai/gpt-4o")   // ← regel 159
  tools               String?
  // ...
}
```

**Elke nieuwe agent krijgt `openai/gpt-4o` als default model**. Dit is het model dat door `getModelForUser()` wordt geprobeerd wanneer de agent wordt geëxecuteerd.

## openrouter-config.ts getDefaultModel

Uit `lib/openrouter-config.ts:26-31`:

```typescript
export async function getDefaultModel(): Promise<string> {
  const setting = await prisma.appSettings.findUnique({
    where: { key: 'openrouter_default_model' },
  })
  return setting?.value || 'openai/gpt-4o'
}
```

**Fallback**: als `AppSettings.openrouter_default_model` niet gezet is, returnt deze helper `'openai/gpt-4o'`.

De `openrouter_default_model` setting wordt gezet door:
- Smart Sync POST in `api/admin/openrouter/models/route.ts:258-262` (die het op `anthropic/claude-opus-4.6` zet, niet op `openai/gpt-4o`)
- Admin UI wanneer een model als default wordt gemarkeerd

Dus in de praktijk is er meestal **wel** een DB value, en die wordt gebruikt. Maar de hardcoded fallback laat zien dat als een nieuwe installatie wordt opgezet zonder smart sync, de default op OpenAI staat.

## Smart Sync hardcoded "default"

In `api/admin/openrouter/models/route.ts:253`:

```typescript
// Set Claude Opus 4.6 as default
const defaultId = 'anthropic/claude-opus-4.6'
const defaultModel = await prisma.modelConfig.findUnique({ where: { modelId: defaultId } })
if (defaultModel) {
  await prisma.modelConfig.update({
    where: { modelId: defaultId },
    data: { isDefault: true },
  })
  await prisma.appSettings.upsert({
    where: { key: 'openrouter_default_model' },
    update: { value: defaultId },
    create: { key: 'openrouter_default_model', value: defaultId },
  })
}
```

**Verrassing**: de smart sync stelt `anthropic/claude-opus-4.6` in als default, niet de hardcoded fallback `openai/gpt-4o`. Dus na eerste smart sync is de default al geshift naar Anthropic.

Dit betekent dat je twee verschillende "defaults" hebt:
- **Schema-level**: `openai/gpt-4o` (nieuwe ChatSessions en Agents starten hiermee, **tenzij overschreven door UI**)
- **App-level via AppSettings**: `anthropic/claude-opus-4.6` (na smart sync)

Er is **geen reconciliatie** — ChatSession.model default blijft "openai/gpt-4o" in het schema, terwijl de admin smart sync een andere default zet. Een workflow die nooit door smart sync is gegaan (bv. een vers geïnstalleerde dev instance) heeft OpenAI als default overal.

## Chat stream fallback chain

Wanneer een chat request binnenkomt in `/api/chat/[id]/stream/route.ts`:

```typescript
// Pseudocode gebaseerd op CLAUDE.md beschrijving
const body = await req.json()
const session = await prisma.chatSession.findUnique({ where: { id: chatId } })
const adminDefault = await getDefaultModel()

const selectedModel = body.model || session.model || adminDefault
```

**Priority** (waterfall):
1. Model uit de request body (user heeft net gewisseld in UI)
2. `session.model` uit de database (default van de chat)
3. `adminDefault` uit AppSettings (of `'openai/gpt-4o'` fallback)

Dit is een relatief gezond waterfall, maar de schema-level default (`openai/gpt-4o`) begint vaak als initial session.model waarde — dus stap 2 begint met OpenAI, tenzij de UI bij chat creation al iets anders stuurt.

## Support chat hardcoded model

Een extra, los hardcoded geval: in `api/support/chat/route.ts:17`:

```typescript
const SUPPORT_MODEL = 'google/gemini-2.0-flash-001'
```

**Dit is de enige support chat route**. Het is **volledig hardcoded** op Google Gemini. Als Google down is, crasht de support chat. Als OpenRouter niet geconfigureerd is, is er geen fallback.

Dit is bottleneck #2 uit de audit: support chat moet configurable worden via AppSettings (of per-guard het admin default overnemen).

## Impact van OpenAI defaults

**Als een workspace geen OpenAI credentials heeft**:
1. User maakt nieuwe chat → `ChatSession.model = "openai/gpt-4o"`
2. User typt eerste bericht → POST naar `/api/chat/[id]/stream`
3. Route roept `getModelForUser(userId, "openai/gpt-4o")` aan
4. `resolveProviderCredentialOrder(userId, "openai")` returnt **lege array**
5. Loop wordt overgeslagen, fallback naar OpenRouter
6. Als OpenRouter geen API key heeft → fout
7. User ziet een error bericht

**Workaround in de praktijk**: de eerste chat message faalt, user realiseert dat OpenAI niet beschikbaar is, wisselt model in de UI → `ChatSession.model` wordt geüpdatet → volgende messages werken.

**Correct gedrag zou zijn**: bij chat creation de user's beschikbare providers checken en de default kiezen uit wat er daadwerkelijk verbonden is. Dit is niet geïmplementeerd.

## Impact van Agent defaults

**Nieuwe agent via seed script**:
1. `Agent.create({ name: "Wiki Maintainer", ... })` → `model` default wordt `"openai/gpt-4o"`
2. Wiki Maintainer run → `queryKnowledgeForAgent` + `generateText` met "openai/gpt-4o"
3. Als geen OpenAI credential: fallback naar OpenRouter of fallback template

Concreet gebeurde dit in de Wiki Maintainer eerder deze sessie: de seed script zet standaard `openai/gpt-4o-mini` (handmatig gewijzigd van de default), de admin had alleen OAuth Codex → route faalde met "Forbidden" → de maintainer's fallback template werd gebruikt.

## Audit bevinding

Uit `../09-audit/bottlenecks.md` bottleneck #7:

> **#7 Schema defaults op OpenAI** — `ChatSession.model @default("openai/gpt-4o")`, `Agent.model @default("openai/gpt-4o")`. Elke nieuwe chat/agent start op OpenAI gpt-4o, ongeacht of de user zelfs een OpenAI key heeft. Als je een Anthropic-only workspace hebt krijg je elk eerste gesprek een 403 totdat je het model wijzigt.
> 
> **Fix**: default naar `process.env.DEFAULT_MODEL` of een admin setting.

## Alternatieve oplossing

Beter dan environment variable: **dynamic default op basis van user's beschikbare providers**:

```typescript
// Pseudocode
async function getDefaultModelForUser(userId: string): Promise<string> {
  const connections = await prisma.providerConnection.findMany({
    where: { userId, isActive: true },
    orderBy: { priority: 'asc' },
  })
  
  if (connections.length === 0) {
    return 'openrouter/anthropic/claude-opus-4.6'  // Fallback als geen direct creds
  }
  
  const firstProvider = connections[0].provider
  const defaultForProvider = {
    'openai': 'openai/gpt-4o',
    'anthropic': 'anthropic/claude-opus-4.6',
    'google': 'google/gemini-2.5-pro',
    // ...
  }
  
  return defaultForProvider[firstProvider] || await getDefaultModel()
}
```

Dit zou worden aangeroepen bij `chat create` en `agent create` om een zinnige default te kiezen op basis van wat werkelijk werkt.

## File:line reference

| Default | File:line |
|---|---|
| `ChatSession.model` default | `prisma/schema.prisma:113` |
| `Agent.model` default | `prisma/schema.prisma:159` |
| `getDefaultModel()` fallback | `lib/openrouter-config.ts:30` |
| Smart sync default setter | `api/admin/openrouter/models/route.ts:253` |
| Support chat hardcoded | `api/support/chat/route.ts:17` |
| Chat stream model resolution | `api/chat/[id]/stream/route.ts` (waterfall pattern) |
