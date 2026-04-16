# PRD 14 — CoCreatie CLI Frontend Integration

## Status: Planning

## Bron
`cowork-reference/` — Open Claude Cowork (ComposioHQ)
- Express backend met Claude Agent SDK (`@anthropic-ai/claude-agent-sdk`)
- SSE streaming met tool_use, tool_result, text chunks
- Chat UI met left sidebar (history), right sidebar (progress/tools), provider/model selector
- Session resumption (chatId → sessionId mapping)
- Abort support
- File attachments
- Extended thinking toggle

## Doel
De admin kan vanuit de COCREATORS chat interface de CoCreatie CLI besturen. Dezelfde tools, dezelfde capabilities, maar dan via de browser. Het design volgt het Cowork patroon met onze eigen branding.

## Architectuur

```
Browser (Admin Chat)
  ├── "AI Chat" mode → OpenRouter/Direct provider (bestaand)
  └── "CoCreatie" mode → SSE naar Express backend → Claude Agent SDK
                                                      ↓
                                              claude-engine.js
                                              (alle 40+ tools)
```

## Wat we overnemen van Cowork

### Backend (server/providers/claude-provider.js)
- `@anthropic-ai/claude-agent-sdk` query() functie
- SSE streaming met chunk types: text, tool_use, tool_result, session_init, done, aborted
- Session resumption via chatId → sessionId mapping
- AbortController per chat
- allowedTools configuratie
- permissionMode: 'bypassPermissions'
- MCP servers support

### Frontend (renderer/)
- Provider/model selector dropdowns
- Right sidebar: Progress (steps/todos) + Tool Calls
- Tool call rendering (naam, input, result)
- Message streaming met markdown
- File attachments
- Extended thinking toggle
- Stop/abort button
- Chat history in left sidebar

### Design (style.css)
- Cream/warm kleurenpalet (--bg-cream: #f5f5f0)
- Inter + EB Garamond font pairing
- Coral accent (--accent-coral: #c4917b)
- Soft shadows, refined borders
- Collapsible sidebars

## Implementatieplan

### Fase 1: CoCreatie Backend Server
- [ ] Install `@anthropic-ai/claude-agent-sdk`
- [ ] Maak `cocreatie-cli/server.js` — Express server op :18800
- [ ] Kopieer claude-provider.js patroon voor query streaming
- [ ] `/api/cocreatie/chat` POST → SSE stream
- [ ] `/api/cocreatie/abort` POST → stop active query
- [ ] `/api/cocreatie/health` GET → status check
- [ ] PM2 ecosystem updaten met cocreatie-server
- [ ] Test: curl POST → ontvang SSE chunks

### Fase 2: Admin Chat Toggle
- [ ] Toggle component in chat header: "AI Chat" ↔ "CoCreatie CLI"
- [ ] Alleen zichtbaar voor ADMIN role
- [ ] State in Zustand store
- [ ] Wanneer CoCreatie mode: berichten naar :18800 ipv OpenRouter

### Fase 3: CoCreatie Chat UI
- [ ] Tool call rendering in chat messages (naam, input preview, result)
- [ ] Right sidebar: Progress panel (steps/todos van Claude Code)
- [ ] Right sidebar: Tool Calls panel (alle tool executions)
- [ ] File diff rendering voor Edit tool
- [ ] Bash output rendering voor Bash tool
- [ ] Stop/abort knop
- [ ] Extended thinking toggle

### Fase 4: Session Management
- [ ] ChatId → SessionId mapping (session resumption)
- [ ] CoCreatie sessies apart opslaan van normale chats
- [ ] Sessie transcript viewer

### Fase 5: Cleanup
- [ ] Verwijder cowork-reference/ repo
- [ ] Verwijder alle andere reference repos
