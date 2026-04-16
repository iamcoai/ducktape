---
name: cocreators-self-testing
description: Hoe je zelf COCREATORS features test zonder Playwright of de gebruiker — via gstack-browse headless Chrome, directe Socket.IO clients, curl met auth, DB queries, frame-by-frame DOM recording, en server log analysis. Gebruik deze skill NA elke code wijziging om zelf te verifiëren dat het werkt. Vraag NOOIT de gebruiker om te testen als je het zelf kunt.
---

# COCREATORS Self-Testing

Je hebt directe toegang tot alles — database, browser via gstack-browse, API endpoints, Socket.IO. Gebruik dit om zelf te testen. Vraag de gebruiker NIET om te testen tenzij het een visueel/UI probleem is dat je niet via data kunt verifiëren.

## Testmethodes per Component

### 1. Soul System + Team Chat (Socket.IO op :3000)

**Soul assembly check (alle 12 characters):**
```bash
cd app && node scripts/test-soul-all-characters.mjs
```
Output: ✅/❌ per character met checks: loaded, noPlaceholders, hasCharName, hasCvSection, hasRole, minLength, companyInjected.

**Parallel sessie isolatie test:**
```bash
cd app && node scripts/test-parallel-sessions.mjs
```
Output: 7 invarianten (both finished, no cross-contamination, correct characters, zero errors, both streamed). Gebruikt twee concurrent Socket.IO clients.

**Single character soul preview (zonder LLM):**
```bash
cd app && node scripts/test-soul-assemble.mjs
```
Output: eerste 1200 chars van de volledige assembled prompt + placeholder check.

**Turn executor via server log:**
```bash
grep "turn complete" app/.gstack/server.log | tail -5
# Verwacht: completed=[character,ids], interrupted=false, errors=0
grep "queued handoff" app/.gstack/server.log | tail -5
# Verwacht: handoff: max → jess (of welke pair dan ook)
```

### 2. gstack-browse: Frontend Chat Test

**Dit is de primaire testmethode voor visuele chat features.** Server moet draaien op :3000.

```bash
B=/Users/christianbleeker/Desktop/cocreators/.claude/skills/gstack-browse/dist/browse

# Login (eenmalig per sessie)
$B goto http://localhost:3000/login
$B fill @e1 "info@co-creatie.ai"
$B fill @e2 "dev-onboard-2026"
$B click @e3
sleep 3

# New session + team selection
$B goto http://localhost:3000/chat
$B click @e28  # "Nieuw gesprek"
sleep 3
$B click @e41  # "Start gesprek met 4 medewerkers" (default team)
```

### 3. Frame-by-Frame DOM Recording (voor render races)

**Dit is de enige manier om 16ms timing bugs op te sporen.** Console.log en screenshots missen ze.

```javascript
// Via gstack-browse $B js:
(function() {
  window.__domLog = [];
  const t0 = performance.now();
  let lastState = '';
  function loop() {
    const msgs = document.querySelectorAll('.group.flex.gap-\\[0\\.75rem\\]').length;
    const visible = Array.from(document.querySelectorAll('img[alt]'))
      .filter(i => i.offsetParent !== null).map(i => i.alt).sort().join(',');
    const state = msgs + '|' + visible;
    if (state !== lastState) {
      lastState = state;
      window.__domLog.push({
        t: Math.round(performance.now() - t0),
        msgs,
        avatars: visible
      });
    }
    requestAnimationFrame(loop);
  }
  loop();
  return 'installed';
})()
```

**Uitlezen na de test:**
```javascript
JSON.stringify(window.__domLog)
```

**Wat je zoekt**: elke frame-entry moet stabiele avatar counts hebben. Een `alexVisible: 0` frame tussen twee `alexVisible: 1` frames = race condition (16ms gap).

### 4. Anti-Flicker Verification Checklist

Na ELKE wijziging aan chat streaming, message rendering, of Socket.IO events:

1. **messageId === saved.id**: check in `turn-executor.ts` dat `id: messageId` wordt meegegeven aan `prisma.message.create`
2. **localTyping cleanup**: check dat de useEffect in `page.tsx` ALLEEN `typingCharacter` als dep heeft, niet `socketMessages.length`
3. **disconnect preserveert sessionId**: check dat `disconnect()` in `chat-socket.ts` NIET `sessionId: null` zet
4. **Frame recorder test**: installeer de DOM recorder hierboven, trigger een chat flow, verifieer geen 0-count frames

### 5. Database Queries

**Handoff attributie checken:**
```bash
sqlite3 app/prisma/dev.db "
  SELECT id, characterId, reason, handoffFromId, length(content) as len
  FROM Message WHERE sessionId='SESSION_ID' AND role='ASSISTANT'
  ORDER BY createdAt;
"
```

**Team membership checken:**
```bash
sqlite3 app/prisma/dev.db "SELECT teamMemberIds FROM ChatSession WHERE id='SESSION_ID';"
```

**Soul user context checken:**
```bash
sqlite3 app/prisma/dev.db "SELECT email, userRole, userGoals FROM User WHERE email='info@co-creatie.ai';"
```

### 6. Server Logs

```bash
# Server log (custom server.ts schrijft hier)
tail -20 app/.gstack/server.log

# Zoek naar specifieke events
grep "soul\|turn complete\|handoff\|interrupted" app/.gstack/server.log | tail -10
grep -iE "error|fail" app/.gstack/server.log | grep -v "errors=0" | tail -10

# Template cache warm check (na server restart)
grep "Template cache" app/.gstack/server.log
# Verwacht: [soul] Template cache warmed: 12/12 characters
```

### 7. TypeScript + Build

```bash
# Type check (snel)
npx tsc --noEmit 2>&1 | grep "error TS" | head -10

# Full build (langzamer maar definitief)
npm run build 2>&1 | tail -15
```

### 8. API Endpoints (met auth via gstack-browse cookies)

```bash
# Models API
curl -s -b /tmp/sf.txt http://localhost:3000/api/models | head -c 500

# Notifications
curl -s -b /tmp/sf.txt http://localhost:3000/api/notifications/unread-count
```

## Testflow na Code Wijziging

1. **Server restart** (als socket/server.ts of soul files gewijzigd): `pkill -f "tsx server.ts" && cd app && nohup npx tsx server.ts > .gstack/server.log 2>&1 &`
2. **Template cache check**: `grep "Template cache" app/.gstack/server.log`
3. **Soul assembly** (als soul/* gewijzigd): `node scripts/test-soul-all-characters.mjs`
4. **Component-specifieke test**: gebruik de juiste methode hierboven
5. **Browser test**: gstack-browse nieuw gesprek → character flow
6. **Frame recorder** (als chat rendering gewijzigd): installeer DOM recorder + verifieer
7. **Server log check**: `grep -iE "error|fail" app/.gstack/server.log | grep -v "errors=0"`
8. **DB check** (indien relevant): verifieer data correct opgeslagen

## Dev Server Login Helper

De gstack-browse browser persistent login state (cookies) tussen calls. Eenmalig inloggen per browse sessie volstaat. Als de browser stopt en herstart, opnieuw inloggen.

```bash
B=/Users/christianbleeker/Desktop/cocreators/.claude/skills/gstack-browse/dist/browse
$B goto http://localhost:3000/login
$B fill @e1 "info@co-creatie.ai"
$B fill @e2 "dev-onboard-2026"
$B click @e3
```

## Wanneer WEL de gebruiker vragen

- Visuele/UI beoordeling (ziet het er goed uit? is het intuïtief?)
- OAuth redirect flows (browser + user interactie nodig)
- Mobile responsive check (echte device/browser nodig)
- UX flow validatie (voelt het goed?)
- Alles wat je niet zelf in de browser kunt testen via gstack-browse
