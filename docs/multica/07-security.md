# 07 — Security Model

## Authentication

### Token Types

| Type | Prefix | Format | Opslag | Levensduur |
|------|--------|--------|--------|-----------|
| JWT | `ey...` | HMAC-SHA256 | Cookie `multica_auth` of Bearer header | 30 dagen |
| PAT | `mul_` | 4 prefix + 40 hex | SHA-256 hash in DB | Optioneel expiry |
| Daemon Token | `mdt_` | 4 prefix + 40 hex | SHA-256 hash in DB | Heeft expiry |

PAT en daemon tokens worden NOOIT in plaintext opgeslagen — alleen SHA-256 hashes.

### Login Flow: Email Code
1. `POST /auth/send-code` — stuurt 6-digit code via Resend email
   - Rate limit: max 1 code per 10 seconden per email (DB timestamp check)
   - Code verloopt na 10 minuten
2. `POST /auth/verify-code` — valideert code
   - `crypto/subtle.ConstantTimeCompare` (timing-safe)
   - Tracked failed attempts
   - **Master code `888888`** werkt in ALLE non-production omgevingen
3. Op succes: find-or-create user, ensure workspace, issue JWT, set cookies

### Login Flow: Google OAuth
`POST /auth/google` accepteert authorization code, wisselt voor tokens, fetcht user info.

### Cookie Setup
| Cookie | HttpOnly | SameSite | Secure | Purpose |
|--------|----------|----------|--------|---------|
| `multica_auth` | Ja | Strict | Alleen prod/staging | JWT token |
| `multica_csrf` | Nee (JS leesbaar) | Strict | Alleen prod/staging | CSRF bescherming |
| `CloudFront-*` (3x) | Ja | None | Ja | CDN signed cookies |

### CSRF Bescherming
CSRF token = `hex(nonce) + "." + hex(HMAC-SHA256(nonce, authToken))`

Cryptografisch gebonden aan het auth token via HMAC — een aanvaller die cookies kan schrijven op een subdomain kan GEEN geldig CSRF token vervalsen zonder het auth token te kennen. Verplicht voor alle state-changing requests (POST/PUT/PATCH/DELETE) van cookie-auth.

Bearer tokens skippen CSRF (worden niet automatisch door de browser meegestuurd).

## Authorization

### Workspace-Level Access
- Workspace ID via `X-Workspace-ID` header of `?workspace_id=` query param
- Membership validated via `member` tabel lookup
- 3 rollen: `owner` > `admin` > `member`

### Role Enforcement
| Actie | Vereiste rol |
|-------|-------------|
| Delete workspace | Owner |
| Update workspace, manage members, create agents/skills | Owner of Admin |
| Alle andere workspace data | Any member |
| Update/archive agent | Agent owner of Admin |

### Daemon Authorization
Separate middleware. Workspace isolatie enforcement:
- `requireDaemonWorkspaceAccess(w, r, workspaceID)`
- `requireDaemonRuntimeAccess(w, r, runtimeID)` — lookup runtime, verify workspace match
- `requireDaemonTaskAccess(w, r, taskID)` — lookup task, resolve workspace, verify

Cross-workspace access wordt expliciet getest en geweigerd.

## API Security

### CSP Headers
```
default-src 'self';
script-src 'self';
style-src 'self' 'unsafe-inline';
img-src 'self' https: data:;
connect-src 'self' wss:;
frame-ancestors 'none';
object-src 'none';
base-uri 'self';
form-action 'self'
```

- `frame-ancestors 'none'` voorkomt clickjacking
- `script-src 'self'` voorkomt inline script injection
- `object-src 'none'` blokkeert Flash/Java

### HTML Sanitization
`bluemonday` UGC policy met code-block awareness:
1. Fenced code blocks + inline code spans geextraheerd voor sanitization
2. bluemonday stript `<script>`, `<iframe>`, `<object>`, `<embed>`, `<style>`, `on*` handlers
3. Code blocks hersteld (raw content behouden)
4. `data-href` beperkt tot `^https?://` (blokkeert `javascript:` en `data:` URI's)
5. Links krijgen `rel="nofollow"`

### WebSocket Origin Check
Custom `checkOrigin` functie valideert de `Origin` header tegen de allowed origins lijst. Geweigerde origins worden gelogd als warnings.

### Secret Redaction
11 patronen automatisch gestript uit agent output:
- AWS keys, PEM keys, GitHub/OpenAI/Anthropic/Slack/GitLab tokens
- JWTs, Bearer tokens, connection strings, generic KEY=/SECRET=/PASSWORD= patronen
- Home directory paden (username gemasked)

### Input Validation
- Email addresses: lowercased en trimmed
- Verification codes: timing-safe comparison
- File names: control chars, null bytes, quotes, semicolons, backslashes gestript
- Upload limiet: 100MB

## Agent Security

### Daemon Trust Model
Agents draaien lokaal op de developer machine. Het platform sandboxt agent executie NIET — agents hebben dezelfde filesystem/network access als de lokale user.

De security boundary is op API level:
- Agents kunnen alleen werken aan taken die aan hun runtime zijn toegewezen
- Task results worden geredacted voor opslag/broadcast
- Workspace scope wordt server-side enforced

### Wat Agents WEL Kunnen
- Taken claimen voor hun runtime
- Task progress, completion, failure rapporteren
- Token usage metrics rapporteren
- Task messages submitten (geredacted)
- Workspace repos data lezen

### Wat Agents NIET Kunnen
- Tasks in andere workspaces benaderen
- Runtimes gebruiken die ze niet bezitten
- Workspace membership checks bypassen
- Unredacted content naar de database schrijven
- User management of workspace settings wijzigen

## Bekende Risico's

1. **Geen algemene API rate limiting** — alleen email codes zijn rate limited
2. **Backend Docker container draait als root** (frontend correct als non-root user)
3. **Hardcoded default JWT secret** (`multica-dev-secret-change-in-production`)
4. **Master code 888888 in non-production** — gevaarlijk als `APP_ENV` niet gezet is
5. **Geen JWT revocatie** — gecompromitteerde tokens blijven 30 dagen geldig
6. **Geen request body size limits** in middleware chain (upload handler heeft wel 100MB limiet)
