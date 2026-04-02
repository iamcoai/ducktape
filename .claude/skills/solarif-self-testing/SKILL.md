---
name: solarif-self-testing
description: Hoe je zelf SOLARIF features test zonder Playwright of de gebruiker — via directe Socket.IO clients, curl met auth, DB queries, en daemon log reading. Gebruik deze skill NA elke code wijziging om zelf te verifiëren dat het werkt. Vraag NOOIT de gebruiker om te testen als je het zelf kunt.
---

# SOLARIF Self-Testing

Je hebt directe toegang tot alles — database, daemon, API endpoints, Socket.IO. Gebruik dit om zelf te testen. Vraag de gebruiker NIET om te testen tenzij het een visueel/UI probleem is dat je niet via data kunt verifiëren.

## Testmethodes per Component

### 1. Admin Chat (Socket.IO daemon op port 18800)

**Health check:**
```bash
curl -s http://localhost:18800/api/cocreatie/health
```

**Volledig gesprek testen via Socket.IO client:**
```javascript
// In app/ directory: node --input-type=module -e "
import { io } from 'socket.io-client';

const s = io('http://localhost:18800', { auth: { source: 'test' } });
const textChunks = [];

s.on('connect', () => {
  s.emit('message', { content: 'JOUW TEST BERICHT', chatId: 'test-1' });
});

s.on('text', (d) => textChunks.push(d.content));
s.on('tool_use', (d) => console.log('[tool]', d.name, JSON.stringify(d.input)));
s.on('tool_result', (d) => console.log('[result]', d.tool_use_id, d.result?.slice(0, 200)));
s.on('done', () => {
  console.log('[response]', textChunks.join(''));
  console.log('[stats] text_events=' + textChunks.length);
  s.disconnect(); process.exit(0);
});
s.on('error', (d) => { console.log('[ERROR]', d.error); s.disconnect(); process.exit(1); });
setTimeout(() => { console.log('[TIMEOUT]'); process.exit(1); }, 30000);
"
```

**Verifieer geen dubbele berichten (render simulatie):**
```javascript
// Simuleer exact wat de React component doet
let bufferRef = null;
let messages = [];

s.on('text', (d) => { bufferRef = (bufferRef ?? '') + d.content; });
s.on('done', () => {
  const text = bufferRef;
  bufferRef = null;  // null FIRST
  if (text) messages.push({ role: 'assistant', content: text });

  const wouldShowBuffer = bufferRef !== null;
  const msgCount = messages.filter(m => m.role === 'assistant').length;
  console.log('DUPLICATE?', wouldShowBuffer && msgCount > 0 ? 'BUG!' : 'CORRECT');
});
```

**Daemon logs lezen:**
```bash
tail -30 /tmp/cocreatie-daemon.log
```

### 2. AI Chat (HTTP streaming op /api/chat/[id]/stream)

**Login + sessie ophalen + stream testen:**
```bash
# Login
CSRF=$(curl -s -c /tmp/sf.txt http://localhost:3000/api/auth/csrf | node -e "process.stdin.on('data',d=>console.log(JSON.parse(d).csrfToken))")
curl -s -b /tmp/sf.txt -c /tmp/sf.txt -X POST http://localhost:3000/api/auth/callback/credentials \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "email=admin%40solarif.ai&password=admin123&csrfToken=$CSRF" -L -o /dev/null

# Stream test
curl -s -b /tmp/sf.txt \
  -X POST "http://localhost:3000/api/chat/SESSION_ID/stream" \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"zeg hoi"}],"model":"openai/gpt-4o"}' \
  --max-time 30
```

**Verwacht format (Vercel AI data stream):**
```
0:"Hoi"
0:"!"
d:{"finishReason":"stop","usage":{"promptTokens":18,"completionTokens":6}}
```

### 3. Database Queries

**Provider connections checken:**
```bash
npx tsx -e "
const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
p.providerConnection.findMany({ select: { provider: true, profileId: true, authType: true, isActive: true, lastError: true } })
  .then(c => { console.log(JSON.stringify(c, null, 2)); p.\$disconnect(); });
"
```

**Chat berichten checken:**
```bash
npx tsx -e "
const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
p.message.findMany({ orderBy: { createdAt: 'desc' }, take: 5, select: { role: true, content: true, model: true, createdAt: true } })
  .then(m => { console.log(JSON.stringify(m, null, 2)); p.\$disconnect(); });
"
```

**Users checken:**
```bash
npx tsx -e "
const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
p.user.findMany({ select: { email: true, role: true, id: true } })
  .then(u => { console.log(JSON.stringify(u)); p.\$disconnect(); });
"
```

### 4. API Endpoints (zonder auth)

```bash
# Models API
curl -s -b /tmp/sf.txt http://localhost:3000/api/models | head -c 500

# Provider registry
curl -s -b /tmp/sf.txt http://localhost:3000/api/admin/providers | head -c 500

# Provider connections health
curl -s -b /tmp/sf.txt http://localhost:3000/api/admin/providers/connections | head -c 500
```

### 5. TypeScript + Build

```bash
# Type check (snel)
npx tsc --noEmit 2>&1 | grep "error TS" | head -10

# Full build (langzamer maar definitief)
npm run build 2>&1 | tail -15
```

### 6. Server Logs

```bash
# Next.js dev server
tail -20 /tmp/solarif-dev.log

# Admin Chat daemon
tail -20 /tmp/cocreatie-daemon.log

# Zoek naar errors
grep -E "error|Error|500|FAIL" /tmp/solarif-dev.log | tail -10
grep -E "error|Error|FAIL" /tmp/cocreatie-daemon.log | tail -10
```

## Testflow na Code Wijziging

1. **TypeScript check**: `npx tsc --noEmit` — 0 errors
2. **Component-specifieke test**: gebruik de juiste methode hierboven
3. **Verifieer in logs**: geen errors in server/daemon logs
4. **DB check** (indien relevant): verifieer data correct opgeslagen
5. **Pas bij succes**: update skill docs als de architectuur veranderd is

## Wanneer WEL de gebruiker vragen

- Visuele/UI problemen (layout, kleuren, animaties)
- Interactie flows die meerdere pagina's omvatten
- OAuth redirect flows (browser nodig)
- Mobile responsive testing
