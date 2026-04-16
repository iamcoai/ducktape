# Chat Streaming Debug — 12-13 april 2026

## Het Probleem
AI medewerkers in de chat tonen een lege chat bubble (avatar + naam zichtbaar, maar GEEN tekst). De bubble verschijnt en blijft leeg, of flasht kort en verdwijnt.

## Root Cause (OPGELOST in dit gesprek)
De client stuurde een **stale userId** via Socket.IO naar de server. Na een DB reset veranderde de user ID, maar de browser JWT/session bevatte nog de oude ID. De server vertrouwde die blind → `getModelForUser(staleId)` vond geen `ProviderConnection` → Anthropic API key niet gevonden → 401 Missing Authentication → LLM call faalt → lege response → lege bubble.

## Alle Fixes Die We Hebben Gedaan

### Fix 1: Server vertrouwt NIET meer de client userId
**File: `app/src/lib/socket/server.ts`**
- `chat:join` handler (rond regel 172): haalt userId uit `socket.data.authenticatedUserId` (gezet door auth middleware), NIET uit `payload.userId`
- `chat:message` handler (rond regel 301): zelfde — `socket.data.authenticatedUserId`, niet payload
- Check of er een `authenticatedUserId` op de socket zit. Zo niet → check of er een auth middleware is die dit zet. Als dat mist, is DAT de bug.

### Fix 2: loadUserContext graceful fallback
**File: `app/src/lib/soul/assemble.ts`** (rond regel 119)
- Was: `throw new Error('No User found')` → crashte hele turn executor
- Nu: `console.warn()` + return default context → chat blijft werken

### Fix 3: CoCeoOverlay hydration mismatch
**File: `app/src/components/co-ceo/CoCeoOverlay.tsx`**
- `const [mounted, setMounted] = useState(false)` + `useEffect(() => setMounted(true), [])`
- `if (!mounted) return null` — voorkomt SSR/client mismatch die full tree re-render forceert

### Fix 4: CoCeoProvider POST verwijderd
**File: `app/src/components/co-ceo/CoCeoProvider.tsx`** (rond regel 244)
- Was: `useEffect` die POST naar `/api/chat` deed om overlay session te maken → race condition met chat page POST
- Nu: verwijderd, overlay session wordt door socket `chat:join` handler aangemaakt

### Fix 5: Zustand store userId update
**File: `app/src/lib/stores/chat-socket.ts`** (rond regel 89, in `init()`)
- Toegevoegd: `if (prev.userId !== userId) set({ userId })` VOOR de early return check
- Zorgt dat userId altijd bijgewerkt wordt, ook bij same-session reconnect

### Fix 6: Chat session page — wacht op NextAuth
**File: `app/src/app/chat/[sessionId]/page.tsx`** (rond regel 109)
- Was: `useEffect` met `session?.user?.id` als dependency → runde 2x (undefined → real ID)
- Nu: `if (!userId) return` guard → socket init pas na NextAuth resolved

## Als Het Probleem TERUGKOMT — Debug Checklist

1. **Check server log**: `tail -30 /tmp/cocreators-server.log | grep -E "userId|401|Missing|error|soul"`
   - Zie je `Missing Authentication header`? → userId is fout of ProviderConnection mist
   - Zie je `No User found`? → stale userId
   - Zie je `Foreign key constraint`? → overlay probeert sessie aan te maken met stale userId

2. **Check welke userId de server krijgt**: zoek naar `[socket] chat:message — userId=`
   - Moet `cmnhn97lb000048ok8pr4gjhc` zijn (of de huidige user ID)
   - Als het iets anders is → de auth middleware zet `authenticatedUserId` niet goed

3. **Check of ProviderConnection bestaat voor die userId**:
   ```sql
   sqlite3 app/prisma/dev.db "SELECT provider, userId, isActive FROM ProviderConnection;"
   ```

4. **Check of `socket.data.authenticatedUserId` gezet wordt**: zoek in `server.ts` naar waar de socket auth middleware de userId zet. Dit moet VOOR de `chat:join` handler gebeuren.

5. **Check de turn executor output**: `tail -50 /tmp/cocreators-server.log | grep "turn complete"`
   - `errors=0` maar lege content? → LLM call faalde silent (401/403)
   - `errors=1`? → check de error message erboven

## Gerelateerde Bestanden (lees deze als je debugt)

| File | Wat het doet |
|------|-------------|
| `app/src/lib/socket/server.ts` | Socket handlers: chat:join, chat:message, overlay branch, team chat branch |
| `app/src/lib/soul/turn-executor.ts` | Streamt character responses, handoff, anti-flicker (messageId invariant) |
| `app/src/lib/soul/assemble.ts` | Bouwt system prompt: soul template + user context + company context + platform capabilities |
| `app/src/lib/stores/chat-socket.ts` | Client-side Zustand store: socket init, sendMessage, streaming state |
| `app/src/app/chat/[sessionId]/page.tsx` | Chat session UI: useEffect voor socket init, message rendering |
| `app/src/lib/provider-routing.ts` | `getModelForUser(userId, modelId)` — zoekt ProviderConnection voor de userId |
| `app/src/lib/co-ceo/function-layer.ts` | `<tool_call>` parsing + execution (5+ functies) |
| `app/src/components/co-ceo/CoCeoProvider.tsx` | Co-CEO context + overlay socket connectie |
| `app/src/components/co-ceo/CoCeoOverlay.tsx` | Overlay panel UI |

## Anti-Flicker Invariant (NOOIT breken)
In `turn-executor.ts`: `messageId = genMessageId()` wordt doorgegeven aan ZOWEL de streaming chunks als `prisma.message.create({ data: { id: messageId } })`. Als deze IDs niet matchen → avatar flasht en verdwijnt. Comment in de code: "CRITICAL: reuse messageId so streamingMessage.id === saved.id."
