/**
 * COCREATORS Tool Registry
 *
 * Copied from claw-code-main/rust/crates/tools/src/lib.rs → TypeScript.
 * Structs: ToolManifestEntry, ToolSource, ToolSpec, GlobalToolRegistry.
 * mvp_tool_specs() translated from Rust ToolSpec vec to TypeScript array.
 * tools_snapshot.json (184 entries) imported as the full tool catalog.
 * COCREATORS-specific tools (dbQuery, listFiles) appended at the end.
 * Shared between Admin Chat daemon and Paperclip agents.
 */

import toolsSnapshot from '../reference_data/tools_snapshot.json';
import { runWithHooks, BuiltinHookContext } from './hooks';

// ---------------------------------------------------------------------------
// Types — translated from Rust structs in lib.rs
// ---------------------------------------------------------------------------

/** Mirrors Rust ToolSource enum */
export type ToolSource = 'base' | 'conditional';

/** Mirrors Rust ToolManifestEntry struct */
export interface ToolManifestEntry {
  name: string;
  source: ToolSource;
}

/** Permission levels — mirrors Rust PermissionMode enum */
export type PermissionMode = 'read_only' | 'workspace_write' | 'danger_full_access';

/** Mirrors Rust ToolSpec struct + optional execute handler */
export interface ToolSpec {
  name: string;
  description: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  inputSchema: Record<string, any>;
  requiredPermission: PermissionMode;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  execute?: (input: Record<string, any>) => Promise<string>;
}

/** One entry from claw-code-main/src/reference_data/tools_snapshot.json */
export interface ToolCatalogEntry {
  name: string;
  source_hint: string;
  responsibility: string;
}

// ---------------------------------------------------------------------------
// MVP tool specs — translated verbatim from mvp_tool_specs() in lib.rs
// ---------------------------------------------------------------------------

export function mvpToolSpecs(): ToolSpec[] {
  return [
    {
      name: 'bash',
      description: 'Execute a shell command in the current workspace.',
      inputSchema: {
        type: 'object',
        properties: {
          command: { type: 'string' },
          timeout: { type: 'integer', minimum: 1 },
          description: { type: 'string' },
          run_in_background: { type: 'boolean' },
          dangerouslyDisableSandbox: { type: 'boolean' },
        },
        required: ['command'],
        additionalProperties: false,
      },
      requiredPermission: 'danger_full_access',
    },
    {
      name: 'read_file',
      description: 'Read a text file from the workspace.',
      inputSchema: {
        type: 'object',
        properties: {
          path: { type: 'string' },
          offset: { type: 'integer', minimum: 0 },
          limit: { type: 'integer', minimum: 1 },
        },
        required: ['path'],
        additionalProperties: false,
      },
      requiredPermission: 'read_only',
    },
    {
      name: 'write_file',
      description: 'Write a text file in the workspace.',
      inputSchema: {
        type: 'object',
        properties: {
          path: { type: 'string' },
          content: { type: 'string' },
        },
        required: ['path', 'content'],
        additionalProperties: false,
      },
      requiredPermission: 'workspace_write',
    },
    {
      name: 'edit_file',
      description: 'Replace text in a workspace file.',
      inputSchema: {
        type: 'object',
        properties: {
          path: { type: 'string' },
          old_string: { type: 'string' },
          new_string: { type: 'string' },
          replace_all: { type: 'boolean' },
        },
        required: ['path', 'old_string', 'new_string'],
        additionalProperties: false,
      },
      requiredPermission: 'workspace_write',
    },
    {
      name: 'glob_search',
      description: 'Find files by glob pattern.',
      inputSchema: {
        type: 'object',
        properties: {
          pattern: { type: 'string' },
          path: { type: 'string' },
        },
        required: ['pattern'],
        additionalProperties: false,
      },
      requiredPermission: 'read_only',
    },
    {
      name: 'grep_search',
      description: 'Search file contents with a regex pattern.',
      inputSchema: {
        type: 'object',
        properties: {
          pattern: { type: 'string' },
          path: { type: 'string' },
          glob: { type: 'string' },
          output_mode: { type: 'string' },
          '-B': { type: 'integer', minimum: 0 },
          '-A': { type: 'integer', minimum: 0 },
          '-C': { type: 'integer', minimum: 0 },
          context: { type: 'integer', minimum: 0 },
          '-n': { type: 'boolean' },
          '-i': { type: 'boolean' },
          type: { type: 'string' },
          head_limit: { type: 'integer', minimum: 1 },
          offset: { type: 'integer', minimum: 0 },
          multiline: { type: 'boolean' },
        },
        required: ['pattern'],
        additionalProperties: false,
      },
      requiredPermission: 'read_only',
    },
    {
      name: 'WebFetch',
      description: 'Fetch a URL, convert it into readable text, and answer a prompt about it.',
      inputSchema: {
        type: 'object',
        properties: {
          url: { type: 'string', format: 'uri' },
          prompt: { type: 'string' },
        },
        required: ['url', 'prompt'],
        additionalProperties: false,
      },
      requiredPermission: 'read_only',
    },
    {
      name: 'WebSearch',
      description: 'Search the web for current information and return cited results.',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string', minLength: 2 },
          allowed_domains: { type: 'array', items: { type: 'string' } },
          blocked_domains: { type: 'array', items: { type: 'string' } },
        },
        required: ['query'],
        additionalProperties: false,
      },
      requiredPermission: 'read_only',
    },
    {
      name: 'TodoWrite',
      description: 'Update the structured task list for the current session.',
      inputSchema: {
        type: 'object',
        properties: {
          todos: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                content: { type: 'string' },
                activeForm: { type: 'string' },
                status: { type: 'string', enum: ['pending', 'in_progress', 'completed'] },
              },
              required: ['content', 'activeForm', 'status'],
              additionalProperties: false,
            },
          },
        },
        required: ['todos'],
        additionalProperties: false,
      },
      requiredPermission: 'workspace_write',
    },
    {
      name: 'Skill',
      description: 'Load a local skill definition and its instructions.',
      inputSchema: {
        type: 'object',
        properties: {
          skill: { type: 'string' },
          args: { type: 'string' },
        },
        required: ['skill'],
        additionalProperties: false,
      },
      requiredPermission: 'read_only',
    },
    {
      name: 'Agent',
      description: 'Launch a specialized agent task and persist its handoff metadata.',
      inputSchema: {
        type: 'object',
        properties: {
          description: { type: 'string' },
          prompt: { type: 'string' },
          subagent_type: { type: 'string' },
          name: { type: 'string' },
          model: { type: 'string' },
        },
        required: ['description', 'prompt'],
        additionalProperties: false,
      },
      requiredPermission: 'danger_full_access',
    },
    {
      name: 'ToolSearch',
      description: 'Search for deferred or specialized tools by exact name or keywords.',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string' },
          max_results: { type: 'integer', minimum: 1 },
        },
        required: ['query'],
        additionalProperties: false,
      },
      requiredPermission: 'read_only',
    },
    {
      name: 'NotebookEdit',
      description: 'Replace, insert, or delete a cell in a Jupyter notebook.',
      inputSchema: {
        type: 'object',
        properties: {
          notebook_path: { type: 'string' },
          cell_id: { type: 'string' },
          new_source: { type: 'string' },
          cell_type: { type: 'string', enum: ['code', 'markdown'] },
          edit_mode: { type: 'string', enum: ['replace', 'insert', 'delete'] },
        },
        required: ['notebook_path'],
        additionalProperties: false,
      },
      requiredPermission: 'workspace_write',
    },
    {
      name: 'Sleep',
      description: 'Wait for a specified duration without holding a shell process.',
      inputSchema: {
        type: 'object',
        properties: {
          duration_ms: { type: 'integer', minimum: 0 },
        },
        required: ['duration_ms'],
        additionalProperties: false,
      },
      requiredPermission: 'read_only',
    },
    {
      name: 'SendUserMessage',
      description: 'Send a message to the user.',
      inputSchema: {
        type: 'object',
        properties: {
          message: { type: 'string' },
          attachments: { type: 'array', items: { type: 'string' } },
          status: { type: 'string', enum: ['normal', 'proactive'] },
        },
        required: ['message', 'status'],
        additionalProperties: false,
      },
      requiredPermission: 'read_only',
    },
    {
      name: 'Config',
      description: 'Get or set Claw Code settings.',
      inputSchema: {
        type: 'object',
        properties: {
          setting: { type: 'string' },
          value: { type: ['string', 'boolean', 'number'] },
        },
        required: ['setting'],
        additionalProperties: false,
      },
      requiredPermission: 'workspace_write',
    },
    {
      name: 'StructuredOutput',
      description: 'Return structured output in the requested format.',
      inputSchema: {
        type: 'object',
        additionalProperties: true,
      },
      requiredPermission: 'read_only',
    },
    {
      name: 'REPL',
      description: 'Execute code in a REPL-like subprocess.',
      inputSchema: {
        type: 'object',
        properties: {
          code: { type: 'string' },
          language: { type: 'string' },
          timeout_ms: { type: 'integer', minimum: 1 },
        },
        required: ['code', 'language'],
        additionalProperties: false,
      },
      requiredPermission: 'danger_full_access',
    },
    {
      name: 'PowerShell',
      description: 'Execute a PowerShell command with optional timeout.',
      inputSchema: {
        type: 'object',
        properties: {
          command: { type: 'string' },
          timeout: { type: 'integer', minimum: 1 },
          description: { type: 'string' },
          run_in_background: { type: 'boolean' },
        },
        required: ['command'],
        additionalProperties: false,
      },
      requiredPermission: 'danger_full_access',
    },
  ];
}

// ---------------------------------------------------------------------------
// COCREATORS-specific tools — Admin Chat daemon tools (server.js) migrated here
// These extend the MVP set for COCREATORS's knowledge base and database context.
// ---------------------------------------------------------------------------

export const COCREATORS_TOOLS: ToolSpec[] = [
  {
    name: 'listFiles',
    description: 'List directory contents in the COCREATORS project.',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Directory path relative to project root' },
      },
      additionalProperties: false,
    },
    requiredPermission: 'read_only',
  },
  {
    name: 'dbQuery',
    description: 'Query the COCREATORS SQLite database. Read-only SELECT or simple UPDATE/INSERT.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'SQL query' },
      },
      required: ['query'],
      additionalProperties: false,
    },
    requiredPermission: 'workspace_write',
  },
];

// ---------------------------------------------------------------------------
// Priority tools — from task description (AgentTool group)
// Sub-tool specs for the agent orchestration system.
// Sourced from tools_snapshot.json entries in tools/AgentTool/.
// ---------------------------------------------------------------------------

export const AGENT_PRIORITY_TOOLS: ToolSpec[] = [
  {
    name: 'agentMemory',
    description: 'Read and write persistent memory for the current agent session.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['read', 'write', 'append', 'clear'] },
        key: { type: 'string' },
        value: { type: 'string' },
      },
      required: ['action'],
      additionalProperties: false,
    },
    requiredPermission: 'workspace_write',
  },
  {
    name: 'forkSubagent',
    description: 'Fork a new subagent from the current agent context to handle a parallel task.',
    inputSchema: {
      type: 'object',
      properties: {
        prompt: { type: 'string' },
        model: { type: 'string' },
        maxTurns: { type: 'integer', minimum: 1 },
        tools: { type: 'array', items: { type: 'string' } },
      },
      required: ['prompt'],
      additionalProperties: false,
    },
    requiredPermission: 'danger_full_access',
  },
  {
    name: 'runAgent',
    description: 'Run a named agent with a given task and return its output.',
    inputSchema: {
      type: 'object',
      properties: {
        agentId: { type: 'string' },
        task: { type: 'string' },
        context: { type: 'string' },
      },
      required: ['agentId', 'task'],
      additionalProperties: false,
    },
    requiredPermission: 'danger_full_access',
  },
  {
    name: 'planAgent',
    description: 'Software architect agent for designing implementation plans.',
    inputSchema: {
      type: 'object',
      properties: {
        description: { type: 'string' },
        prompt: { type: 'string' },
      },
      required: ['description', 'prompt'],
      additionalProperties: false,
    },
    requiredPermission: 'danger_full_access',
  },
  {
    name: 'verificationAgent',
    description: 'Verification agent that checks work before completion.',
    inputSchema: {
      type: 'object',
      properties: {
        description: { type: 'string' },
        prompt: { type: 'string' },
      },
      required: ['description', 'prompt'],
      additionalProperties: false,
    },
    requiredPermission: 'danger_full_access',
  },
  {
    name: 'exploreAgent',
    description: 'Fast agent specialized for exploring codebases.',
    inputSchema: {
      type: 'object',
      properties: {
        description: { type: 'string' },
        prompt: { type: 'string' },
      },
      required: ['description', 'prompt'],
      additionalProperties: false,
    },
    requiredPermission: 'read_only',
  },
];

// ---------------------------------------------------------------------------
// Tool name aliases — from normalize_allowed_tools() in lib.rs
// ---------------------------------------------------------------------------

const TOOL_ALIASES: Record<string, string> = {
  read: 'read_file',
  write: 'write_file',
  edit: 'edit_file',
  glob: 'glob_search',
  grep: 'grep_search',
  // Admin chat daemon aliases
  readFile: 'read_file',
  writeFile: 'write_file',
  editFile: 'edit_file',
};

// ---------------------------------------------------------------------------
// GlobalToolRegistry — translated from Rust GlobalToolRegistry impl
// ---------------------------------------------------------------------------

export class GlobalToolRegistry {
  private specs: Map<string, ToolSpec>;
  // All 184 entries from tools_snapshot.json
  readonly catalog: ToolCatalogEntry[];

  private constructor(specs: ToolSpec[]) {
    this.specs = new Map(specs.map(s => [s.name, s]));
    this.catalog = toolsSnapshot as ToolCatalogEntry[];
  }

  /** Factory: built-in tools only — mirrors GlobalToolRegistry::builtin() */
  static builtin(): GlobalToolRegistry {
    return new GlobalToolRegistry([
      ...mvpToolSpecs(),
      ...COCREATORS_TOOLS,
      ...AGENT_PRIORITY_TOOLS,
    ]);
  }

  /** Register an additional tool at runtime (plugin tools, MCP tools). */
  registerTool(spec: ToolSpec): void {
    if (this.specs.has(spec.name)) {
      throw new Error(`tool '${spec.name}' conflicts with an existing tool name`);
    }
    this.specs.set(spec.name, spec);
  }

  /** List all registered tool specs. Mirrors GlobalToolRegistry::entries(). */
  listTools(allowedTools?: Set<string>): ToolSpec[] {
    const all = Array.from(this.specs.values());
    if (!allowedTools) return all;
    return all.filter(s => allowedTools.has(s.name));
  }

  /** Return tool definitions for Claude API calls. Mirrors definitions(). */
  definitions(allowedTools?: Set<string>): Array<{ name: string; description: string; input_schema: Record<string, unknown> }> {
    return this.listTools(allowedTools).map(s => ({
      name: s.name,
      description: s.description,
      input_schema: s.inputSchema,
    }));
  }

  /** Return permission specs. Mirrors permission_specs(). */
  permissionSpecs(allowedTools?: Set<string>): Array<[string, PermissionMode]> {
    return this.listTools(allowedTools).map(s => [s.name, s.requiredPermission]);
  }

  /** Resolve a tool name including aliases. Mirrors normalize_allowed_tools(). */
  resolveToolName(name: string): string {
    return TOOL_ALIASES[name] ?? name;
  }

  /** Execute a registered tool by name. Mirrors execute() + execute_tool().
   *  Runs the full hook pipeline (PreToolUse → execute → PostToolUse) before
   *  returning. Pass ctx with userId/sessionId for builtin hooks (cost, audit, budget). */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async executeTool(name: string, input: Record<string, any>, ctx: BuiltinHookContext = {}): Promise<string> {
    const canonical = this.resolveToolName(name);
    const spec = this.specs.get(canonical);
    if (!spec) {
      throw new Error(`unsupported tool: ${name}`);
    }
    if (!spec.execute) {
      throw new Error(`tool '${canonical}' has no execute handler registered`);
    }

    const { result, denied, messages } = await runWithHooks(
      canonical,
      input,
      () => spec.execute!(input),
      ctx,
    );

    if (denied) {
      throw new Error(`Tool '${canonical}' geblokkeerd door hook: ${messages.join('; ')}`);
    }

    return result!;
  }

  /** Check if a tool is registered. */
  hasTool(name: string): boolean {
    return this.specs.has(this.resolveToolName(name));
  }

  /** Get a specific tool spec. */
  getTool(name: string): ToolSpec | undefined {
    return this.specs.get(this.resolveToolName(name));
  }
}

// ---------------------------------------------------------------------------
// Singleton registry — shared instance for Admin Chat + Paperclip agents
// ---------------------------------------------------------------------------

let _registry: GlobalToolRegistry | null = null;

export function getToolRegistry(): GlobalToolRegistry {
  if (!_registry) {
    _registry = GlobalToolRegistry.builtin();
  }
  return _registry;
}

/** Reset registry (for tests). */
export function resetToolRegistry(): void {
  _registry = null;
}

// ---------------------------------------------------------------------------
// Admin Chat tool names — the 8 tools from cocreatie-cli/server.js TOOLS array
// Listed here as the canonical names so server.js and this registry stay in sync.
// ---------------------------------------------------------------------------

export const ADMIN_CHAT_TOOL_NAMES = [
  'read_file',    // was: readFile
  'write_file',   // was: writeFile
  'edit_file',    // was: editFile
  'bash',
  'glob_search',  // was: glob
  'grep_search',  // was: grep
  'listFiles',
  'dbQuery',
] as const;

export type AdminChatToolName = typeof ADMIN_CHAT_TOOL_NAMES[number];
