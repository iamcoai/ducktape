# 09 — Self-Hosting

## Quick Start

```bash
# One-command install (clones repo, starts Docker, installs CLI)
curl -fsSL https://raw.githubusercontent.com/multica-ai/multica/main/scripts/install.sh | bash -s -- --local
```

Of manueel:
```bash
git clone https://github.com/multica-ai/multica.git && cd multica
make selfhost    # Genereert .env, start Docker Compose
# Open http://localhost:3000, login met code 888888
brew install multica-ai/tap/multica
multica setup --local
```

## Docker Compose Stack

```yaml
# docker-compose.selfhost.yml
services:
  postgres:
    image: pgvector/pgvector:pg17
    healthcheck: pg_isready
    volume: pgdata

  backend:
    build: . (Dockerfile)
    depends_on: postgres (healthy)
    ports: 8080:8080
    # Runs: migrate up → server start

  frontend:
    build: . (Dockerfile.web)
    depends_on: backend
    ports: 3000:3000
    # REMOTE_API_URL=http://backend:8080
```

## Environment Variables

### Verplicht
| Var | Description | Default |
|-----|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | `postgres://multica:multica@localhost:5432/multica` |
| `JWT_SECRET` | HMAC signing key | **MOET GEWIJZIGD** (make selfhost genereert random) |
| `FRONTEND_ORIGIN` | Frontend URL voor CORS | `http://localhost:3000` |

### Email (Resend)
| Var | Description |
|-----|-------------|
| `RESEND_API_KEY` | Resend API key |
| `RESEND_FROM_EMAIL` | Sender email |

Zonder Resend config werkt master code `888888` voor development.

### Google OAuth (optioneel)
| Var | Description |
|-----|-------------|
| `GOOGLE_CLIENT_ID` | OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | OAuth secret |
| `GOOGLE_REDIRECT_URI` | Callback URL |

### File Storage

**S3 (production):**
| Var | Description |
|-----|-------------|
| `S3_BUCKET` | Bucket naam |
| `S3_REGION` | AWS regio |
| `S3_ACCESS_KEY_ID` | AWS key |
| `S3_SECRET_ACCESS_KEY` | AWS secret |
| `S3_ENDPOINT_URL` | Custom endpoint (MinIO) |

**CloudFront CDN:**
| Var | Description |
|-----|-------------|
| `CLOUDFRONT_DOMAIN` | CDN domein |
| `CLOUDFRONT_KEY_PAIR_ID` | Key pair ID |
| `CLOUDFRONT_PRIVATE_KEY` | RSA private key (base64) |

**Lokaal (development fallback):**
| Var | Default |
|-----|---------|
| `LOCAL_UPLOAD_DIR` | `./data/uploads` |
| `LOCAL_UPLOAD_BASE_URL` | Server URL |

### Other
| Var | Description | Default |
|-----|-------------|---------|
| `APP_ENV` | Environment | `development` |
| `PORT` | Backend port | 8080 |
| `CORS_ALLOWED_ORIGINS` | Comma-separated origins | localhost:3000,5173,5174 |
| `COOKIE_DOMAIN` | Cookie domain scope | (leeg) |

## Reverse Proxy

WebSocket upgrade vereist voor `/ws` pad.

### Caddy (aanbevolen)
```
multica.example.com {
    reverse_proxy localhost:3000
}
api.multica.example.com {
    reverse_proxy localhost:8080
}
```

### Nginx
```nginx
location /ws {
    proxy_pass http://localhost:8080;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
}
location /api/ {
    proxy_pass http://localhost:8080;
}
location / {
    proxy_pass http://localhost:3000;
}
```

## Health Check

```bash
curl http://localhost:8080/health
# {"status":"ok"}
```

## Manual Setup (zonder Docker)

1. PostgreSQL 17 met pgvector installeren
2. `cd server && go build -o bin/ ./cmd/...`
3. `bin/migrate up`
4. `bin/server` (port 8080)
5. `cd apps/web && pnpm install && pnpm build`
6. `REMOTE_API_URL=http://localhost:8080 node .next/standalone/server.js` (port 3000)
