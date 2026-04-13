# Claude Code — Complete Feature Index

> Voor het boek. Geindexeerd op 3 april 2026 uit `~/Downloads/claude-code-main/`

---

## Overzicht

| Categorie | Aantal |
|-----------|--------|
| Officiële Plugins | 13 |
| Skills | 10 |
| Agents | 15 |
| Slash Commands | 15 |
| Hook Plugins | 5 |
| Repository Scripts | 8 |

---

## De 13 Officiële Plugins

### 1. agent-sdk-dev (Development)
**Auteur:** Ashwin Bhat
**Doel:** Development kit voor Claude Agent SDK. Interactieve setup voor Python/TypeScript Agent SDK projecten met automatische verificatie.
- Command: `/new-sdk-app` — scaffolding voor nieuw Agent SDK project
- Agent: `agent-sdk-verifier-py` — verifieert Python SDK setup
- Agent: `agent-sdk-verifier-ts` — verifieert TypeScript SDK setup

### 2. claude-opus-4-5-migration (Development)
**Auteur:** William Hu
**Doel:** Migreer code en prompts van Sonnet 4.x / Opus 4.1 naar Opus 4.5.
- Skill: `claude-opus-4-5-migration` — automatische model string updates, beta header verwijdering, prompt aanpassingen
- References: effort.md (migratiekosten), prompt-snippets.md (prompt voorbeelden)
- Platforms: Anthropic API, AWS Bedrock, Google Vertex, Azure

### 3. code-review (Productivity)
**Auteur:** Boris Cherny
**Doel:** Geautomatiseerde code review voor PRs met meerdere gespecialiseerde agents en confidence-based scoring.
- Command: `/code-review` — 4 parallelle review agents, confidence scoring (drempel: 80), GitHub PR comments
- Agents: 2x CLAUDE.md compliance checker, 1x bug detector, 1x history analyzer

### 4. commit-commands (Productivity)
**Auteur:** Anthropic
**Doel:** Git workflow automatisering.
- Command: `/commit` — gestuurde commit creatie
- Command: `/commit-push-pr` — atomic commit → push → PR workflow
- Command: `/clean_gone` — cleanup van verwijderde branches

### 5. explanatory-output-style (Learning)
**Auteur:** Dickson Tsai
**Doel:** Educatieve inzichten toevoegen over implementatiekeuzes en codebase patronen.
- Hook: SessionStart — inject educatieve context bij sessie start
- Legt rationale uit achter beslissingen, documenteert patronen

### 6. feature-dev (Development)
**Auteur:** Siddharth Bidasaria
**Doel:** Uitgebreide feature development workflow met gespecialiseerde agents.
- Command: `/feature-dev` — 7-fase gestructureerd development proces
- Agent: `code-explorer` — analyseert codebase door execution paths te tracen
- Agent: `code-architect` — ontwerpt feature architecturen op basis van bestaande patronen
- Agent: `code-reviewer` — reviewed code op bugs, kwaliteit, conventies (confidence-based)

### 7. frontend-design (Development)
**Auteur:** Prithvi Rajasekaran & Alexander Bricken
**Doel:** Distinctieve, productie-kwaliteit frontend interfaces maken die er niet uitzien als "generiek AI."
- Skill: `frontend-design` — bold aesthetic direction, typografie strategie, kleurpaletten, motion/animatie, spatial composition
- Anti-AI-slop: vermijdt standaard gradients, generic layouts, voorspelbare patronen

### 8. hookify (Productivity)
**Auteur:** Daisy Hollman
**Doel:** Custom hooks maken om ongewenst gedrag te voorkomen door conversatiepatronen te analyseren.
- Command: `/hookify` — maak custom hook van conversatie
- Command: `/hookify:list` — toon actieve regels
- Command: `/hookify:configure` — configureer hookify
- Command: `/hookify:help` — documentatie
- Agent: `conversation-analyzer` — analyseert gesprekken voor patronen
- Skill: `writing-rules` — YAML frontmatter rule format
- Hooks: PreToolUse, PostToolUse, Stop, UserPromptSubmit
- 4 voorbeeld regels meegeleverd

### 9. learning-output-style (Learning)
**Auteur:** Boris Cherny
**Doel:** Interactieve leermodus die code bijdragen vraagt op beslismomenten.
- Hook: SessionStart — moedigt 5-10 regel code bijdragen aan
- Focust op meaningful contributions, niet triviale wijzigingen

### 10. plugin-dev (Development) — GROOTSTE PLUGIN
**Auteur:** Daisy Hollman
**Doel:** Toolkit voor het bouwen van Claude Code plugins. 7 expert skills, AI-geassisteerde plugin creatie en validatie.
- Command: `/plugin-dev:create-plugin` — 8-fase guided plugin bouw workflow
- Agent: `agent-creator` — begeleide agent creatie
- Agent: `plugin-validator` — validatie van plugin structuur en compliance
- Agent: `skill-reviewer` — review en verbeter skills
- 7 Skills:
  1. `plugin-structure` — directory layout, manifest, configuratie
  2. `command-development` — slash commands met YAML frontmatter, arguments, bash
  3. `agent-development` — agents met system prompts, triggering, model customization
  4. `hook-development` — event-driven hooks (PreToolUse, PostToolUse, Stop, etc.)
  5. `mcp-integration` — Model Context Protocol servers integreren
  6. `plugin-settings` — plugin configuratie met .local.md files
  7. `skill-development` — effectieve skills bouwen (22K documentatie)

### 11. pr-review-toolkit (Productivity)
**Auteur:** Anthropic
**Doel:** Uitgebreide PR review met 6 gespecialiseerde agents.
- Command: `/pr-review-toolkit:review-pr` — combineerbare review aspecten
- Agent: `comment-analyzer` — comment accuraatheid en onderhoudbaarheid
- Agent: `pr-test-analyzer` — test coverage kwaliteit en volledigheid
- Agent: `silent-failure-hunter` — error handling gaps en stille failures
- Agent: `type-design-analyzer` — type design kwaliteit (4 dimensies, 1-10 schaal)
- Agent: `code-reviewer` — algemene code review tegen project guidelines
- Agent: `code-simplifier` — simplificatie en refactoring mogelijkheden

### 12. ralph-wiggum (Development)
**Auteur:** Daisy Hollman
**Doel:** Zelf-referentiële AI loops voor iteratief development. Claude werkt herhaaldelijk aan dezelfde taak tot voltooiing.
- Command: `/ralph-loop` — start zelf-referentiële loop (--max-iterations, --completion-promise)
- Command: `/cancel-ralph` — stop actieve loop
- Command: `/ralph-loop:help` — documentatie en voorbeelden
- Hook: Stop — blokkeert normale exit, voedt prompt opnieuw
- Resultaten: overnight repository generatie, $50k contracten voltooid
- Filosofie: "Ralph is a Bash loop"

### 13. security-guidance (Security)
**Auteur:** David Dworken
**Doel:** Security waarschuwingen bij het bewerken van bestanden.
- Hook: PreToolUse (Edit, Write, MultiEdit tools)
- Detecteert: command injection, XSS, eval(), gevaarlijke HTML, pickle deserialization, os.system calls
- 9 security patronen gemonitord in real-time

---

## Alle 10 Skills

| Skill | Plugin | Grootte | Doel |
|-------|--------|---------|------|
| agent-development | plugin-dev | 10K | Agents bouwen met system prompts, triggering, model config |
| claude-opus-4-5-migration | claude-opus-4-5-migration | 4.6K | Code migreren naar Opus 4.5 |
| command-development | plugin-dev | 18K | Slash commands bouwen met YAML, arguments, bash |
| frontend-design | frontend-design | 4.2K | Productie-kwaliteit frontend interfaces |
| hook-development | plugin-dev | 16K | Event-driven hooks (PreToolUse, PostToolUse, Stop) |
| mcp-integration | plugin-dev | 12K | MCP servers integreren in plugins |
| plugin-settings | plugin-dev | 12K | Plugin configuratie met .local.md |
| plugin-structure | plugin-dev | 13K | Plugin architectuur en manifest |
| skill-development | plugin-dev | 22K | Effectieve skills bouwen |
| writing-rules | hookify | 8.2K | Hookify regels schrijven met YAML |

---

## Alle 15 Agents

| Agent | Plugin | Specialisatie |
|-------|--------|--------------|
| code-explorer | feature-dev | Codebase analyse, execution path tracing |
| code-architect | feature-dev | Feature architectuur ontwerp |
| code-reviewer | feature-dev | Bug/kwaliteit review met confidence scoring |
| comment-analyzer | pr-review-toolkit | Code comment accuraatheid |
| pr-test-analyzer | pr-review-toolkit | Test coverage kwaliteit |
| silent-failure-hunter | pr-review-toolkit | Error handling gaps |
| type-design-analyzer | pr-review-toolkit | Type design kwaliteit (4D, 1-10) |
| code-reviewer | pr-review-toolkit | Algemene code review |
| code-simplifier | pr-review-toolkit | Code simplificatie |
| agent-creator | plugin-dev | Guided agent creatie |
| plugin-validator | plugin-dev | Plugin structuur validatie |
| skill-reviewer | plugin-dev | Skill review en verbetering |
| agent-sdk-verifier-py | agent-sdk-dev | Python SDK verificatie |
| agent-sdk-verifier-ts | agent-sdk-dev | TypeScript SDK verificatie |
| conversation-analyzer | hookify | Conversatie patroon analyse |

---

## Alle 15 Commands

| Command | Plugin | Functie |
|---------|--------|---------|
| /new-sdk-app | agent-sdk-dev | Agent SDK project scaffolding |
| /code-review | code-review | PR review met 4 agents |
| /commit | commit-commands | Git commit |
| /commit-push-pr | commit-commands | Commit → push → PR |
| /clean_gone | commit-commands | Cleanup verwijderde branches |
| /feature-dev | feature-dev | 7-fase feature development |
| /hookify | hookify | Custom hook maken |
| /hookify:list | hookify | Actieve regels tonen |
| /hookify:configure | hookify | Hookify configureren |
| /hookify:help | hookify | Documentatie |
| /plugin-dev:create-plugin | plugin-dev | 8-fase plugin bouw |
| /pr-review-toolkit:review-pr | pr-review-toolkit | PR review (6 aspecten) |
| /ralph-loop | ralph-wiggum | Zelf-referentiële AI loop |
| /cancel-ralph | ralph-wiggum | Stop ralph loop |
| /ralph-loop:help | ralph-wiggum | Ralph documentatie |

---

## Hook Events

| Event | Plugins die het gebruiken | Wat het doet |
|-------|--------------------------|-------------|
| SessionStart | explanatory-output-style, learning-output-style | Context injecteren bij sessie start |
| PreToolUse | hookify, security-guidance | Check/blokkeer tool execution |
| PostToolUse | hookify | Verifieer tool output |
| Stop | hookify, ralph-wiggum | Intercepteer sessie einde |
| UserPromptSubmit | hookify | Check user input |

---

## Scripts (repository maintenance)

| Script | Taal | Functie |
|--------|------|---------|
| auto-close-duplicates.ts | TypeScript | Automatisch dubbele GitHub issues sluiten |
| backfill-duplicate-comments.ts | TypeScript | Backfill duplicate issue comments |
| issue-lifecycle.ts | TypeScript | GitHub issue lifecycle management |
| lifecycle-comment.ts | TypeScript | Lifecycle comments genereren |
| sweep.ts | TypeScript | Issue sweeping utility |
| comment-on-duplicates.sh | Bash | Comment op duplicate issues |
| edit-issue-labels.sh | Bash | GitHub issue labels bewerken |
| gh.sh | Bash | GitHub CLI wrapper |

---

## Settings Voorbeelden

| Config | Gebruik |
|--------|---------|
| settings-bash-sandbox.json | Bash commando sandboxing (restrictief) |
| settings-lax.json | Minimale restricties (development) |
| settings-strict.json | Maximale security (productie) |
