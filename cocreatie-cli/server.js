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
const SOLARIF_ROOT = process.env.SOLARIF_ROOT || path.join(__dirname, '..', 'app');

const app = express();
const server = http.createServer(app);
const io = new SocketServer(server, { cors: { origin: '*' }, pingTimeout: 120000 });
app.use(cors());
app.use(express.json());

// ═══════════════════════════════════════════════════
//  Decrypt — same AES-256-GCM as app/src/lib/encryption.ts
// ═══════════════════════════════════════════════════

function decrypt(ciphertext) {
  const secret = process.env.NEXTAUTH_SECRET || 'solarif-dev-secret-change-in-production';
  const salt = Buffer.from('solarif-static-salt-v1');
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
    const dbPath = path.join(SOLARIF_ROOT, 'prisma', 'dev.db');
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

function executeToolCall(name, input) {
  try {
    switch (name) {
      case 'readFile': {
        const fullPath = path.resolve(SOLARIF_ROOT, input.path);
        const content = fs.readFileSync(fullPath, 'utf8');
        return content.length > 10000 ? content.slice(0, 10000) + '\n...[truncated]' : content;
      }
      case 'writeFile': {
        const fullPath = path.resolve(SOLARIF_ROOT, input.path);
        const dir = path.dirname(fullPath);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(fullPath, input.content);
        return `Written: ${input.path} (${input.content.length} chars)`;
      }
      case 'editFile': {
        const fullPath = path.resolve(SOLARIF_ROOT, input.path);
        const content = fs.readFileSync(fullPath, 'utf8');
        if (!content.includes(input.oldString)) return `Error: string not found in ${input.path}`;
        fs.writeFileSync(fullPath, content.replace(input.oldString, input.newString));
        return `Edited: ${input.path}`;
      }
      case 'bash': {
        const output = execSync(input.command, { cwd: SOLARIF_ROOT, encoding: 'utf8', timeout: 30000, maxBuffer: 1024 * 1024 });
        return output.length > 5000 ? output.slice(0, 5000) + '\n...[truncated]' : output || '(no output)';
      }
      case 'glob': {
        return execSync(`find . -path "./${input.pattern}" -type f | head -50`, { cwd: SOLARIF_ROOT, encoding: 'utf8', timeout: 10000 }) || 'No files found';
      }
      case 'grep': {
        const target = input.path || 'src/';
        return execSync(`grep -rn "${input.pattern.replace(/"/g, '\\"')}" "${target}" --include="*.ts" --include="*.tsx" --include="*.js" | head -30`, { cwd: SOLARIF_ROOT, encoding: 'utf8', timeout: 10000 }) || 'No matches';
      }
      case 'listFiles': {
        return execSync(`ls -la "${input.path || '.'}"`, { cwd: SOLARIF_ROOT, encoding: 'utf8', timeout: 5000 });
      }
      case 'dbQuery': {
        const dbPath = path.join(SOLARIF_ROOT, 'prisma', 'dev.db');
        return execSync(`sqlite3 -json "${dbPath}" "${input.query.replace(/"/g, '\\"')}"`, { encoding: 'utf8', timeout: 10000 }) || '[]';
      }
      default:
        return `Unknown tool: ${name}`;
    }
  } catch (e) {
    return `Error: ${e.message}`;
  }
}

// Pi-ai tool definitions — pi-ai Tool interface uses `parameters` (not `inputSchema`)
// See: @mariozechner/pi-ai/dist/types.d.ts → Tool.parameters
// See: openai-responses-shared.js → convertResponsesTools reads tool.parameters
const TOOLS = [
  { name: 'readFile', description: 'Read a file from the project', parameters: { type: 'object', properties: { path: { type: 'string', description: 'File path relative to project root' } }, required: ['path'] } },
  { name: 'writeFile', description: 'Write content to a file', parameters: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' } }, required: ['path', 'content'] } },
  { name: 'editFile', description: 'Replace a string in a file', parameters: { type: 'object', properties: { path: { type: 'string' }, oldString: { type: 'string' }, newString: { type: 'string' } }, required: ['path', 'oldString', 'newString'] } },
  { name: 'bash', description: 'Execute a bash command', parameters: { type: 'object', properties: { command: { type: 'string' } }, required: ['command'] } },
  { name: 'glob', description: 'Find files by pattern', parameters: { type: 'object', properties: { pattern: { type: 'string' } }, required: ['pattern'] } },
  { name: 'grep', description: 'Search code for a pattern', parameters: { type: 'object', properties: { pattern: { type: 'string' }, path: { type: 'string' } }, required: ['pattern'] } },
  { name: 'listFiles', description: 'List directory contents', parameters: { type: 'object', properties: { path: { type: 'string' } } } },
  { name: 'dbQuery', description: 'Query the SQLite database', parameters: { type: 'object', properties: { query: { type: 'string', description: 'SQL query' } }, required: ['query'] } },
];

// ═══════════════════════════════════════════════════
//  Platform Context — live snapshot from SQLite
// ═══════════════════════════════════════════════════

function queryDb(sql) {
  try {
    const dbPath = path.join(SOLARIF_ROOT, 'prisma', 'dev.db');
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

const SYSTEM_PROMPT_BASE = `You are Admin Chat, the AI workspace assistant for the SOLARIF platform.
You have full access to project files, terminal, and database via tools.
Project root: ${SOLARIF_ROOT}
Framework: Next.js 15, TypeScript, Tailwind, Prisma (SQLite)
Always explain what you're doing. Use tools to accomplish tasks.`;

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

    while (iteration < maxIterations && !aborted) {
      iteration++;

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

          const toolResult = executeToolCall(tc.name, tc.arguments);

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
  res.json({ status: 'ok', uptime: process.uptime(), provider: conn?.provider || 'none', tools: TOOLS.length, cwd: SOLARIF_ROOT });
});

server.listen(PORT, () => {
  const conn = getProviderConnection();
  console.log('');
  console.log('  ⚡ Admin Chat Server (pi-ai)');
  console.log(`  ├── HTTP:      http://localhost:${PORT}`);
  console.log(`  ├── Socket.IO: ws://localhost:${PORT}`);
  console.log(`  ├── Provider:  ${conn?.provider || 'none'} (${conn ? 'OAuth token from DB' : 'not configured'})`);
  console.log(`  ├── Tools:     ${TOOLS.length} loaded`);
  console.log(`  └── CWD:       ${SOLARIF_ROOT}`);
  console.log('');
});
