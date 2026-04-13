# Session Memory — Soul System + Slack Team Chat

**Datum**: 2026-04-11
**Onderwerp**: Volledige integratie van het `/soul/` 6-laags identity systeem + Slack-achtige team chat met sequentiële multi-character responses + `>>> @id ... >>> end` handoff protocol
**Status**: ✅ **LIVE EN BEWEZEN WERKEND** via gstack-browse

---

## Context

Chris vroeg om de chat dynamisch te maken: meerdere AI medewerkers moeten sequentieel kunnen reageren, elkaar kunnen aanroepen, en voelen als een Slack-teamchat. Voordat we dat bouwden wilde Chris dat we eerst `/soul/` integreerden (de volledige character templates die al klaarstonden maar nooit gebruikt werden). Eén grote geintegreerde implementatie.

PRD geschreven: `docs/superpowers/specs/2026-04-11-soul-team-chat-prd.md` (1233 regels, 15 secties).

Implementatie: autonomous in één sessie terwijl Chris sliep. Systematisch door 8 fases met reflectie per stap.

---

## Repo overzicht (relevant voor deze feature)

### Nieuwe bestanden

```
app/src/lib/soul/
├── types.ts            # CharacterId, UserContext, CompanyContext, PlannedTurn, TurnPlan, HandoffBlock, TurnReason
├── assemble.ts         # loadCharacterTemplate + warmTemplateCache + assembleSystemPrompt + previewAssembledPrompt
├── mentions.ts         # parseAllMentions (multi-mention + dedup + strip)
├── team-broadcast.ts   # isTeamBroadcast (pattern match "team"/"jullie"/etc.)
├── handoff.ts          # parseHandoffBlocks + stripHandoffBlocks (>>> @id ... >>> end)
├── turn-planner.ts     # planTurns (pure function, 4 routing rules)
└── turn-executor.ts    # executeTurns, markSessionInterrupted, clearSessionInterrupt
                        #   runSingleTurn (typing → stream → handoff → save → message:new)

app/src/components/chat/
├── team-badge.tsx      # Header avatar stack + popover voor team management
└── handoff-chip.tsx    # HandoffChip + HandoffOutgoingChip

app/scripts/
├── seed-soul-context.mjs    # Seed user.userRole/userGoals/etc. + BrandConfig.valueProposition
└── test-soul-assemble.mjs   # Quick verification van assembleSystemPrompt output
```

### Gewijzigde bestanden

```
app/prisma/schema.prisma
  - User: +userRole/userLanguage/userGoals/userCommunicationStyle/userNotes/userContextUpdatedAt
  - BrandConfig: +valueProposition
  - ChatSession: +teamMemberIds (JSON array string)

app/src/lib/socket/server.ts
  - COMPLETE REWRITE: removed inline streamCharacterResponse, removed MAX_CHAIN_HOPS
  - chat:message handler now calls TurnPlanner.planTurns + TurnExecutor.executeTurns
  - NEW: chat:set-team handler (persist teamMemberIds)
  - NEW: chat:stop handler (marks session interrupted)
  - chat:join emits teamMemberIds in chat:messages payload
  - reaction handlers unchanged

app/src/lib/stores/chat-socket.ts
  - Added teamMemberIds, hint state
  - Added MessageReason type + handoffFromId/handedOffTo fields on ChatMessage
  - New actions: setTeamMemberIds, stopChat, clearHint
  - New listeners: chat:hint, chat:team:updated, chat:stopped

app/src/app/chat/[sessionId]/page.tsx
  - DEFAULT_TEAM = ['alex', 'sanne', 'max', 'mark']
  - useEffect hydrate selectedChars from teamMemberIds
  - startChatWithSelected now calls setTeamMemberIds + emits multi-@mention greeting
  - Header: added TeamBadge + Stop button (wired to stopChat)
  - Messages: wrapping div with className="contents" + HandoffChip above handoff-replies + HandoffOutgoingChip under triggering message
  - Added hint toast (amber, dismissable)

app/src/instrumentation.ts
  - warmTemplateCache() called on boot (preloads all 12 character.md)
```

### Niet aangeraakt

- `app/src/lib/chat/character-routing.ts` — oude buildCharacterPrompt + parseMention blijven staan als backwards compat (gebruikt door HTTP stream route, emoji reaction handler)
- `app/src/lib/onboard/team.ts` — visuele identiteit, source of truth voor kleuren + avatars
- `/soul/characters/*.md` + `/soul/traits/*.json` — read-only templates

---

## Belangrijkste subsystemen

### 1. Soul Assembly (lib/soul/assemble.ts)

`assembleSystemPrompt(characterId, userId)` is het hart. Flow:
1. `loadCharacterTemplate(id)` — cache hit na eerste call
2. `loadUserContext(userId)` — Prisma query User met soul fields
3. `loadCompanyContext()` — Prisma findFirst BrandConfig (single-tenant)
4. `template.replaceAll({user_*}, ...)` × 17 placeholders

Path resolver probeert 3 kandidaten (env var > `../soul` > `./soul` > `../../soul`) om robuust te werken in dev + prod. Cache is per-process, niet per-user.

### 2. Turn Planner (lib/soul/turn-planner.ts)

Pure functie, 4 rules in volgorde:

```
Rule 1: parseAllMentions → niet-leeg    → alleen die characters
Rule 2: isTeamBroadcast && team ≥ 1     → alle team members
Rule 3: lastSpeakerId aanwezig          → alleen last-speaker
Rule 4: team ≥ 1, eerste turn           → alle team members
Rule 5: niks                            → lege plan (hint toast)
```

### 3. Turn Executor (lib/soul/turn-executor.ts)

Sequential queue runner. Per turn:
1. Check interrupt → break
2. Dedupe (zelfde character max 1x per user turn)
3. Emit chat:typing (isTyping: true)
4. `assembleSystemPrompt` + `loadRecentHistory` (20 msgs)
5. Stream via `streamText` from ai SDK — chunks via chat:response
6. Parse `>>> @id ... >>> end` blocks → append to queue if budget (=1)
7. Strip handoff blocks uit visible content
8. `prisma.message.create` met `id: messageId` (anti-flicker invariant)
9. Emit chat:message:new met `reason` + `handoffFromId` + `handedOffTo` velden
10. Emit chat:typing (isTyping: false)

Error recovery: one character kan falen zonder de rest te stoppen.

### 4. Handoff Protocol

Syntax in soul templates:
```
>>> @jess
[context en vraag]
>>> end
```

Regex: `/^[ \t]*>>>[ \t]*@(\w+)[ \t]*\r?\n([\s\S]*?)^[ \t]*>>>[ \t]*end[ \t]*$/gm` — multiline, dotall via character class, tolerant voor indentation en CRLF.

Budget = 1 per user turn (niet per character). Self-handoff is no-op. Onbekende target wordt geskipt met warn log. De aangeroepen character krijgt een userPrompt wrapper: `"${Max} heeft jou aangeroepen voor hulp met een klant-gesprek.\n[body]\n..."`.

### 5. Session team persistence

`ChatSession.teamMemberIds` is een JSON array string: `'["alex","sanne","max","mark"]'`. Parseren via `parseTeamMemberIds()` helper. Server leest bij `chat:join`, client schrijft bij `chat:set-team`. De page.tsx hydrate useEffect zorgt dat de selectedChars state in sync komt bij session load.

---

## Belangrijkste bevindingen

### Smoking gun 1: soul assembly werkt
`test-soul-assemble.mjs` liet een 7881-char Max prompt zien met ZERO placeholder leftovers, en Co-creatie.ai correct ingevuld voor `{company_name}`.

### Smoking gun 2: characters gebruiken echt hun CV
Max's response op een sales-vraag bevat letterlijk: *"12 jaar ervaring bij Salesforce, HubSpot, Adyen en Exact"* en *"pijnvragen volgens SPIN: SITUATION (waar zit je nu?)"*. Dat zijn strings uit zijn `max.md` soul template, niet verzonnen.

### Smoking gun 3: turn-executor log pattern
```
[soul] Template cache warmed: 12/12 characters
[turn-executor] queued handoff: max → jess
[socket] turn complete — session=X, completed=[alex,sanne,max,mark], interrupted=false, errors=0
[socket] turn complete — session=Y, completed=[alex,sanne], interrupted=true, errors=0
```

### Smoking gun 4: HandoffChip rendert visueel
`document.querySelectorAll('.lucide-corner-down-right').length === 1` na Max → Jess handoff. Screenshot (`/tmp/gstack-shots/team-chat-handoff-final.png`) toont "↳ antwoord aan @Max" zichtbaar boven Jess's bubble.

### Anti-flicker regel nog steeds intact
De `messageId === saved.id` invariant uit de fix van vanmorgen is bewaard in `turn-executor.ts:runSingleTurn`. Geen avatar flicker tijdens multi-character flow geverifieerd via DOM frame recorder.

---

## Samenwerkings-afspraken / werkstijl

- **Reflecteren per phase**: elke fase afsluiten met een mental walk-through van wat net gebouwd is — wat kan beter, wat is broken, wat is gemist. Geen "het is klaar" zonder review.
- **Frame-by-frame bewijs**: voor UI races is `window.__domLog` + `requestAnimationFrame` loop de enige manier om 16ms timing bugs op te sporen. Screenshots missen ze.
- **Definition of Done blijft**: geen claims zonder browser bewijs. Alle deze phases zijn doorgelopen door echte user flows in gstack-browse, niet alleen by curl/DB.
- **PRD is bron van waarheid**: alle architectuurkeuzes herleidbaar naar `2026-04-11-soul-team-chat-prd.md`. Als de PRD verkeerd is, update hem, niet alleen de code.
- **Systematisch bouwen**: TaskCreate per fase, TaskUpdate in_progress/completed. Geen "oh laat me even" side quests.

---

## Wat af is

✅ **Phase 1** — Soul Assembly Foundation (types.ts + assemble.ts + warm cache)
✅ **Phase 2** — Parsers (mentions.ts + team-broadcast.ts + handoff.ts)
✅ **Phase 3** — TurnPlanner + TurnExecutor (sequential, handoff budget, interrupt, error recovery)
✅ **Phase 4** — DB migration (User soul fields + BrandConfig.valueProposition + ChatSession.teamMemberIds) + seed script
✅ **Phase 5** — socket/server.ts refactor (verwijderde inline chain logic, added chat:stop + chat:set-team)
✅ **Phase 6** — Frontend team UI (TeamBadge + HandoffChip + Stop button + hint toast + team persistence)
✅ **Phase 7** — End-to-end gstack-browse verificatie (5 flows tested: team greet, explicit mention, team broadcast, handoff, stop)
✅ **Phase 8** — CLAUDE.md update + memory file

---

## Wat open staat (Phase 2+)

- **Onboarding UserContext form** (`/onboard/user-context`) — nu draait alles op defaults via seed script. Form zou laten gebruikers userRole/userGoals/communicationStyle zelf vullen. Niet blockerend, characters werken prima met defaults.
- **Dev endpoint** `/api/dev/soul-preview?character=max` — voor inspectie, niet strict nodig (test-soul-assemble.mjs dekt dit).
- **HTTP streaming route** (`/api/chat/[id]/stream/route.ts`) — gebruikt nog oude `buildCharacterPrompt`. Socket.IO pad is inmiddels primair, maar voor consistency en voor toekomstige non-realtime clients zou deze ook de soul assembly moeten gebruiken.
- **Parallel streaming mode** — nu strikt sequentieel. In een 12-character team duurt dat ~60-120s per user turn. Optioneel: parallel typing met visuele stacking.
- **AI coordinator fallback** — als het team keyword pattern te rigide blijkt, een lichte LLM router die beslist welke characters moeten reageren op basis van semantiek.
- **Co-mem memory per character** — Phase 2 volgens de soul README. Nu is de geschiedenis puur chat session; characters hebben geen persistente herinneringen tussen sessies.
- **Webscrape review step** — laat user de extracted BrandConfig velden corrigeren voordat characters ermee werken.
- **Stop midden in een streaming chunk** — nu stopt het tussen turns. Als echte interrupt van een halve message gewenst is, zou de AbortController van streamText gebruikt moeten worden.

---

## Volgende stap

Chris wakker laten worden met bewijs en een demo link. De feature is af en werkend. Als Chris wil kunnen we verdergaan met:
- UserContext onboarding form voor betere default personalisatie
- Parallel streaming als performance issue wordt
- Of direct naar een ander subsysteem — soul + team chat is klaar voor gebruik

---

## Relevante bestanden

**PRD + architectuur**:
- `docs/superpowers/specs/2026-04-11-soul-team-chat-prd.md` — 1233 regels, alle ontwerpdocs
- `soul/README.md` — 737 regels, de oorspronkelijke soul architectuur (HUB Co framework)

**Nieuwe code**:
- `app/src/lib/soul/types.ts`
- `app/src/lib/soul/assemble.ts`
- `app/src/lib/soul/mentions.ts`
- `app/src/lib/soul/team-broadcast.ts`
- `app/src/lib/soul/handoff.ts`
- `app/src/lib/soul/turn-planner.ts`
- `app/src/lib/soul/turn-executor.ts`
- `app/src/components/chat/team-badge.tsx`
- `app/src/components/chat/handoff-chip.tsx`
- `app/scripts/seed-soul-context.mjs`
- `app/scripts/test-soul-assemble.mjs`

**Refactored**:
- `app/src/lib/socket/server.ts`
- `app/src/lib/stores/chat-socket.ts`
- `app/src/app/chat/[sessionId]/page.tsx`
- `app/src/instrumentation.ts`
- `app/prisma/schema.prisma`

**Screenshots van bewijs**:
- `/tmp/gstack-shots/team-chat-4-members-final.png` (4-member team response compleet)
- `/tmp/gstack-shots/team-chat-handoff-final.png` (Max → Jess handoff met chip)

**CLAUDE.md update**: Current Status sectie uitgebreid met 5 nieuwe bullets die Soul System v1 + Slack Team Chat + schema additions + bewijs documenteren.
