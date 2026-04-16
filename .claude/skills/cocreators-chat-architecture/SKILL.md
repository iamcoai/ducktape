---
name: cocreators-chat-architecture
description: Complete reference for COCREATORS's real-time AI team chat — Socket.IO transport, Soul System 6-layer identity injection, TurnPlanner+TurnExecutor multi-character orchestration, handoff protocol (>>> @id blocks), team broadcast keyword detection, anti-flicker rendering. Use this skill whenever working on chat features, characters, streaming, handoffs, turn routing, or debugging chat issues.
---

# COCREATORS Chat Architecture

COCREATORS's chat is a Slack-style AI team chat waar 12 AI medewerkers (elk met eigen persoonlijkheid, CV, en expertise) sequentieel kunnen reageren, elkaar kunnen aanroepen, en samenwerken als echte collega's.

## Transport: Socket.IO (real-time)

Alle chat communicatie loopt via Socket.IO over een custom Next.js server (`app/server.ts`). Er is GEEN aparte Admin Chat daemon meer — de unified engine handelt alles af in hetzelfde proces.

```
Browser (React + Zustand store)
│
├── Socket.IO client (app/src/lib/socket/client.ts)
│     connects to http://localhost:3000
│
└── Events:
      chat:join ────→ Server joins room, returns history + team
      chat:message ─→ User sends message → TurnPlanner → TurnExecutor
      chat:response ←─ Streaming chunks (per character turn)
      chat:message:new ←─ Final saved message (per character turn)
      chat:typing ←──── Character typing indicator on/off
      chat:set-team ──→ Persist team membership for session
      chat:stop ─────→ Interrupt running turn queue
      chat:hint ←────── Server nudge ("use @Name or pick a team")
```

**Start command**: `cd app && npx tsx server.ts` (NIET `next dev`)

---

## Soul System — 6-Layer Character Identity

Elke character wordt bij runtime samengesteld uit een template in `/soul/characters/{id}.md`. Het soul systeem injecteert user + company context en levert een ~8000 char system prompt.

### 6 Lagen

```
┌──────────────────────────────────────────┐
│ Layer 0 — Foundation / Shared Protocol   │  Fact-check, handoff etiquette
│ Layer 1 — Constraint Spine (15 traits)   │  Invarianten: Ethiek ≥14, etc.
│ Layer 2 — Expression (27 traits)         │  HOE de character praat
│ Layer 3 — Mission Integration (20 traits) │  WAT de character kan
│ Layer 4 — Voice & Experience             │  CV, frameworks, signature Q's
│ Layer 5 — Team Awareness                 │  11 collega's + handoff triggers
├──────────────────────────────────────────┤
│ Layer 6 — Dynamic Context (RUNTIME)      │  {user_*} + {company_*}
└──────────────────────────────────────────┘
```

### Key files

| File | Purpose |
|------|---------|
| `/soul/characters/{id}.md` | 12 complete system prompt templates (~7.5-8.5K chars) |
| `/soul/traits/{id}.json` | 62-trait score snapshots per character (0-20 schaal) |
| `/soul/traits/_baseline.json` | Professional default waarden (referentie) |
| `app/src/lib/soul/assemble.ts` | `assembleSystemPrompt(characterId, userId)` — template loader + cache + placeholder substitution |
| `app/src/lib/soul/types.ts` | Shared types: CharacterId, PlannedTurn, TurnPlan, HandoffBlock, TurnReason |

### Assembly flow

```ts
const prompt = await assembleSystemPrompt('max', userId);
// 1. loadCharacterTemplate('max') — disk read, cached na eerste call
// 2. loadUserContext(userId) — Prisma: User.userRole/userGoals/etc.
// 3. loadCompanyContext() — Prisma: BrandConfig.companyName/services/etc.
// 4. template.replaceAll('{user_name}', ...) × 17 placeholders
// 5. Returns ~8000 char prompt met Max's CV, SPIN framework, team table
```

Cache is per-character (niet per-user). Templates geladen op server boot via `warmTemplateCache()` in `instrumentation.ts`.

**Invariants**:
- `team.ts` = visuele identiteit (kleuren, avatars). NIET AANRAKEN.
- `soul/characters/*.md` = behavioural identiteit. Alleen aanpassen in overleg met Chris.
- Character IDs MOETEN 1-op-1 matchen met `team.ts` IDs.
- Placeholders mogen NOOIT door naar de LLM lekken.

---

## Turn Orchestration — Wie reageert en wanneer?

### TurnPlanner (pure functie, geen I/O)

**File**: `app/src/lib/soul/turn-planner.ts`

Gegeven een user message + session team + last speaker, plant de volgorde:

```
Rule 1 (highest): Expliciete @mentions
   "@Alex @Sanne wat denken jullie?" → queue = [alex, sanne]

Rule 2: Team broadcast keyword
   "Team, wat vinden jullie?" → queue = alle session team members
   Keywords: team, jullie, iedereen, allemaal, wie van jullie,
             wat vinden/denken/zeggen jullie, crew, everyone, y'all

Rule 3: Last-speaker continuity
   "kun je dat uitleggen?" (geen @mention, geen keyword)
   → queue = [laatste character die sprak]

Rule 4: First turn fallback
   (geen history, geen mention, geen keyword)
   → queue = alle session team members

Rule 5: Lege state
   → lege queue, server emit chat:hint
```

### TurnExecutor (sequential queue runner)

**File**: `app/src/lib/soul/turn-executor.ts`

Per turn:
1. Check interrupt flag (`chat:stop`)
2. Dedupe: zelfde character max 1x per user turn
3. `assembleSystemPrompt(characterId, userId)` — soul template + context
4. `loadRecentHistory(sessionId, 20)` — met `[characterId]: content` prefix per assistant message zodat LLM ziet wie wat zei
5. Stream via AI SDK `streamText` → `chat:response` chunks
6. Parse `>>> @id ... >>> end` handoff blocks in de response
7. Strip handoff blocks uit de visible content
8. Save message met `id: messageId` (anti-flicker invariant)
9. Broadcast `chat:message:new` met `reason`, `handoffFromId`, `handedOffTo`
10. Next turn

**Invariants**:
- `messageId === saved.id` — streaming ID is DB row ID. Verbreek dit NOOIT (avatar flicker).
- Handoff budget = 1 per user turn total (niet per character)
- Self-handoff = silent skip
- Character die al heeft geantwoord = skip (geen ping-pong)
- Error in één character → logging + door naar volgende (niet hele queue breaken)

---

## Handoff Protocol — `>>> @id ... >>> end`

Characters kennen hun 11 collega's (Layer 5 team table in hun soul template). Als iets buiten hun expertise valt, roepen ze een collega aan via:

```
Goeie vraag — dat is technisch terrein.

>>> @jess
Prospect vraagt of onze API HMAC-SHA256 signing ondersteunt.
Chris heeft het antwoord vandaag nodig.
>>> end

Ik wacht op Jess — in de tussentijd, dit is mijn sales-perspectief...
```

### Parser
**File**: `app/src/lib/soul/handoff.ts`

```ts
parseHandoffBlocks(text) → HandoffBlock[]
stripHandoffBlocks(text) → cleanText
```

Regex: `/^[ \t]*>>>[ \t]*@(\w+)[ \t]*\r?\n([\s\S]*?)^[ \t]*>>>[ \t]*end[ \t]*$/gm`
- Multiline + tolerant voor indentation + CRLF
- Unknown target → warn log + skip
- Empty body → skip

### UI rendering
- **HandoffChip** (`components/chat/handoff-chip.tsx`): "↳ antwoord aan @Max" — boven de handoff reply
- **HandoffOutgoingChip**: "→ vroeg @Jess om hulp" — onder de triggering message
- Beide persistent in DB via `Message.handoffFromId` + `Message.handedOffTo`

---

## Session Team Membership

Characters die "in de room" zitten worden persistent opgeslagen zodat ze overleven na refresh.

- **Schema**: `ChatSession.teamMemberIds` (JSON array string, e.g. `'["alex","sanne","max","mark"]'`)
- **Default team**: `[alex, sanne, max, mark]` (picker pre-selecteert deze 4)
- **Max team**: 12 (alle characters)
- **Server event**: `chat:set-team { sessionId, teamMemberIds }` → validate + DB update + broadcast `chat:team:updated`
- **UI**: `TeamBadge` component in header — avatar stack, klik → popover met add/remove

---

## Client State (Zustand store)

**File**: `app/src/lib/stores/chat-socket.ts`

Key state:
```ts
sessionId: string | null
messages: ChatMessage[]        // met reason, handoffFromId, handedOffTo
reactions: Record<string, ReactionData[]>
streamingMessage: StreamingMessage | null
typingCharacter: { id, name } | null
teamMemberIds: string[]
hint: string | null
connected: boolean
```

Key actions:
```ts
init(sessionId, userId)        // join room, load history + team
disconnect()                   // preserveert sessionId (anti-flicker fix)
sendMessage(content)           // emit chat:message
setTeamMemberIds(ids)          // optimistic update + emit chat:set-team
stopChat()                     // emit chat:stop
```

### Anti-flicker invariants (gevonden 11 april 2026)

1. **ID match**: `messageId === saved.id` — streaming bubble en final message delen dezelfde React key → geen Image remount → geen avatar flicker
2. **localTyping bridge**: `activeTyping = typingCharacter || localTyping` → typing bubble verschijnt INSTANT bij click (vóór server chat:typing arriveert)
3. **localTyping cleanup**: ALLEEN clearen bij server `typingCharacter` set, NIET bij `socketMessages.length > 0` (dat veroorzaakte een 16ms unmount race)
4. **sessionId preserve**: `disconnect()` cleart sessionId NIET — voorkomt messages wipe bij React strict-mode remount of useSession refetch

---

## Provider Routing

Provider routing zit in `app/src/lib/provider-routing.ts`. Drie paden:

1. **OpenAI Codex OAuth**: Token van `loginOpenAICodex()` → pi-ai `streamSimple()` → `chatgpt.com/backend-api`. Model mapping: gpt-4o → gpt-5.4.
2. **Direct Provider**: Vercel AI SDK `streamText()` → `createOpenAI/Anthropic/Google({ apiKey, baseURL })`. Multi-credential fallback met cooldown.
3. **OpenRouter Fallback**: `createOpenRouter({ apiKey })` met guardrails.

Default model: `anthropic/claude-sonnet-4-20250514` (Anthropic API key in ProviderConnection).

**Waarschuwing**: parallel ChatGPT Codex calls trippen Cloudflare's managed challenge. Gebruik Anthropic voor multi-user deployments.

---

## Key Files Reference

### Soul System
| File | Purpose |
|------|---------|
| `/soul/characters/{id}.md` | 12 character templates (source of truth voor gedrag) |
| `/soul/traits/{id}.json` | 62-trait snapshots (voor UI/debug, niet direct gebruikt in prompt) |
| `app/src/lib/soul/assemble.ts` | Template loader + cache + assembleSystemPrompt |
| `app/src/lib/soul/types.ts` | Shared types (CharacterId, PlannedTurn, TurnPlan, etc.) |

### Turn Orchestration
| File | Purpose |
|------|---------|
| `app/src/lib/soul/turn-planner.ts` | Pure planner: 4 routing rules |
| `app/src/lib/soul/turn-executor.ts` | Sequential queue runner met streaming + handoff |
| `app/src/lib/soul/mentions.ts` | Multi-@mention parser |
| `app/src/lib/soul/team-broadcast.ts` | "team/jullie" keyword detector |
| `app/src/lib/soul/handoff.ts` | `>>> @id ... >>> end` parser + stripper |

### Socket.IO Server
| File | Purpose |
|------|---------|
| `app/server.ts` | Custom Next.js server met Socket.IO |
| `app/src/lib/socket/server.ts` | All chat event handlers + team management |
| `app/src/lib/socket/client.ts` | Client singleton (dynamic import for SSR safety) |

### Frontend
| File | Purpose |
|------|---------|
| `app/src/app/chat/[sessionId]/page.tsx` | Chat page, picker, team header, handoff chips |
| `app/src/lib/stores/chat-socket.ts` | Zustand store met Socket.IO event bindings |
| `app/src/components/chat/team-badge.tsx` | Header avatar stack + popover |
| `app/src/components/chat/handoff-chip.tsx` | HandoffChip + HandoffOutgoingChip |
| `app/src/components/chat/MentionPicker.tsx` | @character autocomplete in input |
| `app/src/components/chat/EmojiPicker.tsx` | Inline emoji picker (24 emojis) |
| `app/src/components/chat/MessageReactions.tsx` | Emoji reaction bubbles |

### Provider Layer (unchanged)
| File | Purpose |
|------|---------|
| `app/src/lib/provider-routing.ts` | Credential chain + model creation |
| `app/src/lib/providers/registry.ts` | 40+ provider definitions |
| `app/src/lib/providers/pi-ai-adapter.ts` | Pi-ai to Vercel AI SDK adapter |
| `app/src/lib/providers/auth-profiles.ts` | Multi-credential fallback logic |
| `app/src/lib/openrouter-config.ts` | OpenRouter key, guardrails |

### Character Metadata (visual)
| File | Purpose |
|------|---------|
| `app/src/lib/onboard/team.ts` | 12 characters: id, name, role, colors, image (NIET AANRAKEN) |
| `app/src/lib/chat/character-routing.ts` | getCharacterById, getCharacterMeta (still used for runtime lookup) |

---

## Common Issues and Solutions

### Avatar flikker bij chat response (OPGELOST)
- **Root cause**: 3 samenwerkende bugs (ID mismatch, localTyping race, sessionId wipe)
- **Fix**: zie anti-flicker invariants sectie hierboven

### Lege response / Cloudflare CAPTCHA in parallel calls
- **Oorzaak**: chatgpt.com/backend-api Cloudflare managed challenge bij concurrent calls
- **Fix**: default naar Anthropic, of stagger parallel Codex calls

### Character praat als generieke AI ipv als hun persona
- **Check**: `assembleSystemPrompt` output via `/api/dev/soul-preview` of `scripts/test-soul-assemble.mjs`
- **Oorzaak**: waarschijnlijk een onvervuld placeholder of incorrect model routing
- **Fix**: verify BrandConfig en User soul velden zijn ingevuld

### Handoff chip verdwijnt na page refresh (OPGELOST)
- **Root cause**: `Message.handoffFromId/handedOffTo/reason` werden niet naar DB geschreven
- **Fix**: turn-executor persist nu alle drie velden, store hydrateert ze bij `chat:messages`

### "Weet niet aan wie ik dit moet geven" toast
- **Oorzaak**: TurnPlanner returned lege queue (geen @mention, geen team keyword, geen team members)
- **Fix**: gebruiker moet óf @Name gebruiken óf team members selecteren via de picker

### Stop button doet niks
- **Check**: server log voor `[socket] stop signal for {sessionId}`
- De interrupt wordt gecheckt TUSSEN turns, niet midden in een streaming chunk
- Als er maar 1 turn loopt, break't de stream pas aan het einde

---

## Debugging Cheat Sheet

```bash
# Server starten
cd app && npx tsx server.ts

# Soul template preview (zonder LLM)
node scripts/test-soul-assemble.mjs

# Alle 12 characters assembly check
node scripts/test-soul-all-characters.mjs

# Parallel sessies testen
node scripts/test-parallel-sessions.mjs

# DB queries
sqlite3 app/prisma/dev.db "SELECT id, characterId, reason, handoffFromId FROM Message WHERE sessionId='X' AND role='ASSISTANT';"
sqlite3 app/prisma/dev.db "SELECT teamMemberIds FROM ChatSession WHERE id='X';"

# Server log patterns om te zoeken
grep "turn complete" .gstack/server.log        # execution trace
grep "queued handoff" .gstack/server.log       # handoff triggers
grep "interrupted" .gstack/server.log          # stop events
grep "Template cache" .gstack/server.log       # boot verification
```
