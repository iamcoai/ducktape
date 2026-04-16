# Encryption — `lib/encryption.ts`

51 regels code. AES-256-GCM symmetric encryption voor `ProviderConnection.accessToken` + `ProviderConnection.refreshToken`. Zelfde algoritme op twee plekken geïmplementeerd (web + daemon).

## Web implementatie

`app/src/lib/encryption.ts` volledig:

```typescript
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'crypto'

const ALGORITHM = 'aes-256-gcm'
const KEY_LENGTH = 32
const IV_LENGTH = 16

function getEncryptionKey(): Buffer {
  const secret = process.env.NEXTAUTH_SECRET || 'cocreators-default-encryption-key'
  const salt = Buffer.from('cocreators-static-salt-v1')
  return scryptSync(secret, salt, KEY_LENGTH)
}

export function encrypt(plaintext: string): string {
  const key = getEncryptionKey()
  const iv = randomBytes(IV_LENGTH)
  const cipher = createCipheriv(ALGORITHM, key, iv)
  
  let encrypted = cipher.update(plaintext, 'utf8', 'hex')
  encrypted += cipher.final('hex')
  const tag = cipher.getAuthTag()
  
  // Format: iv:tag:encrypted (all hex)
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted}`
}

export function decrypt(ciphertext: string): string {
  const key = getEncryptionKey()
  const parts = ciphertext.split(':')
  
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted format')
  }
  
  const iv = Buffer.from(parts[0], 'hex')
  const tag = Buffer.from(parts[1], 'hex')
  const encrypted = parts[2]
  
  const decipher = createDecipheriv(ALGORITHM, key, iv)
  decipher.setAuthTag(tag)
  
  let decrypted = decipher.update(encrypted, 'hex', 'utf8')
  decrypted += decipher.final('utf8')
  
  return decrypted
}

export function maskApiKey(key: string): string {
  if (key.length <= 8) return '••••••••'
  return key.slice(0, 6) + '••••••••' + key.slice(-4)
}
```

## Key derivation

```typescript
const secret = process.env.NEXTAUTH_SECRET || 'cocreators-default-encryption-key'
const salt = Buffer.from('cocreators-static-salt-v1')
return scryptSync(secret, salt, KEY_LENGTH)
```

**Inputs**:
- **Secret**: `NEXTAUTH_SECRET` env var, OR fallback `'cocreators-default-encryption-key'`. Deze env var wordt gegenereerd door `installer.sh:154` als random 32-byte hex string.
- **Salt**: statisch `'cocreators-static-salt-v1'`. Niet random per installation.
- **scryptSync**: Node.js built-in KDF (scrypt). Standaard parameters, 32-byte output.

**Zwakheid van de static salt**: de salt is hetzelfde in elke COCREATORS installatie. Dit betekent dat twee COCREATORS installaties met dezelfde `NEXTAUTH_SECRET` dezelfde encryption key hebben. In de praktijk geen probleem (elke installation heeft een andere secret), maar een random per-install salt zou betere isolation geven.

**Belangrijke caveat**: als de gebruiker vergeet `NEXTAUTH_SECRET` in te stellen, wordt de fallback `'cocreators-default-encryption-key'` gebruikt. Dit is de string uit de broncode — iedereen met toegang tot de codebase weet de key. In production **moet** deze env var gezet zijn via `installer.sh` of handmatig.

## Encrypt flow

```typescript
export function encrypt(plaintext: string): string {
  const key = getEncryptionKey()
  const iv = randomBytes(IV_LENGTH)  // 16 bytes random IV per encryption
  const cipher = createCipheriv(ALGORITHM, key, iv)
  
  let encrypted = cipher.update(plaintext, 'utf8', 'hex')
  encrypted += cipher.final('hex')
  const tag = cipher.getAuthTag()  // 16 bytes GCM auth tag
  
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted}`
}
```

**Output format**: `iv_hex:tag_hex:ciphertext_hex`. Drie delen, gescheiden door `:`.

Voorbeeld voor een API key `"sk-ant-api03-xyz"`:
```
3f9a...b2 : 9c41...8d : 7fde3a2b8c...
```
Waar `iv` 32 hex chars is (16 bytes), `tag` 32 hex chars is (16 bytes GCM tag), en `ciphertext` variable length is.

**IV is per encryption uniek** (random), dus dezelfde plaintext encrypt twee keer geeft verschillende ciphertexts. Dit is correct voor AES-GCM.

**Auth tag** is verplicht voor GCM — het detecteert tampering. Bij decrypt wordt de tag gezet met `setAuthTag()` en `decipher.final()` throwt als de tag niet matcht.

## Decrypt flow

```typescript
export function decrypt(ciphertext: string): string {
  const key = getEncryptionKey()
  const parts = ciphertext.split(':')
  
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted format')
  }
  
  const iv = Buffer.from(parts[0], 'hex')
  const tag = Buffer.from(parts[1], 'hex')
  const encrypted = parts[2]
  
  const decipher = createDecipheriv(ALGORITHM, key, iv)
  decipher.setAuthTag(tag)
  
  let decrypted = decipher.update(encrypted, 'hex', 'utf8')
  decrypted += decipher.final('utf8')
  
  return decrypted
}
```

**Error cases**:
- Verkeerd format (niet 3 delen) → throws `"Invalid encrypted format"`
- Verkeerde key (NEXTAUTH_SECRET veranderd) → `decipher.final()` throwt GCM auth tag mismatch
- Corrupted ciphertext → idem

De caller moet deze errors handlen. In de praktijk wordt een failed decrypt gezien als "credential kapot, onbruikbaar" — de caller skipt naar de volgende credential.

## `maskApiKey()` helper

```typescript
export function maskApiKey(key: string): string {
  if (key.length <= 8) return '••••••••'
  return key.slice(0, 6) + '••••••••' + key.slice(-4)
}
```

Voor UI weergave: toont eerste 6 chars + `••••••••` + laatste 4 chars. Voor korte keys (≤8): alleen `••••••••`.

Voorbeelden:
- `"sk-ant-api03-abcdef..."` → `"sk-ant••••••••cdef"`
- `"xyz12"` → `"••••••••"`

Gebruikt in `api/admin/providers/connections/route.ts:30` voor het weergeven van credential previews in de admin UI zonder de echte key te onthullen.

## Daemon duplicaat implementatie

`cocreatie-cli/server.js:38-51`:

```javascript
function decrypt(ciphertext) {
  const secret = process.env.NEXTAUTH_SECRET || 'cocreators-dev-secret-change-in-production'
  const salt = Buffer.from('cocreators-static-salt-v1')
  const key = crypto.scryptSync(secret, salt, 32)
  const parts = ciphertext.split(':')
  if (parts.length !== 3) return null
  const iv = Buffer.from(parts[0], 'hex')
  const tag = Buffer.from(parts[1], 'hex')
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv)
  decipher.setAuthTag(tag)
  let d = decipher.update(parts[2], 'hex', 'utf8')
  d += decipher.final('utf8')
  return d
}
```

**Verschillen met de web implementatie**:

| Aspect | `lib/encryption.ts` | `cocreatie-cli/server.js:38-51` |
|---|---|---|
| Functie signature | TypeScript typed | Plain JavaScript |
| Fallback secret | `'cocreators-default-encryption-key'` | `'cocreators-dev-secret-change-in-production'` ← **verschilt** |
| Error handling | `throw new Error('Invalid encrypted format')` | `return null` ← stilzwijgend |
| Encrypt functie | ✅ aanwezig | ❌ alleen decrypt |
| maskApiKey | ✅ | ❌ |

**Kritieke bug potentie**: de twee fallback secrets zijn verschillend. In development, als `NEXTAUTH_SECRET` niet gezet is:
- Web app gebruikt `'cocreators-default-encryption-key'`
- Daemon gebruikt `'cocreators-dev-secret-change-in-production'`

Dit betekent dat in development zonder expliciete `NEXTAUTH_SECRET`, de web app en daemon **verschillende keys** genereren en elkaars credentials niet kunnen decrypten. Dit is een latente bug die alleen wordt verborgen doordat `ecosystem.config.js` en `installer.sh` de env var altijd zetten in de configured flows.

Zie `ecosystem.config.js:37` die de fallback pass-through doet:
```javascript
NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET || 'cocreators-dev-secret-change-in-production'
```
Deze fallback op daemon-niveau matches de daemon's eigen fallback, maar wederom niet de web app's fallback (`'cocreators-default-encryption-key'` in `lib/encryption.ts:8`).

## Audit observaties

1. **Static salt**: per-install random salt zou beter zijn, maar complexer (moet in DB/config gepersistent worden).

2. **Twee implementaties**: consolideren zou een clean refactor zijn. Opties:
   - (a) Daemon imports vanuit `app/src/lib/encryption.ts` (vereist shared build)
   - (b) Extract naar een `@cocreators/encryption` shared package (NPM workspace)
   - (c) Daemon ruggengraat verhuizen naar Next.js API route (de vision uit `11-vision/`)

3. **Inconsistente fallback secrets**: bug latent, zou moeten synchroniseren naar één enkele fallback of beter: error out als secret niet gezet.

4. **Geen key rotation support**: als je de encryption key wilt roteren (nieuwe NEXTAUTH_SECRET), zijn alle bestaande credentials onbruikbaar. Je moet alle credentials opnieuw aanmaken.

5. **Geen key versioning in ciphertext**: je weet niet welk key versie is gebruikt. Dus key rotation vereist een bulk re-encrypt, niet incrementeel.

6. **`maskApiKey` is alleen cosmetic**: voor echte security zou je de key nooit naar de client moeten sturen, zelfs niet masked. De masked version is alleen voor admin display.

## File:line reference

| Functie | File:line |
|---|---|
| `encrypt` | `lib/encryption.ts:13-24` |
| `decrypt` | `lib/encryption.ts:26-45` |
| `maskApiKey` | `lib/encryption.ts:47-50` |
| `getEncryptionKey` | `lib/encryption.ts:7-11` |
| Algoritme constanten | `lib/encryption.ts:3-5` |
| Daemon decrypt duplicaat | `cocreatie-cli/server.js:38-51` |
| NEXTAUTH_SECRET env setup | `installer.sh:154` |
| PM2 env pass-through | `ecosystem.config.js:37` |

## Gebruikers

Callers van `encrypt()` / `decrypt()` / `maskApiKey()`:

```
$ grep -r "from '@/lib/encryption'" app/src/
```

Typische callers:
- `lib/providers/auth-profiles.ts` — decrypt voor credential resolution + refreshOAuthToken
- `api/auth/provider/apikey/route.ts` — encrypt bij manual key input
- `api/auth/provider/[provider]/callback/route.ts` — encrypt bij OAuth callback
- `api/admin/providers/connections/route.ts:30` — maskApiKey voor weergave
- `api/admin/openrouter/key/route.ts` — encrypt admin OpenRouter key naar AppSettings
