# ProviderConnection Schema

Het Prisma model dat alle provider credentials opslaat. Één rij per (user, provider, profileId) combinatie. Ondersteunt multi-credential door meerdere rijen per user+provider toe te staan.

## Schema definitie

Uit `app/prisma/schema.prisma:545-576`:

```prisma
model ProviderConnection {
  id            String    @id @default(cuid())
  provider      String    // Provider ID from registry (14+ providers)
  userId        String
  authType      String    @default("api_key") // "api_key" | "oauth" | "token"
  
  // Credentials (AES-256-GCM encrypted)
  accessToken   String?   // API key or OAuth access token
  refreshToken  String?   // OAuth refresh token
  expiresAt     DateTime?
  
  // Multi-credential fallback (from OpenClaw auth-profiles)
  profileId     String    @default("")
  displayName   String?
  priority      Int       @default(0) // Lower = tried first
  isActive      Boolean   @default(true)
  lastUsed      DateTime?
  lastError     String?
  cooldownUntil DateTime?
  errorCount    Int       @default(0)
  
  // Metadata
  email         String?
  scopes        String    @default("")
  metadata      String?   // JSON: extra provider-specific data (e.g. custom baseUrl)
  
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
  user          User      @relation(fields: [userId], references: [id])
  
  @@unique([userId, profileId])
}
```

## Velden uitgelegd

### Core identity

**`id`** — cuid primary key.

**`provider`** — de provider ID zoals in `registry.ts`. Bijvoorbeeld `"openai"`, `"anthropic"`, `"deepseek"`. Moet matchen met een bestaande provider in de registry. Wordt gevalideerd bij insert.

**`userId`** — foreign key naar `User`. Elk credential hoort bij één user. Als user verwijderd wordt, worden zijn connections ook verwijderd (via `user` relation).

**`authType`** — één van:
- `"api_key"` — traditionele API key (sk-..., etc.)
- `"oauth"` — OAuth flow met refresh token
- `"token"` — legacy of andere token types (deprecated)

Wordt gebruikt door `auth-profiles.ts:59-63` voor sort scoring (OAuth=0, token=1, api_key=2).

### Credentials

**`accessToken`** — het encrypted token (hex string in `iv:tag:ciphertext` format). Decrypt via `app/src/lib/encryption.ts::decrypt()`.

**`refreshToken`** — alleen voor `authType === "oauth"`. Ook encrypted. Gebruikt door `refreshOAuthToken()` om nieuwe access tokens te krijgen.

**`expiresAt`** — alleen voor OAuth. Wanneer de huidige `accessToken` verloopt. `refreshOAuthToken()` refresht als `expiresAt - 5 minutes < now`.

### Multi-credential routing

**`profileId`** — unieke identifier per credential voor dezelfde (user, provider). Formaten:
- `"provider:default"` — single credential (geen naming nodig)
- `"provider:<email>"` — OAuth met email als sub-identifier (bv. `"google:chris@example.com"`)

Dit pattern komt uit OpenClaw's auth-profiles system. Het unique constraint `@@unique([userId, profileId])` zorgt dat je geen duplicaten kunt hebben.

**`displayName`** — optioneel, voor UI weergave. Bijvoorbeeld `"OpenAI Personal"` of `"Anthropic Work Account"`.

**`priority`** — integer, lager = eerder geprobeerd. Default 0. **Let op**: in de huidige `resolveProviderCredentialOrder()` wordt deze alleen gebruikt in de initial Prisma `orderBy`, daarna overschrijft de eigen sort logica (OAuth > token > api_key, dan lastUsed). Dus `priority` heeft in de praktijk **weinig effect** — het bepaalt alleen de volgorde binnen dezelfde authType bij identieke lastUsed.

**`isActive`** — boolean, default true. Als `false`: credential wordt volledig overgeslagen door `resolveProviderCredentialOrder()`. Admin kan credentials op inactive zetten zonder ze te verwijderen (voor debug).

**`lastUsed`** — timestamp van laatste succesvolle call. Wordt gezet door `markCredentialSuccess()`. Gebruikt voor round-robin sort (oudste eerst).

**`lastError`** — laatste error message van een gefaalde call. Wordt gezet door `markCredentialError()`. Voor debug weergave in admin UI.

**`cooldownUntil`** — timestamp tot wanneer deze credential niet gebruikt mag worden. Wordt gezet door `markCredentialError()` met exponential backoff. Gecleared door `clearExpiredCooldowns()` bij elke `resolveProviderCredentialOrder` call.

**`errorCount`** — integer, wordt opgehoogd bij elke `markCredentialError()`. Bepaalt de exponential backoff duration: `1000 * 2^(errorCount - 1)` ms, max 60s. Gereset door `markCredentialSuccess()`.

### Metadata

**`email`** — voor OAuth connections, de email address van het account. Bijvoorbeeld voor weergave "Connected as chris@example.com".

**`scopes`** — comma-separated list van OAuth scopes die waren aangevraagd. Gebruikt om te valideren of het token de juiste permissies heeft.

**`metadata`** — JSON string voor extra provider-specifieke data. Het belangrijkste gebruik:
```json
{
  "baseUrl": "http://mac-mini.local:11434/v1"
}
```
Dit overschrijft de default baseUrl van de provider bij routing (zie `provider-routing.ts:46-54`). Mechanisme voor custom endpoints zonder registry wijziging.

### Timestamps

**`createdAt`**, **`updatedAt`** — standaard Prisma timestamps.

## Constraints

**`@@unique([userId, profileId])`** (regel 575) — je kunt niet twee credentials hebben met dezelfde `profileId` voor dezelfde user. Dus:

✅ `user1 + "openai:default"` (één)
✅ `user1 + "openai:chris@gmail.com"` (tweede, ander profileId)
✅ `user1 + "anthropic:default"` (derde, andere provider)
✅ `user2 + "openai:default"` (ook ok, andere user)
❌ `user1 + "openai:default"` **twice** → unique constraint violation

## Belangrijke gedragingen

### Cascade delete

Via de `user` relation met `User`: als een `User` verwijderd wordt, verdwijnen al zijn `ProviderConnection` rijen mee. Dit is Prisma's default behavior met `@relation`.

### Geen `providerId` FK naar een `Provider` table

`provider` is gewoon een string, geen foreign key. Er is geen `Provider` Prisma model — de providers zijn hardcoded in `registry.ts`. Consistency check gebeurt alleen in application code (`getProvider(id)` returnt `undefined` als het niet bestaat).

### Geen versioning / history

Als je een credential update (bv. nieuwe API key), wordt de oude gewoon overschreven. Geen audit trail, geen history. Dit betekent dat "wie heeft wanneer welk credential gewijzigd" niet te achterhalen is uit de DB alleen.

### Geen team / sharing

Credentials zijn strikt per-user. Er is geen concept van "team credentials" waar meerdere users dezelfde Anthropic key kunnen gebruiken. OpenRouter admin key is de enige uitzondering, en die leeft in `AppSettings`, niet in `ProviderConnection`.

## Voorbeeld rijen

```
id                    | userId | provider | authType | profileId               | priority | isActive | email              | cooldownUntil
────────────────────── | ────── | ──────── | ──────── | ─────────────────────── | ──────── | ──────── | ────────────────── | ─────────────
cxyz...a1             | usr_01 | openai   | oauth    | openai:chris@gmail.com  | 0        | true     | chris@gmail.com    | null
cxyz...a2             | usr_01 | openai   | api_key  | openai:default          | 1        | true     | null               | null
cxyz...b1             | usr_01 | anthropic| api_key  | anthropic:default       | 0        | true     | null               | 2026-04-09 16:30:00
cxyz...c1             | usr_01 | google   | oauth    | google:chris@gmail.com  | 0        | true     | chris@gmail.com    | null
cxyz...d1             | usr_02 | openai   | api_key  | openai:default          | 0        | false    | null               | null
```

Hier:
- `usr_01` heeft 4 credentials: 2x OpenAI (OAuth + API key), 1x Anthropic (in cooldown), 1x Google (OAuth)
- `usr_02` heeft 1 OpenAI API key, momenteel inactive

Bij een chat call met model `openai/gpt-4o` voor `usr_01`:
1. `resolveProviderCredentialOrder(usr_01, "openai")` returnt beide OpenAI credentials
2. Sort: OAuth eerst (cxyz...a1) omdat authType === "oauth" scoort hoger
3. Decrypt + try — werkt → done
4. Als de OAuth call faalt → probeer de API key (cxyz...a2)
5. Als beide falen → OpenRouter fallback

## Wat in de `User` tabel leeft (niet hier)

Er is een **aparte** set velden in de `User` tabel voor AI access control:

```prisma
model User {
  // ... andere velden
  aiEnabled          Boolean  @default(true)
  aiModelAllowlist   String   @default("")  // Comma-separated model IDs
  aiBudgetOverride   Float?                 // Per-user monthly budget override
  canAccessKnowledge Boolean  @default(true)
  // ...
}
```

Deze velden zijn voor guardrails (wie mag wat) en leven in `User`, niet in `ProviderConnection`. De credential rij zelf heeft geen allowlist — alle users met een credential voor provider X mogen alle modellen van die provider gebruiken, tenzij een guardrail ze blokkeert.

Zie `../03-models/guardrails.md` voor details.

## Queries die op dit model draaien

### Resolve credential order

```sql
-- resolveProviderCredentialOrder pattern
SELECT * FROM ProviderConnection
WHERE userId = ? AND provider = ? AND isActive = true
ORDER BY priority ASC
```
Plus in-memory partition + sort.

### Admin connections list

```sql
-- /api/admin/providers/connections/route.ts:14-17
SELECT * FROM ProviderConnection
WHERE userId = ?
ORDER BY provider ASC, priority ASC
```

### Cooldown cleanup

```sql
-- clearExpiredCooldowns pattern
UPDATE ProviderConnection
SET cooldownUntil = NULL
WHERE userId = ? AND cooldownUntil < now()
```

### Mark error (exponential backoff)

```sql
-- markCredentialError pattern
UPDATE ProviderConnection
SET errorCount = errorCount + 1,
    lastError = ?,
    cooldownUntil = now() + INTERVAL '1000 * 2^(errorCount-1) ms'
WHERE id = ?
```

### Mark success

```sql
-- markCredentialSuccess pattern
UPDATE ProviderConnection
SET errorCount = 0,
    lastError = NULL,
    cooldownUntil = NULL,
    lastUsed = now()
WHERE id = ?
```

## File:line reference

| Item | File:line |
|---|---|
| Schema definitie | `prisma/schema.prisma:545-576` |
| Unique constraint | `prisma/schema.prisma:575` |
| Gebruik in routing | `lib/provider-routing.ts:36` |
| Gebruik in auth-profiles | `lib/providers/auth-profiles.ts:38` |
| Admin connections endpoint | `api/admin/providers/connections/route.ts:14-17` |
| User connections endpoint | `api/auth/provider/connections/route.ts` |
| OAuth callback schrijft rij | `api/auth/provider/[provider]/callback/route.ts` |
| API key route schrijft rij | `api/auth/provider/apikey/route.ts` |

## Observaties / bekende issues

1. **`priority` veld ongebruikt in sort logic** — alleen in initial fetch orderBy. De werkelijke sortering gebeurt in application code op authType + lastUsed.

2. **Geen `disabledReason` veld** — OpenClaw onderscheidt "billing disabled" van "rate-limit cooldown". COCREATORS heeft alleen `cooldownUntil` + `lastError` string.

3. **Geen `pinnedSession` veld** — voor session stickiness (OpenClaw pattern) zou je willen kunnen pinnen "deze sessie blijft op deze credential". Niet geïmplementeerd.

4. **Metadata is JSON string, niet typed** — je moet `JSON.parse` + assumeert structure. Voor `baseUrl` override werkt dit, maar voor andere velden is er geen type safety.

5. **Schema laat refreshToken toe voor non-OAuth** — de check zit in application code (`auth-profiles.ts:141` `conn.authType !== "oauth"`), niet in het schema. Een bug zou kunnen leiden tot een refreshToken veld bij een api_key credential.

6. **Geen soft delete** — disconnect = hard delete. Je verliest lastUsed history, errorCount historie, etc. Voor audit zou soft delete + tombstone nuttig zijn.
