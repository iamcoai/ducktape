# PRD 15 — CoCreatie CLI Chat Integration: Frontend ↔ CLI Token Streaming

## Status: IN PROGRESS — Volgende sessie moet dit afronden

## Geschreven voor: De volgende Claude sessie die dit oppakt

---

## INHOUDSOPGAVE

1. [Context & Wat We Hebben Gebouwd](#1-context)
2. [Het Probleem Dat We Nu Moeten Oplossen](#2-probleem)
3. [Wat NIET Werkte En Waarom](#3-wat-niet-werkte)
4. [De Oplossing: OpenClaw Gateway Pattern](#4-oplossing)
5. [Referentie Repos En Waarvoor Ze Dienen](#5-referentie-repos)
6. [Exacte Code Locaties In OpenClaw](#6-code-locaties)
7. [Huidige Bestanden Die Aangepast Moeten Worden](#7-huidige-bestanden)
8. [Implementatie Stappen](#8-implementatie)
9. [Wat Al Werkt](#9-wat-werkt)
10. [Wat Getest Moet Worden](#10-testen)

---

## 1. CONTEXT — WAT WE HEBBEN GEBOUWD {#1-context}

### Het COCREATORS Platform
Een AI Native Workspace dat op een Mac Mini draait als white-label container voor klanten. De admin installeert het met één command (`cocreatiecli /installeer`), doorloopt de onboarding (account + OAuth + website scrape), en het platform is klaar.

### Wat er staat:
- **Next.js 15 Dashboard** op port 3000 — 70+ API routes, 25 Prisma models
- **CoCreatie CLI** (`cocreatie-cli/`) — Claude Code v2.1.87 engine + onze wrapper
- **CoCreatie Server** (`cocreatie-cli/server.js`) — Express + Socket.IO op port 18800
- **PM2** beheert beide processen (cocreators-web + cocreatie-daemon)
- **OpenAI OAuth** werkt — admin logt in via pi-ai's OAuth flow (zelfde als OpenClaw), tokens encrypted in DB
- **Knowledge Base** — 407 documenten gescraped via Playwright, smart tagged (abstract/keywords/category)
- **Agent System** — Orchestrator + specialist agents, knowledge-aware, chat dispatch
- **Projects/Kanban** — 12 afdelingen, task nummering, 4 views, agent task execution

### De Admin Chat Toggle
In `/chat/[sessionId]` zit een toggle: **[AI Chat] [CoCreatie]**
- AI Chat = normaal chatten via OpenRouter/direct provider (voor iedereen)
- CoCreatie = verbinding naar de daemon op :18800 (alleen admin)

### CoCreatie Chat Component
`app/src/components/chat/cocreatie-chat.tsx` — Cowork-geïnspireerd design:
- Cream achtergrond (#f5f5f0), coral accenten (#c4917b), EB Garamond serif heading
- Socket.IO client verbindt met :18800
- Right sidebar voor tool calls (expandable met input/result)
- Streaming text buffer met cursor animatie
- Stop/abort knop

---

## 2. HET PROBLEEM {#2-probleem}

De CoCreatie chat interface verbindt met de daemon, stuurt berichten, maar krijgt GEEN antwoord terug. De server ontvangt het bericht, probeert de AI te callen, maar de API call faalt.

### Kern: De admin is ingelogd met OpenAI Codex OAuth tokens. Deze tokens werken NIET met `api.openai.com`. Ze werken alleen met `chatgpt.com/backend-api/codex/responses` — een apart endpoint dat pi-ai kent maar dat een specifiek request format vereist.

---

## 3. WAT NIET WERKTE EN WAAROM {#3-wat-niet-werkte}

### Poging 1: Vercel AI SDK met createOpenAI()
```
Error: "Missing scopes: api.responses.write"
```
De Vercel AI SDK stuurt naar `api.openai.com` — Codex OAuth tokens hebben daar geen toegang.

### Poging 2: Vercel AI SDK met baseURL chatgpt.com
```
Error: Request format mismatch
```
De ChatGPT backend API verwacht een ander request format dan OpenAI's standaard API.

### Poging 3: Pi-ai streamSimple met openai-codex-responses
```
Error: "Cannot read properties of undefined (reading 'includes')"
```
Het model object miste de `input: ['text', 'image']` property die pi-ai verwacht.

### Poging 4: Pi-ai met input property toegevoegd
```
Error: "Instructions are required"
```
Pi-ai verwacht `context.systemPrompt`, niet `context.system`.

### Poging 5: Pi-ai met systemPrompt fix
```
Error: "[object Object]"
```
De stream geeft een error event terug maar de error wordt niet correct naar de frontend gestuurd. De exacte error was niet meer te achterhalen door context window limiet.

### Conclusie
Pi-ai's `streamSimple` functie is niet bedoeld voor directe gebruik in een server context — het is een library die door OpenClaw's gateway wordt aangestuurd, niet standalone. De juiste aanpak is om OpenClaw's EIGEN gateway pattern te kopiëren.

---

## 4. DE OPLOSSING: OPENCLAW GATEWAY PATTERN {#4-oplossing}

OpenClaw doet het zo:

```
Dashboard Chat UI
    ↓ WebSocket RPC: "chat.send"
Gateway Server (:18789)
    ↓ agentCommandFromIngress()
Claude Code Binary (de hele engine)
    ↓ Provider routing (auth-profiles)
    ↓ Model fallback
    ↓ Tool execution
AI Provider API (Anthropic/OpenAI/Google)
    ↓ SSE streaming
Gateway Server
    ↓ onAgentEvent() → writeAssistantContentChunk()
Dashboard Chat UI (real-time text)
```

### Wat wij moeten doen:
1. **NIET** pi-ai direct aanroepen
2. **NIET** de Vercel AI SDK gebruiken voor de CLI chat
3. **WEL** de claude-engine.js (Claude Code binary) als subprocess spawnen
4. De binary handelt ZELF de provider routing, auth, streaming, tools af
5. Wij vangen de output op en streamen die naar de frontend via Socket.IO

### Alternatief (Open Claude Cowork pattern):
De Cowork repo gebruikt `@anthropic-ai/claude-agent-sdk` `query()` functie:
```javascript
for await (const chunk of query({ prompt, options: { allowedTools, permissionMode: 'bypassPermissions' } })) {
  // chunk.type === 'assistant' → text + tool_use blocks
  // chunk.type === 'tool_result' → tool output
  // chunk.type === 'system' && chunk.subtype === 'init' → session ID
}
```
MAAR: de Claude Agent SDK praat alleen met Anthropic. Het werkt NIET met OpenAI tokens.

### De ECHTE oplossing:
Spawn `claude-engine.js` (de Claude Code binary) als child process met de juiste environment variables. De binary kent ALLE providers en handelt de auth zelf af. Dit is EXACT hoe OpenClaw het doet — hun gateway spawnt het agent process.

---

## 5. REFERENTIE REPOS EN WAARVOOR ZE DIENEN {#5-referentie-repos}

### OpenClaw (`openclaw-reference/`)
**Gebruikt voor:** CLI ↔ Dashboard chat integratie, gateway server, provider routing, auth-profiles
- `src/gateway/server-methods/chat.ts` — Chat message handling + SSE streaming
- `src/gateway/openai-http.ts` — OpenAI-compatible streaming endpoint
- `src/agents/agent-command.ts` — Agent execution + subprocess management
- `src/agents/model-fallback.ts` — Provider fallback chain
- `src/agents/auth-profiles/` — Multi-provider credential management
- `ui/src/ui/controllers/chat.ts` — Frontend chat event handling
- `ui/src/ui/gateway.ts` — WebSocket client

### Open-WebUI (`open-webui-reference/`)
**Gebruikt voor:** Knowledge→Agent koppeling, access control, RAG patterns
- `backend/open_webui/models/knowledge.py` — Knowledge schema
- `backend/open_webui/models/access_grants.py` — Resource-level permissions
- `backend/open_webui/tools/builtin.py` — query_knowledge_files()

### Context-Hub (`context-hub-reference/`)
**Gebruikt voor:** SQLite-first knowledge search, BM25 field weights, frontmatter tagging
- `cli/src/lib/bm25.js` — Field-weighted search (keywords=4x, name=3x, tags=2x)
- `cli/src/lib/frontmatter.js` — Document metadata parsing

### OpenViking (`openviking-reference/`)
**Gebruikt voor:** Agent context DB, 3-level context (L0 abstract, L1 overview, L2 detail), memory extraction
- `openviking/core/context.py` — Context hierarchy
- `openviking/session/memory_extractor.py` — Memory categorization

### Claude Code (`claude-code-source/` + `cocreatie-cli/claude-engine.js`)
**Gebruikt voor:** De AI engine zelf — alle 40+ tools, context compaction, subagents, KAIROS dreaming
- `claude-engine.js` — Claude Code v2.1.87 (16750 regels, gebundeld)
- Bevat: Read, Write, Edit, Bash, Glob, Grep, WebSearch, WebFetch, Agent, Task, etc.

### Open Claude Cowork (`cowork-reference/`)
**Gebruikt voor:** Chat UI design (cream/coral palette), Claude Agent SDK streaming pattern
- `renderer/style.css` — Cowork design system
- `renderer/index.html` — Chat layout (left sidebar, right sidebar)
- `server/providers/claude-provider.js` — Claude Agent SDK query() streaming
- `server/server.js` — Express + SSE chat endpoint

### Pi-ai (`node_modules/@mariozechner/pi-ai/`)
**Gebruikt voor:** OpenAI Codex OAuth flow, multi-provider streaming
- `dist/utils/oauth/openai-codex.js` — OAuth met hardcoded client_id
- `dist/providers/openai-codex-responses.js` — ChatGPT backend API streaming

---

## 6. EXACTE CODE LOCATIES IN OPENCLAW {#6-code-locaties}

### Hoe OpenClaw chat streaming doet:

**Stap 1: Frontend stuurt bericht**
`ui/src/ui/controllers/chat.ts` regel 228:
```typescript
const result = await state.client.request("chat.send", { message, attachments, runId });
```

**Stap 2: Gateway ontvangt via WebSocket**
`src/gateway/server-methods/chat.ts` — `handleOpenAiHttpRequest()`:
- Parsed messages, extraheert images
- Bouwt agent prompt via `buildAgentPrompt()`
- Genereert runId

**Stap 3: Agent execution**
`src/agents/agent-command.ts` regel 155-327:
- `prepareAgentCommandExecution()` — laadt config, resolved agent, workspace
- `agentCommandInternal()` — voert de agent uit met provider routing
- Model fallback via `src/agents/model-fallback.ts`

**Stap 4: Streaming response**
`src/gateway/openai-http.ts` regel 532-570:
```typescript
const unsubscribe = onAgentEvent((evt) => {
  if (evt.stream === "assistant") {
    const content = resolveAssistantStreamDeltaText(evt);
    writeAssistantContentChunk(res, { runId, model, content, finishReason: null });
  }
  if (evt.stream === "lifecycle" && evt.data?.phase === "end") {
    writeDone(res); res.end();
  }
});
```

**Stap 5: Frontend ontvangt**
`ui/src/ui/controllers/chat.ts` — `handleChatEvent()`:
- `state === "delta"` → append to chatStream
- `state === "final"` → finalize message
- `state === "error"` → show error

---

## 7. HUIDIGE BESTANDEN DIE AANGEPAST MOETEN WORDEN {#7-huidige-bestanden}

### Server (HERSCHRIJVEN):
`cocreatie-cli/server.js` — Huidige versie probeert pi-ai `streamSimple` te gebruiken. Moet herschreven worden om:
- De claude-engine.js als child process te spawnen (zoals OpenClaw doet)
- OF de OpenClaw gateway code te kopiëren voor de agent execution
- De output op te vangen en via Socket.IO naar de frontend te streamen

### Frontend (WERKT AL):
`app/src/components/chat/cocreatie-chat.tsx` — Socket.IO client, Cowork design. Luistert op:
- `text` events → streaming text
- `tool_use` events → tool call indicators
- `tool_result` events → tool results
- `done` event → finalize
- `error` event → show error

### Toggle (WERKT AL):
`app/src/app/chat/[sessionId]/page.tsx` — AI Chat ↔ CoCreatie toggle in header

### PM2 Config (WERKT AL):
`ecosystem.config.js` — cocreators-web + cocreatie-daemon

---

## 8. IMPLEMENTATIE STAPPEN {#8-implementatie}

### Stap 1: Analyseer OpenClaw Gateway
- [ ] Lees `openclaw-reference/src/gateway/server-methods/chat.ts` VOLLEDIG
- [ ] Lees `openclaw-reference/src/agents/agent-command.ts` VOLLEDIG
- [ ] Begrijp hoe `agentCommandFromIngress()` werkt
- [ ] Begrijp hoe `onAgentEvent()` streaming events opvangt

### Stap 2: Kopieer het Gateway Pattern
- [ ] Herschrijf `cocreatie-cli/server.js` met het OpenClaw gateway pattern
- [ ] Gebruik `child_process.spawn` om claude-engine.js als subprocess te draaien
- [ ] Vang stdout/stderr op en parse de streaming output
- [ ] Stuur events via Socket.IO naar de frontend

### Stap 3: Provider Routing
- [ ] Lees admin's ProviderConnection uit DB (provider + encrypted token)
- [ ] Decrypt token met AES-256-GCM (zelfde als app/src/lib/encryption.ts)
- [ ] Set de juiste environment variables voor de claude-engine subprocess:
  - OpenAI Codex: `ANTHROPIC_API_KEY` is NIET nodig — de engine kent Codex
  - Anthropic: `ANTHROPIC_API_KEY=<decrypted_token>`
  - Google: `GOOGLE_API_KEY=<decrypted_token>`

### Stap 4: Tool Execution
- [ ] De claude-engine.js binary heeft ALLE tools al ingebouwd
- [ ] Set `--allowedTools Read,Write,Edit,Bash,Glob,Grep,WebSearch,WebFetch`
- [ ] Set `--permissionMode bypassPermissions` (admin heeft volledige toegang)
- [ ] Set working directory naar COCREATORS_ROOT

### Stap 5: Testen
- [ ] Start daemon via PM2
- [ ] Open browser, ga naar chat, klik CoCreatie toggle
- [ ] Typ: "welke bestanden staan er in src/app/"
- [ ] Verify: tool call (listFiles of Bash) wordt uitgevoerd
- [ ] Verify: resultaat verschijnt in chat
- [ ] Verify: tool calls verschijnen in right sidebar

### Stap 6: Error Handling
- [ ] Timeout na 120 seconden
- [ ] Abort support via process.kill()
- [ ] Reconnect bij disconnect
- [ ] Foutmeldingen in de chat tonen (niet [object Object])

---

## 9. WAT AL WERKT {#9-wat-werkt}

- ✅ PM2 ecosystem (web + daemon)
- ✅ CoCreatie CLI terminal commands (/installeer, /status, /update, /scrape, /backup)
- ✅ CoCreatie CLI banner en branding
- ✅ Frontend chat toggle (AI Chat ↔ CoCreatie)
- ✅ Frontend CoCreatie chat component (Cowork design)
- ✅ Socket.IO verbinding browser ↔ daemon
- ✅ Berichten worden ontvangen door de daemon (logs bevestigen dit)
- ✅ Provider detection uit database (OpenAI OAuth token wordt gevonden + gedecrypt)
- ✅ Tool definitions (readFile, writeFile, editFile, bash, glob, grep, listFiles, dbQuery)
- ❌ AI response streaming (de API call naar de LLM faalt)

---

## 10. WAT GETEST MOET WORDEN {#10-testen}

Na implementatie:
- [ ] CoCreatie chat: typ een vraag → krijg streaming antwoord
- [ ] CoCreatie chat: vraag om een bestand te lezen → tool call in sidebar + resultaat
- [ ] CoCreatie chat: vraag om een bash command → output in chat
- [ ] CoCreatie chat: stop knop werkt tijdens streaming
- [ ] CoCreatie chat: meerdere berichten achter elkaar (sessie persistentie)
- [ ] Provider switch: test met Anthropic API key ipv OpenAI OAuth
- [ ] Error handling: wat als de provider down is?
- [ ] Reconnect: verbreek WiFi, herstel, blijft het werken?

---

## EXTRA CONTEXT VOOR DE VOLGENDE SESSIE

### Database locatie:
`app/prisma/dev.db` (SQLite)

### Admin's OAuth token ophalen:
```sql
SELECT provider, accessToken FROM ProviderConnection WHERE isActive = 1 LIMIT 1
```
Token is AES-256-GCM encrypted. Decrypt met:
- Secret: `process.env.NEXTAUTH_SECRET` of `'cocreators-dev-secret-change-in-production'`
- Salt: `Buffer.from('cocreators-static-salt-v1')`
- Format: `iv:tag:encrypted` (hex)

### De admin is ingelogd met:
- Provider: `openai`
- Email: `cocreatielo@gmail.com`
- OAuth flow: pi-ai's `loginOpenAICodex()` met client_id `app_EMoamEEZ73f0CkXaXp7hrann`
- Token: JWT met `chatgpt_account_id` in `https://api.openai.com/auth` claim
- Dit token werkt ALLEEN met `chatgpt.com/backend-api/codex/responses`, NIET met `api.openai.com`

### Server draait op:
- Web: `http://localhost:3000` (PM2: cocreators-web)
- Daemon: `http://localhost:18800` (PM2: cocreatie-daemon)
- Health check: `GET http://localhost:18800/api/cocreatie/health`

### Om te starten:
```bash
pm2 start ecosystem.config.js
```

### Om te rebuilden:
```bash
cd app && npm run build && pm2 reload cocreators-web
pm2 restart cocreatie-daemon
```

### De user (Sol) verwacht:
- Geen zelf bedachte oplossingen — kopieer de exacte code van OpenClaw
- Test het ZELF voordat je het aan de user meldt
- Laat de user niet 6 uur ping-pongen met errors
