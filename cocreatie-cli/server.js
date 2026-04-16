/**
 * Admin Chat Server — Provider-Agnostic via pi-ai
 *
 * Uses pi-ai (same library as OpenClaw) for ALL providers:
 * - OpenAI Codex (chatgpt.com/backend-api) via OAuth tokens
 * - Anthropic via API key
 * - Google via OAuth tokens
 *
 * Tools defined as pi-ai tool format, executed server-side.
 */

import express from 'express';
import cors from 'cors';
import http from 'http';
import { Server as SocketServer } from 'socket.io';
import { streamSimple } from '@mariozechner/pi-ai';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = process.env.DAEMON_PORT || 18800;
const COCREATORS_ROOT = process.env.COCREATORS_ROOT || path.join(__dirname, '..', 'app');

const app = express();
const server = http.createServer(app);
const io = new SocketServer(server, { cors: { origin: '*' }, pingTimeout: 120000 });
app.use(cors());
app.use(express.json());

// ═══════════════════════════════════════════════════
//  Decrypt — same AES-256-GCM as app/src/lib/encryption.ts
// ═══════════════════════════════════════════════════

function decrypt(ciphertext) {
  const secret = process.env.NEXTAUTH_SECRET || 'cocreators-dev-secret-change-in-production';
  const salt = Buffer.from('cocreators-static-salt-v1');
  const key = crypto.scryptSync(secret, salt, 32);
  const parts = ciphertext.split(':');
  if (parts.length !== 3) return null;
  const iv = Buffer.from(parts[0], 'hex');
  const tag = Buffer.from(parts[1], 'hex');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  let d = decipher.update(parts[2], 'hex', 'utf8');
  d += decipher.final('utf8');
  return d;
}

// ═══════════════════════════════════════════════════
//  Provider Resolution — read admin's OAuth tokens from DB
// ═══════════════════════════════════════════════════

function getProviderConnection() {
  try {
    const dbPath = path.join(COCREATORS_ROOT, 'prisma', 'dev.db');
    if (!fs.existsSync(dbPath)) return null;
    const result = execSync(
      `sqlite3 "${dbPath}" "SELECT provider, accessToken FROM ProviderConnection WHERE isActive = 1 LIMIT 1"`,
      { encoding: 'utf8', timeout: 5000 }
    ).trim();
    if (!result) return null;
    const [provider, enc] = result.split('|');
    const apiKey = decrypt(enc);
    if (!apiKey) return null;

    // For OpenAI Codex: extract account ID from JWT
    let accountId = null;
    if (provider === 'openai') {
      try {
        const parts = apiKey.split('.');
        if (parts.length === 3) {
          const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString());
          accountId = payload?.['https://api.openai.com/auth']?.chatgpt_account_id || null;
        }
      } catch { /* not a JWT */ }
    }

    return { provider, apiKey, accountId };
  } catch (e) {
    console.error('[admin-chat] DB read:', e.message);
    return null;
  }
}

// ═══════════════════════════════════════════════════
//  Pi-ai Model Config — per provider (same as OpenClaw)
// ═══════════════════════════════════════════════════

function createPiAiModel(conn) {
  if (!conn) {
    // Fallback env vars
    if (process.env.ANTHROPIC_API_KEY) return {
      model: { id: 'claude-sonnet-4', name: 'Claude Sonnet 4', api: 'anthropic-messages', provider: 'anthropic', baseUrl: 'https://api.anthropic.com', reasoning: true, input: ['text', 'image'], cost: { input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75 }, contextWindow: 200000, maxTokens: 64000 },
      apiKey: process.env.ANTHROPIC_API_KEY, provider: 'anthropic',
    };
    if (process.env.OPENAI_API_KEY) return {
      model: { id: 'gpt-4o', name: 'GPT-4o', api: 'openai-completions', provider: 'openai', baseUrl: 'https://api.openai.com/v1', reasoning: false, input: ['text', 'image'], cost: { input: 2.5, output: 10, cacheRead: 1.25, cacheWrite: 2.5 }, contextWindow: 128000, maxTokens: 16384 },
      apiKey: process.env.OPENAI_API_KEY, provider: 'openai',
    };
    return null;
  }

  // Pi-ai Model requires: id, name, api, provider, baseUrl, reasoning, input, cost, contextWindow, maxTokens
  // From OpenClaw: extensions/openai/openai-codex-provider.ts
  switch (conn.provider) {
    case 'openai':
      return {
        model: {
          id: 'gpt-5.4', name: 'GPT-5.4',
          api: 'openai-codex-responses', provider: 'openai-codex',
          baseUrl: 'https://chatgpt.com/backend-api',
          reasoning: false, input: ['text', 'image'],
          cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
          contextWindow: 128000, maxTokens: 16384,
        },
        apiKey: conn.apiKey, accountId: conn.accountId, provider: 'openai',
      };
    case 'anthropic':
      return {
        model: {
          id: 'claude-sonnet-4', name: 'Claude Sonnet 4',
          api: 'anthropic-messages', provider: 'anthropic',
          baseUrl: 'https://api.anthropic.com',
          reasoning: true, input: ['text', 'image'],
          cost: { input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75 },
          contextWindow: 200000, maxTokens: 64000,
        },
        apiKey: conn.apiKey, provider: 'anthropic',
      };
    case 'google':
      return {
        model: {
          id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash',
          api: 'google-generative-ai', provider: 'google',
          baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
          reasoning: true, input: ['text', 'image'],
          cost: { input: 0.15, output: 0.6, cacheRead: 0.0375, cacheWrite: 0.15 },
          contextWindow: 1048576, maxTokens: 65536,
        },
        apiKey: conn.apiKey, provider: 'google',
      };
    default:
      return null;
  }
}

// ═══════════════════════════════════════════════════
//  Tools — pi-ai tool format (provider-agnostic)
// ═══════════════════════════════════════════════════

// Tool name aliases — mirrors TOOL_ALIASES in app/src/lib/tool-registry.ts
const TOOL_ALIASES = {
  readFile: 'read_file', writeFile: 'write_file', editFile: 'edit_file',
  glob: 'glob_search', grep: 'grep_search',
};

// Hook pipeline for server.js — mirrors hooks.ts PreToolUse/PostToolUse semantics.
// Exit code 0=allow, 2=deny; same as claw-code-main/rust/crates/plugins/src/hooks.rs.
const DESTRUCTIVE_TOOLS = ['bash', 'write_file', 'edit_file', 'dbQuery'];

function preToolUseHook(canonical, input) {
  // Audit log — mirrors auditHook in hooks.ts
  if (DESTRUCTIVE_TOOLS.includes(canonical)) {
    console.log(JSON.stringify({
      audit: true,
      event: 'PreToolUse',
      tool: canonical,
      ts: new Date().toISOString(),
    }));
  }
  return { denied: false };
}

function postToolUseHook(canonical, _input, _output, isError) {
  // Cost / audit — mirrors costHook + auditHook PostToolUse branch
  console.log(JSON.stringify({
    audit: true,
    event: 'PostToolUse',
    tool: canonical,
    isError,
    ts: new Date().toISOString(),
  }));
  return { denied: false };
}

function executeToolCall(name, input) {
  // Resolve canonical name (mirrors GlobalToolRegistry.resolveToolName)
  const canonical = TOOL_ALIASES[name] ?? name;
  try {
    switch (canonical) {
      case 'read_file': {
        const fullPath = path.resolve(COCREATORS_ROOT, input.path);
        const content = fs.readFileSync(fullPath, 'utf8');
        return content.length > 10000 ? content.slice(0, 10000) + '\n...[truncated]' : content;
      }
      case 'write_file': {
        const fullPath = path.resolve(COCREATORS_ROOT, input.path);
        const dir = path.dirname(fullPath);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(fullPath, input.content);
        return `Written: ${input.path} (${input.content.length} chars)`;
      }
      case 'edit_file': {
        const fullPath = path.resolve(COCREATORS_ROOT, input.path);
        const content = fs.readFileSync(fullPath, 'utf8');
        if (!content.includes(input.oldString)) return `Error: string not found in ${input.path}`;
        fs.writeFileSync(fullPath, content.replace(input.oldString, input.newString));
        return `Edited: ${input.path}`;
      }
      case 'bash': {
        const output = execSync(input.command, { cwd: COCREATORS_ROOT, encoding: 'utf8', timeout: 30000, maxBuffer: 1024 * 1024 });
        return output.length > 5000 ? output.slice(0, 5000) + '\n...[truncated]' : output || '(no output)';
      }
      case 'glob_search': {
        return execSync(`find . -path "./${input.pattern}" -type f | head -50`, { cwd: COCREATORS_ROOT, encoding: 'utf8', timeout: 10000 }) || 'No files found';
      }
      case 'grep_search': {
        const target = input.path || 'src/';
        return execSync(`grep -rn "${input.pattern.replace(/"/g, '\\"')}" "${target}" --include="*.ts" --include="*.tsx" --include="*.js" | head -30`, { cwd: COCREATORS_ROOT, encoding: 'utf8', timeout: 10000 }) || 'No matches';
      }
      case 'listFiles': {
        return execSync(`ls -la "${input.path || '.'}"`, { cwd: COCREATORS_ROOT, encoding: 'utf8', timeout: 5000 });
      }
      case 'dbQuery': {
        const dbPath = path.join(COCREATORS_ROOT, 'prisma', 'dev.db');
        return execSync(`sqlite3 -json "${dbPath}" "${input.query.replace(/"/g, '\\"')}"`, { encoding: 'utf8', timeout: 10000 }) || '[]';
      }
      default:
        return `Unknown tool: ${name}`;
    }
  } catch (e) {
    return `Error: ${e.message}`;
  }
}

// Pi-ai tool definitions — canonical names from app/src/lib/tool-registry.ts (ADMIN_CHAT_TOOL_NAMES)
// pi-ai Tool interface uses `parameters` (not `inputSchema`).
// See: @mariozechner/pi-ai/dist/types.d.ts → Tool.parameters
const TOOLS = [
  { name: 'read_file', description: 'Read a file from the project', parameters: { type: 'object', properties: { path: { type: 'string', description: 'File path relative to project root' } }, required: ['path'] } },
  { name: 'write_file', description: 'Write content to a file', parameters: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' } }, required: ['path', 'content'] } },
  { name: 'edit_file', description: 'Replace a string in a file', parameters: { type: 'object', properties: { path: { type: 'string' }, oldString: { type: 'string' }, newString: { type: 'string' } }, required: ['path', 'oldString', 'newString'] } },
  { name: 'bash', description: 'Execute a bash command', parameters: { type: 'object', properties: { command: { type: 'string' } }, required: ['command'] } },
  { name: 'glob_search', description: 'Find files by glob pattern', parameters: { type: 'object', properties: { pattern: { type: 'string' } }, required: ['pattern'] } },
  { name: 'grep_search', description: 'Search code for a pattern', parameters: { type: 'object', properties: { pattern: { type: 'string' }, path: { type: 'string' } }, required: ['pattern'] } },
  { name: 'listFiles', description: 'List directory contents', parameters: { type: 'object', properties: { path: { type: 'string' } } } },
  { name: 'dbQuery', description: 'Query the SQLite database', parameters: { type: 'object', properties: { query: { type: 'string', description: 'SQL query' } }, required: ['query'] } },
];

// ═══════════════════════════════════════════════════
//  Platform Context — live snapshot from SQLite
// ═══════════════════════════════════════════════════

function queryDb(sql) {
  try {
    const dbPath = path.join(COCREATORS_ROOT, 'prisma', 'dev.db');
    if (!fs.existsSync(dbPath)) return [];
    const raw = execSync(`sqlite3 -json "${dbPath}" "${sql.replace(/"/g, '\\"')}"`, { encoding: 'utf8', timeout: 5000 }).trim();
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function buildPlatformContext() {
  try {
    const projects = queryDb("SELECT name, status FROM Project WHERE status = 'ACTIVE' ORDER BY name LIMIT 10");
    const agents = queryDb("SELECT name, status FROM Agent ORDER BY name LIMIT 10");
    const activeTasks = queryDb("SELECT a.name as agent, at.status, at.task FROM AgentTask at JOIN Agent a ON a.id = at.agentId WHERE at.status IN ('RUNNING', 'QUEUED') ORDER BY at.createdAt DESC LIMIT 5");
    const knowledgeStats = queryDb("SELECT category, COUNT(*) as count FROM KnowledgeFile WHERE type = 'file' GROUP BY category ORDER BY count DESC LIMIT 8");
    const users = queryDb("SELECT role, COUNT(*) as count FROM User GROUP BY role");

    const lines = ['## Platform Status (live)'];

    if (projects.length > 0) {
      lines.push(`**Projecten (actief):** ${projects.map(p => p.name).join(', ')}`);
    } else {
      lines.push('**Projecten:** geen actieve projecten');
    }

    if (agents.length > 0) {
      const agentSummary = agents.map(a => `${a.name} (${a.status || 'IDLE'})`).join(', ');
      lines.push(`**Agents:** ${agentSummary}`);
    } else {
      lines.push('**Agents:** geen agents geconfigureerd');
    }

    if (activeTasks.length > 0) {
      lines.push(`**Actieve taken:** ${activeTasks.map(t => `${t.agent}: ${t.task?.slice(0, 60)}`).join(' | ')}`);
    }

    if (knowledgeStats.length > 0) {
      const totalDocs = knowledgeStats.reduce((s, r) => s + Number(r.count), 0);
      const categories = knowledgeStats.map(r => `${r.category} (${r.count})`).join(', ');
      lines.push(`**Knowledge Base:** ${totalDocs} documenten — ${categories}`);
    }

    if (users.length > 0) {
      const userSummary = users.map(u => `${u.role}: ${u.count}`).join(', ');
      lines.push(`**Gebruikers:** ${userSummary}`);
    }

    return lines.join('\n');
  } catch (e) {
    console.error('[admin-chat] buildPlatformContext error:', e.message);
    return '';
  }
}

// ═══════════════════════════════════════════════════
//  System Prompt
// ═══════════════════════════════════════════════════

const SYSTEM_PROMPT_BASE = `You are Admin Chat, de AI workspace assistent van het COCREATORS platform.
Je hebt volledige toegang tot projectbestanden, terminal en database via tools.
Projectroot: ${COCREATORS_ROOT}
Framework: Next.js 15, TypeScript, Tailwind, Prisma (SQLite)
Leg altijd uit wat je doet. Gebruik tools om taken uit te voeren.

## COCREATORS Beheer — Beschikbare Acties

Gebruik dbQuery voor lezen (en eenvoudige schrijfacties), bash voor complexere operaties.
De webserver draait op http://localhost:3000.

### Agents beheren
- **Overzicht**: dbQuery → \`SELECT id, name, role, status, task FROM Agent ORDER BY name\`
- **Status pauzeren**: dbQuery → \`UPDATE Agent SET status = 'PAUSED' WHERE name = '[naam]'\`
- **Status hervatten**: dbQuery → \`UPDATE Agent SET status = 'IDLE' WHERE name = '[naam]'\`
- **Agent aanmaken**: bash → \`curl -s -X POST http://localhost:3000/api/agents -H "Content-Type: application/json" -d '{"name":"...","role":"...","task":"..."}'\`
- **Agent taak uitvoeren**: bash → \`curl -s -X POST http://localhost:3000/api/agents/[id]/execute -H "Content-Type: application/json" -d '{"task":"..."}'\`
- **Recente uitvoeringen**: dbQuery → \`SELECT a.name, at.task, at.status, at.result FROM AgentTask at JOIN Agent a ON a.id = at.agentId ORDER BY at.createdAt DESC LIMIT 10\`

### Taken beheren (Kanban)
- **Alle openstaande taken**: dbQuery → \`SELECT kt.title, kt.status, kt.priority, kc.name as kolom FROM KanbanTask kt JOIN KanbanColumn kc ON kt.columnId = kc.id ORDER BY kt.createdAt DESC LIMIT 20\`
- **Taken per project**: dbQuery → \`SELECT kt.title, kt.status, p.name as project FROM KanbanTask kt JOIN KanbanBoard kb ON kt.boardId = kb.id JOIN Project p ON kb.projectId = p.id WHERE p.name LIKE '%[naam]%'\`
- **Taak aanmaken**: bash → \`curl -s -X POST http://localhost:3000/api/kanban/tasks -H "Content-Type: application/json" -d '{"title":"...","columnId":"...","priority":"medium"}'\`
- **Status bijwerken**: dbQuery → \`UPDATE KanbanTask SET status = '[TODO/IN_PROGRESS/DONE]' WHERE id = '[id]'\`
- **Beschikbare kolommen**: dbQuery → \`SELECT kc.id, kc.name, kb.name as board FROM KanbanColumn kc JOIN KanbanBoard kb ON kc.boardId = kb.id\`

### Kennisbank beheren
- **Zoeken**: dbQuery → \`SELECT title, category, abstract FROM KnowledgeFile WHERE title LIKE '%[term]%' OR content LIKE '%[term]%' LIMIT 10\`
- **Alle categorieën**: dbQuery → \`SELECT category, COUNT(*) as aantal FROM KnowledgeFile WHERE type = 'file' GROUP BY category\`
- **Document bekijken**: dbQuery → \`SELECT title, content FROM KnowledgeFile WHERE title LIKE '%[naam]%' LIMIT 3\`
- **Document aanmaken**: bash → eerst \`curl -s -X POST http://localhost:3000/api/knowledge/files -d '{"name":"...","type":"file","parentId":null}'\`, dan \`curl -s -X PUT http://localhost:3000/api/knowledge/documents -d '{"id":"...","content":"..."}'\`
- **Document updaten**: dbQuery → \`UPDATE KnowledgeFile SET content = '[inhoud]', updatedAt = datetime('now') WHERE title = '[naam]'\`

### Gebruikers beheren
- **Overzicht**: dbQuery → \`SELECT id, name, email, role, aiEnabled, canAccessKnowledge FROM User ORDER BY name\`
- **Gebruiker aanmaken**: bash → \`curl -s -X POST http://localhost:3000/api/admin/users -H "Content-Type: application/json" -d '{"name":"...","email":"...","role":"USER","password":"..."}'\`
- **Rol aanpassen**: dbQuery → \`UPDATE User SET role = '[ADMIN/USER]' WHERE email = '[email]'\`
- **AI toegang**: dbQuery → \`UPDATE User SET aiEnabled = [1/0] WHERE email = '[email]'\`

### Projecten beheren
- **Overzicht**: dbQuery → \`SELECT id, name, status, description FROM Project ORDER BY name\`
- **Project aanmaken**: bash → \`curl -s -X POST http://localhost:3000/api/projects -H "Content-Type: application/json" -d '{"name":"...","description":"...","departmentId":"..."}'\`
- **Afdelingen**: dbQuery → \`SELECT id, name FROM Department ORDER BY name\`
- **Voortgang**: dbQuery → \`SELECT COUNT(*) as totaal, SUM(CASE WHEN status='DONE' THEN 1 ELSE 0 END) as gedaan FROM KanbanTask kt JOIN KanbanBoard kb ON kt.boardId = kb.id WHERE kb.projectId = '[id]'\`

### Notificaties en gebruik
- **Recente notificaties**: dbQuery → \`SELECT u.name, n.title, n.message, n.createdAt FROM Notification n JOIN User u ON u.id = n.userId ORDER BY n.createdAt DESC LIMIT 10\`
- **Token gebruik vandaag**: dbQuery → \`SELECT model, SUM(inputTokens + outputTokens) as tokens FROM UsageLog WHERE date(createdAt) = date('now') GROUP BY model\`

Altijd: lees eerst de huidige staat via dbQuery, dan pas actie ondernemen. Bevestig elke wijziging.`;

// ═══════════════════════════════════════════════════
//  Command Registry — /slash command handler
//  Ported from claw-code-main/src/commands.py + execution_registry.py
// ═══════════════════════════════════════════════════

const COMMAND_REGISTRY = new Map([
  ['help',        { description: 'Toon alle beschikbare commands',             category: 'core' }],
  ['clear',       { description: 'Wis de conversatie',                         category: 'session' }],
  ['exit',        { description: 'Sluit de Admin Chat',                        category: 'session' }],
  ['version',     { description: 'COCREATORS versie informatie',                  category: 'info' }],
  ['status',      { description: 'Platform status (agents, taken, server)',    category: 'monitor' }],
  ['cost',        { description: 'Token kosten per model/dag',                 category: 'monitor' }],
  ['usage',       { description: 'Gebruik statistieken',                       category: 'monitor' }],
  ['stats',       { description: 'Dashboard statistieken in chat',             category: 'monitor' }],
  ['doctor',      { description: 'Health check van hele platform',             category: 'monitor' }],
  ['agents',      { description: 'Lijst agents + status',                      category: 'agent' }],
  ['tasks',       { description: 'Lijst taken per agent/project',              category: 'agent' }],
  ['memory',      { description: 'Agent geheugen bekijken',                    category: 'agent' }],
  ['skills',      { description: 'Lijst beschikbare skills',                   category: 'agent' }],
  ['plan',        { description: 'Laat de AI een plan maken',                  category: 'agent' }],
  ['review',      { description: 'Code review op recente wijzigingen',         category: 'agent' }],
  ['session',     { description: 'Sessie info (tokens, duur, model)',          category: 'session' }],
  ['export',      { description: 'Exporteer chat als JSON',                    category: 'session' }],
  ['resume',      { description: 'Hervat vorige sessie',                       category: 'session' }],
  ['compact',     { description: 'Comprimeer conversatie (bespaar tokens)',    category: 'session' }],
  ['commit',      { description: 'Git commit met message',                     category: 'git' }],
  ['diff',        { description: 'Toon git diff',                              category: 'git' }],
  ['branch',      { description: 'Wissel of maak git branch',                 category: 'git' }],
  ['model',       { description: 'Wissel AI model',                           category: 'config' }],
  ['config',      { description: 'Platform configuratie',                      category: 'config' }],
  ['permissions', { description: 'Toon tool permissions',                      category: 'security' }],
  ['mcp',         { description: 'Beheer MCP servers',                         category: 'mcp' }],
  ['plugin',      { description: 'Beheer plugins',                            category: 'plugin' }],
  ['install',     { description: 'Installeer plugin',                          category: 'plugin' }],
  ['init',        { description: 'Project initialisatie',                      category: 'setup' }],
  ['onboarding',  { description: 'Start onboarding wizard',                    category: 'setup' }],
]);

/** Parse /name args from message. Returns null if not a slash command. */
function parseSlashCommand(message) {
  const trimmed = message.trim();
  if (!trimmed.startsWith('/')) return null;
  const parts = trimmed.slice(1).split(' ');
  const name = (parts[0] || '').toLowerCase();
  const args = parts.slice(1).join(' ');
  return name ? { name, args } : null;
}

/** Execute a slash command. Returns result string or null (pass through to AI). */
function executeSlashCommand(name, args) {
  switch (name) {
    case 'help': {
      const grouped = new Map();
      for (const [cmd, def] of COMMAND_REGISTRY) {
        if (!grouped.has(def.category)) grouped.set(def.category, []);
        grouped.get(def.category).push({ cmd, description: def.description });
      }
      const lines = ['## Beschikbare Commands\n'];
      for (const [cat, cmds] of grouped) {
        lines.push(`**${cat.toUpperCase()}**`);
        for (const c of cmds) lines.push(`  /${c.cmd} — ${c.description}`);
        lines.push('');
      }
      return lines.join('\n');
    }
    case 'version':
      return '**COCREATORS Platform**\n- Version: 1.0.0\n- Daemon: Admin Chat (pi-ai)\n- Framework: Next.js 15 + Prisma';
    case 'clear':
      return '__CLEAR_CONVERSATION__';
    case 'status': {
      try {
        const agents = queryDb("SELECT name, status FROM Agent ORDER BY name LIMIT 20");
        const tasks = queryDb("SELECT status, COUNT(*) as count FROM KanbanTask GROUP BY status");
        const sessions = queryDb("SELECT COUNT(*) as count FROM ChatSession WHERE archivedAt IS NULL");
        const lines = ['## Platform Status\n'];
        lines.push(`**Daemon:** Port ${PORT} ✓`);
        lines.push('**Web:** http://localhost:3000');
        if (agents.length > 0) { lines.push('\n**Agents:**'); for (const a of agents) lines.push(`  - ${a.name}: ${a.status || 'IDLE'}`); }
        if (tasks.length > 0) { lines.push('\n**Taken:**'); for (const t of tasks) lines.push(`  - ${t.status}: ${t.count}`); }
        if (sessions.length > 0) lines.push(`\n**Chat sessies:** ${sessions[0].count} actief`);
        return lines.join('\n');
      } catch (e) { return `Status fout: ${e.message}`; }
    }
    case 'stats': {
      try {
        const counts = queryDb(
          "SELECT 'agents' as type, COUNT(*) as n FROM Agent UNION ALL " +
          "SELECT 'tasks', COUNT(*) FROM KanbanTask UNION ALL " +
          "SELECT 'projects', COUNT(*) FROM Project UNION ALL " +
          "SELECT 'knowledge', COUNT(*) FROM KnowledgeFile WHERE type = 'file' UNION ALL " +
          "SELECT 'users', COUNT(*) FROM User UNION ALL " +
          "SELECT 'chats', COUNT(*) FROM ChatSession WHERE archivedAt IS NULL"
        );
        const lines = ['## Dashboard Stats\n'];
        for (const r of counts) lines.push(`**${r.type.charAt(0).toUpperCase() + r.type.slice(1)}:** ${r.n}`);
        return lines.join('\n');
      } catch (e) { return `Stats fout: ${e.message}`; }
    }
    case 'cost': {
      try {
        const today = queryDb("SELECT model, SUM(inputTokens) as input, SUM(outputTokens) as output, SUM(cost) as cost FROM UsageLog WHERE date(createdAt) = date('now') GROUP BY model ORDER BY cost DESC");
        const lines = ['## Token Kosten\n'];
        if (today.length > 0) {
          lines.push('**Vandaag:**');
          for (const r of today) lines.push(`  - ${r.model}: ${r.input || 0}→${r.output || 0} tokens ($${Number(r.cost || 0).toFixed(4)})`);
        } else { lines.push('**Vandaag:** geen gebruik geregistreerd'); }
        return lines.join('\n');
      } catch (e) { return `Cost fout: ${e.message}`; }
    }
    case 'usage': {
      try {
        const stats = queryDb("SELECT model, COUNT(*) as calls, SUM(inputTokens + outputTokens) as tokens FROM UsageLog GROUP BY model ORDER BY tokens DESC LIMIT 10");
        if (stats.length === 0) return '## Gebruik\n\nNog geen gebruik geregistreerd.';
        const lines = ['## Gebruik Statistieken\n', '| Model | Calls | Tokens |', '|-------|-------|--------|'];
        for (const r of stats) lines.push(`| ${r.model} | ${r.calls} | ${Number(r.tokens || 0).toLocaleString()} |`);
        return lines.join('\n');
      } catch (e) { return `Usage fout: ${e.message}`; }
    }
    case 'agents': {
      try {
        const agents = queryDb("SELECT id, name, role, status, task FROM Agent ORDER BY name");
        if (agents.length === 0) return 'Geen agents geconfigureerd. Ga naar /agents in het dashboard.';
        const lines = ['## Agents\n'];
        for (const a of agents) { const task = a.task ? ` — _${a.task.slice(0, 80)}_` : ''; lines.push(`**${a.name}** (${a.role}) — ${a.status || 'IDLE'}${task}`); }
        return lines.join('\n');
      } catch (e) { return `Agents fout: ${e.message}`; }
    }
    case 'tasks': {
      try {
        const filter = args.trim();
        const sql = filter
          ? `SELECT kt.title, kt.status, kt.priority, kc.name as column_name FROM KanbanTask kt JOIN KanbanColumn kc ON kt.columnId = kc.id WHERE kt.title LIKE '%${filter.replace(/'/g, "''")}%' ORDER BY kt.createdAt DESC LIMIT 20`
          : "SELECT kt.title, kt.status, kt.priority, kc.name as column_name FROM KanbanTask kt JOIN KanbanColumn kc ON kt.columnId = kc.id ORDER BY kt.createdAt DESC LIMIT 20";
        const tasks = queryDb(sql);
        if (tasks.length === 0) return 'Geen taken gevonden.';
        const lines = [filter ? `## Taken: "${filter}"\n` : '## Recente Taken\n'];
        for (const t of tasks) lines.push(`- **${t.title}** — ${t.status} | ${t.priority} | ${t.column_name}`);
        return lines.join('\n');
      } catch (e) { return `Tasks fout: ${e.message}`; }
    }
    case 'doctor': {
      const checks = [];
      try { const r = queryDb("SELECT COUNT(*) as n FROM User"); checks.push({ name: 'Database', ok: true, detail: `${r[0]?.n || 0} gebruikers` }); } catch { checks.push({ name: 'Database', ok: false, detail: 'Niet bereikbaar' }); }
      try { const r = queryDb("SELECT COUNT(*) as n FROM KnowledgeFile WHERE type = 'file'"); checks.push({ name: 'Knowledge Base', ok: true, detail: `${r[0]?.n || 0} documenten` }); } catch { checks.push({ name: 'Knowledge Base', ok: false, detail: 'Fout' }); }
      checks.push({ name: `Daemon (port ${PORT})`, ok: true, detail: 'Online' });
      const lines = ['## Platform Health Check\n'];
      for (const c of checks) lines.push(`${c.ok ? '✓' : '✗'} **${c.name}**: ${c.detail}`);
      lines.push(`\n**Resultaat:** ${checks.every(c => c.ok) ? 'Alles OK ✓' : 'Problemen gevonden ✗'}`);
      return lines.join('\n');
    }
    case 'session': {
      try {
        const usage = queryDb("SELECT model, SUM(inputTokens) as input, SUM(outputTokens) as output FROM UsageLog WHERE date(createdAt) = date('now') GROUP BY model");
        const lines = [`## Sessie Info\n\n**Daemon:** port ${PORT}`];
        for (const r of usage) { lines.push(`**Model:** ${r.model}`); lines.push(`**Tokens vandaag:** ${Number(r.input || 0).toLocaleString()} in + ${Number(r.output || 0).toLocaleString()} out`); }
        return lines.join('\n');
      } catch (e) { return `Session fout: ${e.message}`; }
    }
    case 'model': {
      try {
        const conn = getProviderConnection();
        if (!conn) return '## AI Model\n\nGeen provider geconfigureerd. Ga naar /admin voor setup.';
        return `## AI Model\n\n**Actieve provider:** ${conn.provider}\n\nWissel via Admin dashboard → AI Provider.`;
      } catch (e) { return `Model fout: ${e.message}`; }
    }
    case 'memory': return `## Agent Geheugen\n\nAgent memory is opgeslagen in CLAUDE.md bestanden.\n\n**Locaties:**\n- \`${COCREATORS_ROOT}/cocreatie-cli/CLAUDE.md\`\n- \`.claude/\` directory`;
    case 'skills': return '## Beschikbare Skills\n\n- cocreators-development-workflow\n- cocreators-chat-architecture\n- cocreators-self-testing\n- gstack-qa, gstack-browse, gstack-review, gstack-ship\n\nSkills staan in `.claude/skills/`.';
    case 'permissions': return '## Tool Permissions\n\n**Huidige tools (volledige toegang):**\n- read_file, write_file, edit_file\n- bash, glob_search, grep_search, listFiles\n- dbQuery\n\nPermission policies via `.claude/settings.json`.';
    case 'mcp': return '## MCP Servers\n\nMCP integratie is gepland in Fase 2 (PRD-16).\n\nVia MCP kun je externe tools koppelen.';
    case 'plugin': return '## Plugin Systeem\n\nPlugin marketplace is gepland in Fase 3 (PRD-16).';
    case 'install': return 'Gebruik `cocreatie /installeer` voor platform setup.';
    case 'init': return 'Gebruik `cocreatie /installeer` voor volledige setup.\n\nOf ga naar http://localhost:3000/setup voor de onboarding wizard.';
    case 'onboarding': return 'Open de onboarding wizard: http://localhost:3000/setup';
    case 'export': return 'Gebruik de export knop in de chat sidebar om gesprekken te exporteren.';
    case 'resume': {
      try {
        const sessions = queryDb("SELECT id, title, updatedAt FROM ChatSession WHERE archivedAt IS NULL ORDER BY updatedAt DESC LIMIT 5");
        if (sessions.length === 0) return 'Geen vorige sessies gevonden.';
        const lines = ['## Recente Sessies\n'];
        for (const s of sessions) { const date = new Date(s.updatedAt).toLocaleDateString('nl-NL'); lines.push(`- **${s.title || 'Naamloos'}** (${date})`); }
        lines.push('\nKlik op een sessie in de sidebar om verder te gaan.');
        return lines.join('\n');
      } catch (e) { return `Resume fout: ${e.message}`; }
    }
    case 'compact': return 'Session compaction is beschikbaar via de CLI: `cocreatie /compact`';
    case 'commit': return args.trim() ? `__GIT_COMMIT__:${args.trim()}` : 'Gebruik: /commit <message>\n\nVoorbeeld: `/commit fix: login bug opgelost`';
    case 'diff': return '__GIT_DIFF__';
    case 'branch': return args.trim() ? `__GIT_BRANCH_SWITCH__:${args.trim()}` : '__GIT_BRANCH_LIST__';
    case 'config': {
      try {
        const brand = queryDb("SELECT companyName, primaryColor FROM BrandConfig LIMIT 1");
        const lines = ['## Platform Configuratie\n'];
        if (brand.length > 0) { lines.push(`**Bedrijf:** ${brand[0].companyName || 'Niet ingesteld'}`); if (brand[0].primaryColor) lines.push(`**Kleur:** ${brand[0].primaryColor}`); }
        lines.push('\nWijzig via Admin dashboard → Instellingen.');
        return lines.join('\n');
      } catch (e) { return `Config fout: ${e.message}`; }
    }
    case 'plan':
    case 'review':
      return null; // pass through to AI with special context
    default:
      return `Onbekend command: /${name}\n\nTik /help voor alle commands.`;
  }
}

// ═══════════════════════════════════════════════════
//  Socket.IO — Streaming with tool loop
// ═══════════════════════════════════════════════════

io.on('connection', (socket) => {
  console.log(`[admin-chat] Connected — ${socket.id}`);
  let aborted = false;

  socket.on('message', async (data) => {
    const { content, chatId } = data;
    if (!content) return;
    aborted = false;

    // ── Slash Command Detection (claw-code pattern) ──────────────────────────
    const parsed = parseSlashCommand(content);
    if (parsed) {
      const cmdResult = executeSlashCommand(parsed.name, parsed.args);
      if (cmdResult !== null) {
        console.log(`[admin-chat] Command: /${parsed.name}`);
        socket.emit('text', { content: cmdResult, chatId });
        socket.emit('done', { chatId });
        return;
      }
      // null = pass through to AI (/plan, /review)
    }

    const conn = getProviderConnection();
    const config = createPiAiModel(conn);
    if (!config) {
      socket.emit('error', { error: 'No AI provider configured. Complete the onboarding first.', chatId });
      return;
    }

    console.log(`[admin-chat] Provider: ${config.provider} | Model: ${config.model.id}`);
    console.log(`[admin-chat] Message: "${content.slice(0, 80)}"`);
    console.log('[admin-chat] --- Response ---');

    // Build conversation context with live platform snapshot
    const platformContext = buildPlatformContext();
    const systemPrompt = platformContext
      ? `${SYSTEM_PROMPT_BASE}\n\n${platformContext}`
      : SYSTEM_PROMPT_BASE;

    const context = {
      systemPrompt,
      messages: [{ role: 'user', content: [{ type: 'text', text: content }] }],
      tools: TOOLS,
    };

    // Stream with tool loop (max 10 iterations)
    let iteration = 0;
    const maxIterations = 10;

    // Session compaction — same logic as claw-code-main/rust/crates/runtime/src/compact.rs
    const COMPACT_TOKEN_THRESHOLD = 8000;
    const COMPACT_PRESERVE_RECENT = 4;

    function estimateDaemonTokens(messages) {
      return messages.reduce((sum, m) => {
        const text = Array.isArray(m.content)
          ? m.content.map(b => b.text ?? JSON.stringify(b)).join(' ')
          : String(m.content ?? '');
        return sum + Math.floor(text.length / 4) + 1;
      }, 0);
    }

    function compactDaemonContext(messages) {
      if (messages.length <= COMPACT_PRESERVE_RECENT) return messages;
      const keepFrom = messages.length - COMPACT_PRESERVE_RECENT;
      const removed = messages.slice(0, keepFrom);
      const preserved = messages.slice(keepFrom);
      const userMsgs = removed.filter(m => m.role === 'user').length;
      const assistantMsgs = removed.filter(m => m.role === 'assistant').length;
      const toolMsgs = removed.filter(m => m.role === 'toolResult').length;
      const summaryLines = [
        'This session is being continued from earlier context. Summary of compacted messages:',
        `- Scope: ${removed.length} messages compacted (user=${userMsgs}, assistant=${assistantMsgs}, tool=${toolMsgs}).`,
      ];
      const recentRequests = removed
        .filter(m => m.role === 'user')
        .slice(-3)
        .map(m => {
          const text = Array.isArray(m.content)
            ? (m.content.find(b => b.type === 'text')?.text ?? '')
            : String(m.content ?? '');
          return text.slice(0, 160);
        });
      if (recentRequests.length > 0) {
        summaryLines.push('- Recent user requests:');
        recentRequests.forEach(r => summaryLines.push(`  - ${r}`));
      }
      return [
        { role: 'user', content: [{ type: 'text', text: summaryLines.join('\n') }] },
        ...preserved,
      ];
    }

    while (iteration < maxIterations && !aborted) {
      iteration++;

      // Auto-compact tool loop context when it grows too large
      if (
        context.messages.length > COMPACT_PRESERVE_RECENT &&
        estimateDaemonTokens(context.messages) >= COMPACT_TOKEN_THRESHOLD
      ) {
        const before = context.messages.length;
        context.messages = compactDaemonContext(context.messages);
        console.log(`[admin-chat] Context compacted: ${before} → ${context.messages.length} messages`);
      }

      try {
        const stream = streamSimple(config.model, context, {
          apiKey: config.apiKey,
          accountId: config.accountId,
          maxTokens: config.model.maxTokens,
        });

        let assistantContent = [];
        let lastTextLength = 0;

        for await (const event of stream) {
          if (aborted) break;

          // Pi-ai event types: text_delta, text_end, toolcall_start, toolcall_end, done, error
          if (event.type === 'text_delta') {
            // Incremental text — send delta to frontend + log
            const delta = event.delta;
            if (delta) {
              socket.emit('text', { content: delta, chatId });
              process.stdout.write(delta);
            }
            if (event.partial?.content) assistantContent = event.partial.content;
          }
          else if (event.type === 'text_end') {
            if (event.partial?.content) assistantContent = event.partial.content;
          }
          else if (event.type === 'toolcall_end') {
            if (event.partial?.content) assistantContent = event.partial.content;
          }
          else if (event.type === 'done') {
            assistantContent = event.message?.content || assistantContent;
          }
          else if (event.type === 'error') {
            const errMsg = event.error?.errorMessage || event.error?.message || 'Stream error';
            console.error('[admin-chat] Stream error:', errMsg);
            socket.emit('error', { error: errMsg, chatId });
            break;
          }
        }

        // pi-ai ToolCall uses type: 'toolCall' (not 'tool_use') and arguments (not input)
        // See: @mariozechner/pi-ai/dist/types.d.ts → ToolCall interface
        const toolCalls = assistantContent.filter(b => b.type === 'toolCall') || [];

        if (toolCalls.length === 0) {
          // No tool calls — we're done
          break;
        }

        // Add assistant message to context first
        context.messages.push({ role: 'assistant', content: assistantContent });

        // Execute tool calls and add each result as a ToolResultMessage
        // See: @mariozechner/pi-ai/dist/types.d.ts → ToolResultMessage interface
        for (const tc of toolCalls) {
          socket.emit('tool_use', { name: tc.name, input: tc.arguments, id: tc.id, chatId });
          console.log(`[admin-chat] Tool: ${tc.name}`);

          // Pre-hook (mirrors PreToolUse in hooks.ts)
          const canonical = TOOL_ALIASES[tc.name] ?? tc.name;
          const preResult = preToolUseHook(canonical, tc.arguments);
          if (preResult.denied) {
            socket.emit('tool_result', { tool_use_id: tc.id, result: `[denied] ${preResult.reason ?? 'hook blocked'}`, chatId });
            continue;
          }

          let toolResult;
          let isError = false;
          try {
            toolResult = executeToolCall(tc.name, tc.arguments);
          } catch (toolErr) {
            toolResult = `Error: ${toolErr.message}`;
            isError = true;
          }

          // Post-hook (mirrors PostToolUse in hooks.ts)
          postToolUseHook(canonical, tc.arguments, toolResult, isError);

          socket.emit('tool_result', { tool_use_id: tc.id, result: toolResult.slice(0, 1000), chatId });

          context.messages.push({
            role: 'toolResult',
            toolCallId: tc.id,
            toolName: tc.name,
            content: [{ type: 'text', text: toolResult }],
            isError: false,
            timestamp: Date.now(),
          });
        }

      } catch (err) {
        console.error(`[admin-chat] Error:`, err.message);
        socket.emit('error', { error: err.message, chatId });
        break;
      }
    }

    socket.emit('done', { chatId });
    console.log('\n[admin-chat] --- End Response ---');
    console.log(`[admin-chat] Done (${iteration} iterations)`);
  });

  socket.on('abort', () => { aborted = true; });
  socket.on('disconnect', () => console.log(`[admin-chat] Disconnected — ${socket.id}`));
});

// ═══════════════════════════════════════════════════
//  HTTP
// ═══════════════════════════════════════════════════

app.get('/api/cocreatie/health', (_req, res) => {
  const conn = getProviderConnection();
  res.json({ status: 'ok', uptime: process.uptime(), provider: conn?.provider || 'none', tools: TOOLS.length, commands: COMMAND_REGISTRY.size, cwd: COCREATORS_ROOT });
});

app.get('/api/cocreatie/commands', (_req, res) => {
  const cmds = [];
  for (const [name, def] of COMMAND_REGISTRY) cmds.push({ name, ...def });
  res.json({ commands: cmds, total: cmds.length });
});

server.listen(PORT, () => {
  const conn = getProviderConnection();
  console.log('');
  console.log('  ⚡ Admin Chat Server (pi-ai)');
  console.log(`  ├── HTTP:      http://localhost:${PORT}`);
  console.log(`  ├── Socket.IO: ws://localhost:${PORT}`);
  console.log(`  ├── Provider:  ${conn?.provider || 'none'} (${conn ? 'OAuth token from DB' : 'not configured'})`);
  console.log(`  ├── Tools:     ${TOOLS.length} loaded`);
  console.log(`  └── CWD:       ${COCREATORS_ROOT}`);
  console.log('');
});
