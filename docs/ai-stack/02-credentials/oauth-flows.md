# OAuth Flows

De OAuth implementatie voor providers die OAuth ondersteunen. Momenteel zijn dat **OpenAI** en **Google**.

## Routes

| Route | Doel |
|---|---|
| `/api/auth/provider/[provider]/authorize` | Start OAuth flow — redirect naar provider's authorize URL |
| `/api/auth/provider/[provider]/callback` | OAuth callback — trade code voor tokens, opslaan als `ProviderConnection` |
| `/api/auth/provider/[provider]/oauth-start` | Speciale pi-ai OpenAI OAuth device flow (alternatief pad) |
| `/api/auth/provider/apikey` | Manual API key input (non-OAuth path, voor compleetheid) |
| `/api/auth/provider/connections` | GET list van user's eigen connections |
| `/api/auth/provider/connections/[id]` | DELETE connection |
| `/api/auth/provider/connections/[id]/refresh` | POST force refresh van token |
| `/api/auth/provider/test` | Test endpoint |

## Ondersteunde providers (hardcoded)

In `api/auth/provider/[provider]/authorize/route.ts:11` staat een **hardcoded whitelist**:

```typescript
const VALID_PROVIDERS = ['openai', 'google']
```

Dit is bottleneck #5 uit de audit: **zelfs al heeft een provider `oauthConfig` in de registry, als zijn ID niet in deze array staat, werkt de authorize flow niet**. Een nieuwe OAuth provider toevoegen vereist een code change aan beide de registry EN deze whitelist.

**Correcte implementatie** zou zijn:
```typescript
const VALID_PROVIDERS = getAllProviders()
  .filter(p => p.oauthConfig)
  .map(p => p.id)
```

## De standaard OAuth flow

### Stap 1: User klikt "Connect OpenAI" in /setup of /admin

Browser navigeert naar `/api/auth/provider/openai/authorize`.

### Stap 2: Authorize route bouwt redirect URL

Pseudocode (werkelijke implementatie in `authorize/route.ts`):

```typescript
export async function GET(req, { params }) {
  const { provider } = await params
  
  if (!VALID_PROVIDERS.includes(provider)) {
    return NextResponse.json({ error: 'Provider not supported' }, { status: 400 })
  }
  
  const providerDef = getProvider(provider)
  if (!providerDef?.oauthConfig) {
    return NextResponse.json({ error: 'OAuth not configured' }, { status: 500 })
  }
  
  // Generate PKCE challenge
  const codeVerifier = generateRandomString(64)
  const codeChallenge = base64urlEncode(sha256(codeVerifier))
  
  // Store state + verifier in session/cookie
  const state = generateRandomString(32)
  setCookie('oauth_state', state)
  setCookie('oauth_verifier', codeVerifier)
  setCookie('oauth_provider', provider)
  
  // Build authorize URL
  const url = new URL(providerDef.oauthConfig.authorizationUrl)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('client_id', providerDef.oauthConfig.clientId)
  url.searchParams.set('redirect_uri', `${baseUrl}/api/auth/provider/${provider}/callback`)
  url.searchParams.set('scope', providerDef.oauthConfig.scopes.join(' '))
  url.searchParams.set('state', state)
  if (providerDef.oauthConfig.usePKCE) {
    url.searchParams.set('code_challenge', codeChallenge)
    url.searchParams.set('code_challenge_method', 'S256')
  }
  
  return NextResponse.redirect(url.toString())
}
```

### Stap 3: User logs in bij provider

Browser staat nu op `auth.openai.com/authorize?...`. User logs in met OpenAI account, approves de scopes, klikt "Authorize".

### Stap 4: Provider redirect terug naar callback

Provider stuurt browser naar:
```
https://localhost:3000/api/auth/provider/openai/callback?code=XYZ&state=ABC
```

### Stap 5: Callback route wisselt code voor tokens

Pseudocode (werkelijke implementatie in `callback/route.ts`):

```typescript
export async function GET(req, { params }) {
  const { provider } = await params
  const code = req.nextUrl.searchParams.get('code')
  const state = req.nextUrl.searchParams.get('state')
  
  // Verify state matches
  const expectedState = getCookie('oauth_state')
  if (state !== expectedState) {
    return NextResponse.redirect('/setup?error=state_mismatch')
  }
  
  const codeVerifier = getCookie('oauth_verifier')
  const providerDef = getProvider(provider)
  
  // Exchange code for tokens
  const tokenRes = await fetch(providerDef.oauthConfig.tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      client_id: providerDef.oauthConfig.clientId,
      redirect_uri: `${baseUrl}/api/auth/provider/${provider}/callback`,
      code_verifier: codeVerifier,
    }),
  })
  
  const tokens = await tokenRes.json()
  // tokens: { access_token, refresh_token, expires_in, id_token? }
  
  // Fetch userinfo voor email (als userinfoUrl is gedefinieerd)
  let email: string | null = null
  if (providerDef.oauthConfig.userinfoUrl) {
    const userRes = await fetch(providerDef.oauthConfig.userinfoUrl, {
      headers: { Authorization: `Bearer ${tokens.access_token}` }
    })
    const userInfo = await userRes.json()
    email = userInfo.email
  }
  
  // Upsert ProviderConnection
  const session = await auth()
  await prisma.providerConnection.upsert({
    where: {
      userId_profileId: {
        userId: session.user.id,
        profileId: `${provider}:${email ?? 'default'}`,
      },
    },
    update: {
      accessToken: encrypt(tokens.access_token),
      refreshToken: tokens.refresh_token ? encrypt(tokens.refresh_token) : undefined,
      expiresAt: new Date(Date.now() + tokens.expires_in * 1000),
      email,
      isActive: true,
      errorCount: 0,
      lastError: null,
      cooldownUntil: null,
    },
    create: {
      userId: session.user.id,
      provider,
      authType: 'oauth',
      profileId: `${provider}:${email ?? 'default'}`,
      accessToken: encrypt(tokens.access_token),
      refreshToken: tokens.refresh_token ? encrypt(tokens.refresh_token) : null,
      expiresAt: new Date(Date.now() + tokens.expires_in * 1000),
      email,
      scopes: providerDef.oauthConfig.scopes.join(','),
      isActive: true,
    },
  })
  
  // Redirect terug naar /setup met success
  return NextResponse.redirect(`/setup?status=success&provider=${provider}&email=${email}`)
}
```

**Kritieke punten**:

1. **PKCE** — COCREATORS gebruikt public clients met PKCE (Proof Key for Code Exchange). Geen `client_secret` wordt opgeslagen. Dit is de standaard voor client-side/mobile apps maar wordt ook door COCREATORS's self-hosted deployment gebruikt voor veiligheid.

2. **State verification** — voorkomt CSRF aanvallen. State wordt in een cookie gezet bij authorize en ge-verified bij callback.

3. **profileId via email** — `"openai:chris@gmail.com"` formaat. Als userinfo email niet beschikbaar: `"openai:default"`. Dit zorgt dat multi-account support werkt via de `@@unique([userId, profileId])` constraint.

4. **Upsert, niet insert** — als dezelfde user opnieuw OAuth doet voor hetzelfde account, wordt de bestaande rij geüpdatet (nieuwe tokens, reset error state).

5. **Encryption bij storage** — beide `accessToken` en `refreshToken` worden encrypted met `encrypt()` uit `lib/encryption.ts`.

6. **`expiresAt` berekening** — `now + expires_in * 1000` ms. Default 1 uur als provider geen `expires_in` teruggeeft (fallback in `refreshOAuthToken`).

## OpenAI Codex OAuth (`oauth-start` alternatief pad)

OpenAI heeft twee OAuth routes:

1. **Standard OAuth** — via `/authorize` → `/callback` zoals hierboven beschreven. Token werkt op `api.openai.com`.

2. **Codex OAuth** — via `/oauth-start` route. Dit gebruikt een **device flow** in plaats van browser redirect. Het token werkt op `chatgpt.com/backend-api` (de Codex API).

De `oauth-start` route implementeert het OpenAI device flow:
1. POST naar `https://auth.openai.com/oauth/device/code`
2. Krijg `device_code` + `user_code` + `verification_uri`
3. Toon user het `user_code` + vraag om naar `verification_uri` te gaan
4. Poll `https://auth.openai.com/token` met `grant_type=urn:ietf:params:oauth:grant-type:device_code`
5. Eventueel krijg `access_token` + `refresh_token`
6. Opslaan als `ProviderConnection` met `authType='oauth'`

Dit is **Server-Sent Events** (SSE) voor progress updates naar de browser. De route streamt events als:
```
data: {"type":"device_code","user_code":"WDJB-MJHT","verification_uri":"https://auth.openai.com/activate"}
data: {"type":"polling"}
data: {"type":"polling"}
data: {"type":"success","email":"chris@example.com"}
```

**Gebruik**: wanneer een user `cocreatie /installeer` draait, de browser opent `/setup`, en in de provider sectie kiest voor "OpenAI Codex". De frontend krijgt het `user_code` te zien, user opent een tweede tab naar `https://auth.openai.com/activate`, plakt de code, en een paar seconden later is de connection live.

## Token refresh flow

Geïmplementeerd in `auth-profiles.ts:134-194`:

```typescript
export async function refreshOAuthToken(connectionId: string) {
  const conn = await prisma.providerConnection.findUnique({ where: { id: connectionId } })
  if (!conn || conn.authType !== "oauth" || !conn.refreshToken) return null
  
  // 5-minute buffer: skip refresh als token nog > 5 min geldig is
  if (conn.expiresAt && conn.expiresAt.getTime() - 5 * 60 * 1000 > Date.now()) {
    return {
      accessToken: decrypt(conn.accessToken!),
      newExpiresAt: conn.expiresAt,
    }
  }
  
  const provider = getProvider(conn.provider)
  if (!provider?.oauthConfig) return null
  
  // Refresh request
  const decryptedRefresh = decrypt(conn.refreshToken)
  const tokenResponse = await fetch(provider.oauthConfig.tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: decryptedRefresh,
      client_id: provider.oauthConfig.clientId,
    }),
  })
  
  if (!tokenResponse.ok) {
    await markCredentialError(connectionId, `OAuth refresh failed: ${tokenResponse.status}`)
    return null
  }
  
  const tokens = await tokenResponse.json()
  const newExpiresAt = new Date(Date.now() + (tokens.expires_in ?? 3600) * 1000)
  
  await prisma.providerConnection.update({
    where: { id: connectionId },
    data: {
      accessToken: encrypt(tokens.access_token),
      refreshToken: tokens.refresh_token ? encrypt(tokens.refresh_token) : conn.refreshToken,
      expiresAt: newExpiresAt,
      errorCount: 0,
      lastError: null,
      cooldownUntil: null,
    },
  })
  
  return { accessToken: tokens.access_token, newExpiresAt }
}
```

**Key behavior**:

1. **Skip als token nog geldig** (regel 144): als `expiresAt - 5 minuten > now`, gewoon de bestaande token teruggeven. Voorkomt onnodige refresh calls.

2. **Geen client_secret** — PKCE public client. Alleen `client_id` + `refresh_token` wordt meegestuurd.

3. **Refresh token rotation** — als de provider een nieuwe refresh token teruggeeft, wordt die opgeslagen. Anders blijft de oude. Niet alle providers roteren refresh tokens (Google wel, OpenAI niet altijd).

4. **Auto-clear error state** — succesvolle refresh reset `errorCount`, `lastError`, `cooldownUntil`. Dit is logisch omdat een succesvolle refresh betekent dat het account werkt.

5. **Failed refresh → markCredentialError** — een gefaalde refresh counts als credential fout en triggert cooldown.

## Manual refresh via admin

`/api/auth/provider/connections/[id]/refresh/route.ts` (POST):

Wordt aangeroepen door de admin UI "Refresh" knop op een credential. Forceert `refreshOAuthToken()` ook als het token nog binnen de 5-minuten buffer valt. Voor debug / wanneer je zeker wilt weten dat het token werkt.

## Test endpoint

`/api/auth/provider/test/route.ts`:

Probably doet een health check op de primary provider credentials — decrypt een credential, maakt een lightweight API call (bv. `GET /v1/models` of een empty chat call), en returnt success/failure. Gebruikt door de admin UI "Test Connection" knop.

## Connections endpoints (user-facing, niet admin)

| Endpoint | Methode | Doel |
|---|---|---|
| `/api/auth/provider/connections` | GET | List van user's eigen connections |
| `/api/auth/provider/connections/[id]` | DELETE | Verwijder een connection |
| `/api/auth/provider/connections/[id]/refresh` | POST | Force refresh |

Deze routes zijn voor de **user** (ingelogd als zichzelf), niet voor admin. De admin heeft aparte endpoints onder `/api/admin/providers/connections/*` die alle users kunnen zien.

## Bekende issues

1. **Hardcoded `VALID_PROVIDERS = ['openai', 'google']`** in authorize/route.ts:11 — audit bottleneck #5

2. **PKCE is optioneel in registry** — `oauthConfig.usePKCE: boolean`, maar alle huidige providers hebben `true`. Implementatie check bij `authorize` route.

3. **Geen OAuth for Anthropic** — Anthropic `authMethods: ['api-key']` only. Geen OAuth flow ondersteund, ook al heeft Anthropic Claude.ai subscription een API token flow (via `claude setup-token`). OpenClaw ondersteunt dit wel via paste-token flow.

4. **Geen state persistence across restarts** — state + verifier worden in cookies opgeslagen. Als server restart tussen authorize en callback, werkt de state check niet. Voor single-install self-hosted geen probleem, voor load-balanced deployments wel.

5. **Geen revoke endpoint** — DELETE connection verwijdert alleen de DB rij, roept niet de provider's revoke endpoint aan. Dus de OAuth token blijft geldig bij de provider tot expiry.

6. **oauth-start is pi-ai specifiek** — is alleen voor de OpenAI Codex device flow, niet een generic route. Naam is misleidend.

## File:line reference

| Item | File:line |
|---|---|
| `VALID_PROVIDERS` whitelist | `api/auth/provider/[provider]/authorize/route.ts:11` |
| OAuth authorize start | `api/auth/provider/[provider]/authorize/route.ts` |
| OAuth callback | `api/auth/provider/[provider]/callback/route.ts` |
| OAuth device flow (Codex) | `api/auth/provider/[provider]/oauth-start/route.ts` |
| Manual API key | `api/auth/provider/apikey/route.ts` |
| refreshOAuthToken | `lib/providers/auth-profiles.ts:134-194` |
| 5-minuten buffer check | `lib/providers/auth-profiles.ts:144` |
| PKCE config per provider | `lib/providers/registry.ts:366` (OpenAI), `:396` (Google) |
