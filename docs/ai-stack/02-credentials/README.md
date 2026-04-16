# Credential Management

Hoe COCREATORS provider credentials (API keys + OAuth tokens) opslaat, encrypt, roteert en refresht. Dit is de beveiligingslaag onder de provider routing.

## Files in deze laag

| File | Regels | Verantwoordelijkheid | Document |
|---|---|---|---|
| `app/src/lib/encryption.ts` | 51 | AES-256-GCM encrypt/decrypt | `encryption.md` |
| `app/prisma/schema.prisma` | regels 545-576 | `ProviderConnection` Prisma model | `provider-connection.md` |
| `app/src/lib/providers/auth-profiles.ts` | 223 | Cooldown + rotation + OAuth refresh | zie `../01-provider-layer/auth-profiles.md` |
| `app/src/app/api/auth/provider/[provider]/authorize/route.ts` | ? | OAuth authorize flow start | `oauth-flows.md` |
| `app/src/app/api/auth/provider/[provider]/callback/route.ts` | ? | OAuth callback + token exchange | `oauth-flows.md` |
| `app/src/app/api/auth/provider/[provider]/oauth-start/route.ts` | ? | pi-ai OpenAI device flow | `oauth-flows.md` |
| `app/src/app/api/auth/provider/apikey/route.ts` | ? | Manual API key input | `oauth-flows.md` |
| `app/src/app/api/auth/provider/connections/route.ts` | ? | List connected providers (user) | `oauth-flows.md` |
| `app/src/app/api/auth/provider/connections/[id]/refresh/route.ts` | ? | Force token refresh | `oauth-flows.md` |
| `cocreatie-cli/server.js` | 38-51 | **Dubbele** decrypt implementatie | `encryption.md` |

## De levenscyclus van een credential

```
1. USER CONNECT
   ├─ OAuth flow: /api/auth/provider/[provider]/authorize
   │   → browser redirect naar provider
   │   → user approves
   │   → provider redirect /api/auth/provider/[provider]/callback?code=...
   │   → route tradt code voor access_token + refresh_token
   │   → encrypt() tokens
   │   → INSERT ProviderConnection
   │
   └─ API key flow: /api/auth/provider/apikey
       → user plakt key in UI
       → validateApiKey(provider, key) checkt keyPrefix
       → encrypt(key)
       → INSERT ProviderConnection

2. USER CHAT
   └─ resolveProviderCredentialOrder(userId, provider)
       → SELECT * FROM ProviderConnection WHERE user+provider+active
       → partition in eligible + cooldown
       → sort (oauth > token > api_key, dan lastUsed oldest first)
       → return credentials

3. STREAM CALL
   ├─ getDecryptedCredential(credentialId)
   │   ├─ if OAuth + > 5min until expiry: decrypt and return
   │   ├─ if OAuth + < 5min until expiry: refreshOAuthToken() first
   │   │   → POST to provider tokenUrl with refresh_token grant
   │   │   → UPDATE ProviderConnection with new tokens
   │   │   → return new access token
   │   └─ if API key: decrypt and return
   │
   ├─ createAISDKModel() / createOpenAI() with decrypted apiKey
   └─ streamText()

4. SUCCESS
   └─ markCredentialSuccess(credentialId)
       → UPDATE errorCount=0, lastError=null, cooldownUntil=null, lastUsed=now

5. FAILURE
   └─ markCredentialError(credentialId, error)
       → UPDATE errorCount++, lastError=error, cooldownUntil=now + backoff
       → backoff = min(1000 * 2^(errorCount-1), 60000) ms

6. USER DISCONNECT
   └─ DELETE /api/auth/provider/connections/[id]
       → DELETE ProviderConnection
```

## Twee decrypt implementaties

**Web app**: `app/src/lib/encryption.ts` — gebruikt door Next.js API routes, Prisma acties, auth-profiles.

**Daemon**: `cocreatie-cli/server.js:38-51` — eigen inline implementatie. Zelfde algoritme, zelfde key derivation (`NEXTAUTH_SECRET` + `cocreators-static-salt-v1`), maar **verdubbelde code**. Als er een bug wordt gefixt in één moet de andere mee — wat regelmatig fout gaat.

Zie `encryption.md` voor de precieze implementatie details en de vergelijking tussen beide.

## Key insight: waar leeft de master secret

```
NEXTAUTH_SECRET
  ↓
scryptSync(secret, "cocreators-static-salt-v1", 32)
  ↓
AES-256-GCM key (32 bytes)
  ↓
Gebruikt door zowel:
  - web app (encryption.ts)
  - daemon (server.js)
```

**Gevolg**: als je `NEXTAUTH_SECRET` wisselt, worden **alle bestaande credentials onleesbaar**. Iedereen moet opnieuw OAuth-en of API keys opnieuw invoeren. Dit is een harde coupling tussen auth secret en credential storage.

Ook: als de daemon op een andere machine draait dan de web app (bv. Docker sidecar) moet hij dezelfde `NEXTAUTH_SECRET` hebben. Dit staat in `ecosystem.config.js:37`:

```javascript
env: {
  NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET || 'cocreators-dev-secret-change-in-production',
  ...
}
```

Default value is `'cocreators-dev-secret-change-in-production'` wat in prod altijd overschreven moet worden.

## Waar het schema van de `ProviderConnection` rij leeft

```
User typt in UI "verbind Anthropic met key sk-ant-xxx"
  ↓
POST /api/auth/provider/apikey { provider: 'anthropic', key: 'sk-ant-xxx' }
  ↓
validateApiKey('anthropic', 'sk-ant-xxx') → true (matches "sk-ant-" prefix)
  ↓
encrypt('sk-ant-xxx') → "iv_hex:tag_hex:ciphertext_hex"
  ↓
prisma.providerConnection.create({
  userId,
  provider: 'anthropic',
  authType: 'api_key',
  accessToken: encrypted,
  profileId: 'anthropic:default',
  priority: 0,
  isActive: true,
})
```

Hierna heeft de user een rij in `ProviderConnection` en kan `getModelForUser` de Anthropic chain gebruiken.

## Cross-references

- Encryption details: `encryption.md`
- Prisma schema: `provider-connection.md`
- Cooldown systeem: `cooldown-system.md`
- OAuth flows per provider: `oauth-flows.md`
- Rotation logic (gedeeld met provider layer): `../01-provider-layer/auth-profiles.md`
