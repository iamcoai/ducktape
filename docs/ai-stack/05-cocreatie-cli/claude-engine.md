# `claude-engine.js` — De 13 MB Bundled Claude Code Fork

`cocreatie-cli/claude-engine.js` is een **12,967,821 bytes** (13 MB) single-file JavaScript bundle. Het is een fork van Claude Code v2.1.87 met custom tools.

## Wat het is

Per `cocreatie-cli/CLAUDE.md` en code comments:

- **Versie**: Claude Code v2.1.87 (base)
- **Fork reden**: custom tools + integratie met COCREATORS
- **Gebruikt door**: alleen `bin/cocreatiecli` (niet door `bin/cocreatie`, niet door de daemon)
- **Distributie**: gecommit naar de repo als gebundeld JS file (niet via npm dependency)

## Fysieke eigenschappen

```bash
$ ls -la cocreatie-cli/claude-engine.js
-rwxr-xr-x@ 1 user staff 12967821 Mar 31 20:40 claude-engine.js
```

**13 MB single-file**. Dit is de gebundelde/minified versie van ongeveer:
- De hele Claude Code runtime
- All its tools (40+)
- Context compaction logic
- Subagent system
- Memory management
- Streaming engine
- Hook pipeline
- TypeScript types (voor runtime introspection)
- Bundled dependencies (AI SDKs, utilities)

## Bijbehorende files

### `cocreatie-cli/sdk-tools.d.ts` (117 KB)

TypeScript type definitions voor de tools en interfaces die `claude-engine.js` exposet. **Niet gebruikt in runtime** — puur voor als iemand TypeScript code wil schrijven die met de engine praat.

De file bevat definitions voor:
- Tool input/output schemas
- Agent interfaces
- Subagent types
- Hook pipeline types
- etc.

Waarde: documentatie van wat de bundled engine kan. Maar omdat de engine al bundled is, kun je niet gemakkelijk de broncode inspecteren.

### `cocreatie-cli/vendor/audio-capture/`

Platform-specifieke binary voor voice input. De claude-engine gebruikt dit voor de "voice" feature (user spreekt, engine transcribeert, stuurt naar AI als text).

### `cocreatie-cli/vendor/ripgrep/`

Platform-specifieke ripgrep binary. Gebruikt door claude-engine's `Grep` tool voor snellere text search dan `grep -r`.

**Fun fact**: de daemon (`server.js`) gebruikt dit **niet**. Die gebruikt `execSync('grep -rn ...')`. Dus ripgrep bundle is alleen voor de claude-engine.

## Aanroep pad

```
$ cocreatiecli
  ↓
bin/cocreatiecli case ""
  ↓
exec node "$SCRIPT_DIR/claude-engine.js"
```

**Niet aangeroepen door**:
- `bin/cocreatie` — gebruikt systeem `claude` of `claude-private`
- `server.js` daemon — gebruikt `pi-ai streamSimple` direct

Dus `claude-engine.js` zit in een parallel pad dat alleen actief wordt als user expliciet `cocreatiecli` typt.

## Features die het zou kunnen bieden

Uit de `CLAUDE.md` project file + wat bekend is van Claude Code v2.1.87:

**Tools**:
- 40+ tools vs de daemon's 8
- Read, Write, Edit, MultiEdit, NotebookEdit
- Bash (met approval flow)
- Glob, Grep (via vendored ripgrep)
- WebSearch, WebFetch
- Agent / Task / Subagent tools
- TodoWrite (task management)
- SlashCommand tool

**Context engine**:
- Auto-compaction bij grote contexts
- Session memory (persistent across runs)
- KAIROS background dreaming (memory consolidation)

**Subagents**:
- Parallel task execution via spawned subagents
- Subagent types (Explore, Plan, general-purpose)

**Hook system**:
- PreToolUse / PostToolUse hooks
- SessionStart / SessionEnd hooks
- UserPromptSubmit hooks
- Customizable via `.claude/` config

**MCP protocol**:
- Stdio + Remote + SDK transport
- Auto tool discovery

**Permission system**:
- Per-tool allow/deny/ask
- Sandbox modes

**Voice input**:
- Via `vendor/audio-capture/`
- Transcribe then send to AI

**Plugin ecosystem**:
- Manifest + marketplace
- Plugin lifecycle hooks

## Configuration

De bundle leest configuratie uit standaard Claude Code locations:
- `~/.claude/settings.json`
- `~/.claude/CLAUDE.md`
- Project-level `CLAUDE.md`
- `.claude/skills/` voor skills

Dus als je `cocreatiecli` draait in de COCREATORS directory, pickt het de COCREATORS CLAUDE.md op + de skills in `.claude/skills/` (waarvan er 13 geïnstalleerd staan volgens de hoofd CLAUDE.md).

## Waarom gebundeld?

Mogelijke redenen:
1. **Self-contained distributie** — user hoeft geen externe `claude` CLI te installeren
2. **Fixed versie** — iedereen draait dezelfde engine, geen version drift
3. **Custom tools** — er kunnen COCREATORS-specifieke tools in zitten die niet in upstream Claude Code zijn
4. **Avoiding npm** — npm packages kunnen breken bij upgrades; bundled is gelocked

## Waarom niet gebundeld (nadelen)?

1. **13 MB in git** — elke repo clone is 13 MB zwaarder dan nodig. Git LFS zou beter zijn voor binaries.
2. **Geen updates** — upstream Claude Code gaat door, deze fork blijft op v2.1.87. Bekende bugs en features worden niet mee ge-updated.
3. **Zwarte doos** — je kunt de bundle niet gemakkelijk debuggen. Als er iets misgaat, weet je niet waar.
4. **Dubbele engine** — `bin/cocreatie` delegeert naar systeem `claude` (up-to-date), `bin/cocreatiecli` naar bundled (oud). Inconsistent gedrag afhankelijk van welke binary je gebruikt.
5. **Niet onderdeel van `npm test` / CI** — als de bundle stopt met werken, ontdekt niemand het tot een user probeert.

## Observatie: feitelijk ongebruikt

Op basis van wat ik in deze sessie heb gezien:

- `bin/cocreatie` is de primary binary (via `package.json bin`)
- `bin/cocreatie` gebruikt `claude-engine.js` **niet**
- De daemon gebruikt het **niet**
- De web app gebruikt het **niet**

**Effectief**: `claude-engine.js` is alleen bereikbaar als iemand handmatig `cocreatie-cli/bin/cocreatiecli` aanroept. Dat is in de praktijk **bijna nooit** — de meeste paden gebruiken `bin/cocreatie`.

Dus 13 MB in de repo voor iets dat nauwelijks wordt gebruikt. Kandidaat voor removal als de alt binary ook wegvalt.

## Als het wel gebruikt zou worden

Stel een user typt `cocreatiecli` (zonder args). Dan:

1. Banner wordt getoond (ASCII art)
2. Status block (web live? DB connected?)
3. `exec node cocreatie-cli/claude-engine.js`
4. De Claude Code engine start in interactive REPL mode
5. Vraagt de user om te typen
6. AI is opgezet met alle bundled tools beschikbaar
7. User kan files lezen, bash commands draaien, alles wat Claude Code kan
8. Claude Code's session state wordt persistent opgeslagen in `~/.claude/` of vergelijkbaar

**Authenticatie**: de bundled engine verwacht een `ANTHROPIC_API_KEY` env var of een Claude account OAuth. Als die niet geconfigureerd is, faalt het direct.

## Hoe verifieer ik wat er in de bundle zit?

```bash
$ strings cocreatie-cli/claude-engine.js | grep -E "^(tool_|command_|skill_)" | sort -u
```

Dit geeft een ruwe lijst van embedded strings die tool/command/skill namen suggereren. Niet perfect maar geeft een indicatie van de feature surface.

Of:

```bash
$ head -1000 cocreatie-cli/claude-engine.js | grep -oE '"[a-zA-Z_]+"' | sort -u
```

De bundle is geminified maar string literals blijven leesbaar.

**Ik heb dit in deze sessie niet gedaan** — voor de docs is het genoeg om te weten **dat** het bestaat en dat het Claude Code v2.1.87 is. Voor echt gebruik zou je de bundle willen unpacken of het gewoon vervangen met een npm dependency op het latest Claude Code package.

## Alternatieve: npm dependency

In plaats van bundlen:

```json
{
  "dependencies": {
    "@anthropic-ai/claude-code": "^2.x.x"
  }
}
```

Of de Agent SDK:
```json
{
  "dependencies": {
    "@anthropic-ai/claude-agent-sdk": "^0.2.87"
  }
}
```

(De laatste is **wel** al in `cocreatie-cli/package.json` als dependency, maar wordt niet door `server.js` gebruikt. Mogelijk door de bundled engine.)

## File:line reference

Bijna geen. `claude-engine.js` is gebundeld JavaScript — niet menselijk leesbaar. Elke referentie:

| Item | Bron |
|---|---|
| `claude-engine.js` invocation | `bin/cocreatiecli:75` (`exec node "$SCRIPT_DIR/claude-engine.js"`) |
| Prompt invocation | `bin/cocreatiecli:76` (`exec node "$SCRIPT_DIR/claude-engine.js" -p "$*"`) |
| Versie vermelding | `bin/cocreatiecli:40` (`"Engine: Claude Code v2.1.87"`) |
| Types file | `cocreatie-cli/sdk-tools.d.ts` |
| Vendor dependencies | `cocreatie-cli/vendor/audio-capture`, `cocreatie-cli/vendor/ripgrep` |
| Config | `cocreatie-cli/CLAUDE.md` (beschrijft dit allemaal) |
| Not used by daemon | `cocreatie-cli/server.js` (geen `require` of `import`) |

## Conclusie

`claude-engine.js` is een **dormant asset** in de codebase. Het is er omdat het er ooit in is gezet, maar het feitelijke gebruik is marginaal. Bij cleanup/consolidatie kandidaat voor verwijdering of vervanging met een npm dependency.

Voor Chris's visie (curl install, self-hosted, MKB-vriendelijk) biedt deze bundle **geen** waarde — de user praat met de web UI, niet met een CLI REPL. De daemon doet z'n eigen thing zonder de bundled engine te gebruiken.
