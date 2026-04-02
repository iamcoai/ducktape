/**
 * Plugin System — ported from claw-code-main/rust/crates/plugins/src/lib.rs
 *
 * 1:1 TypeScript translation of:
 *   PluginKind, PluginPermission, PluginToolPermission
 *   PluginHooks, PluginLifecycle
 *   PluginManifest, PluginToolManifest, PluginCommandManifest, PluginToolDefinition
 *   PluginMetadata, InstalledPlugin (= InstalledPluginRecord)
 *   PluginRegistry (= InstalledPluginRegistry)
 *   HookEvent, HookRunResult, HookRunner
 *   PluginLifecyclePhase
 */

// ─── Enums / Union Types ─────────────────────────────────────────────────────

/** Matches Rust enum PluginKind { Builtin, Bundled, External } */
export type PluginKind = 'builtin' | 'bundled' | 'external'

/** Matches Rust enum PluginPermission { Read, Write, Execute } */
export type PluginPermission = 'read' | 'write' | 'execute'

/** Matches Rust enum PluginToolPermission { ReadOnly, WorkspaceWrite, DangerFullAccess } */
export type PluginToolPermission = 'read-only' | 'workspace-write' | 'danger-full-access'

/** Matches Rust enum HookEvent { PreToolUse, PostToolUse } */
export type HookEvent = 'PreToolUse' | 'PostToolUse'

/** Matches Rust PluginLifecyclePhase (install → validate → enable → update → uninstall) */
export type PluginLifecyclePhase =
  | 'install'
  | 'validate'
  | 'enable'
  | 'update'
  | 'disable'
  | 'uninstall'

// ─── Hooks ───────────────────────────────────────────────────────────────────

/** Matches Rust struct PluginHooks { pre_tool_use: Vec<String>, post_tool_use: Vec<String> } */
export interface PluginHooks {
  PreToolUse?: string[]
  PostToolUse?: string[]
}

// ─── Lifecycle ───────────────────────────────────────────────────────────────

/** Matches Rust struct PluginLifecycle { init: Vec<String>, shutdown: Vec<String> } */
export interface PluginLifecycle {
  Init?: string[]
  Shutdown?: string[]
}

// ─── Tool Definition ─────────────────────────────────────────────────────────

/** Matches Rust struct PluginToolDefinition { name, description, input_schema } */
export interface PluginToolDefinition {
  name: string
  description?: string
  inputSchema: Record<string, unknown>
}

/** Matches Rust struct PluginToolManifest (extends PluginToolDefinition with command/args/permission) */
export interface PluginToolManifest extends PluginToolDefinition {
  command: string
  args?: string[]
  requiredPermission?: PluginToolPermission
}

// ─── Command Manifest ────────────────────────────────────────────────────────

/** Matches Rust struct PluginCommandManifest { name, description, command } */
export interface PluginCommandManifest {
  name: string
  description: string
  command: string
}

// ─── Plugin Manifest (plugin.json) ───────────────────────────────────────────

/**
 * Matches Rust struct PluginManifest.
 * This is what lives in .claw-plugin/plugin.json (example-bundled/plugin.json).
 */
export interface PluginManifest {
  name: string
  version: string
  description: string
  permissions?: PluginPermission[]
  defaultEnabled?: boolean
  hooks?: PluginHooks
  lifecycle?: PluginLifecycle
  tools?: PluginToolManifest[]
  commands?: PluginCommandManifest[]
}

// ─── Plugin Metadata ─────────────────────────────────────────────────────────

/** Matches Rust struct PluginMetadata */
export interface PluginMetadata {
  id: string
  name: string
  version: string
  description: string
  kind: PluginKind
  source: string
  defaultEnabled: boolean
}

// ─── Installed Plugin (DB record) ────────────────────────────────────────────

/**
 * Matches Rust struct InstalledPluginRecord.
 * Stored in the Plugin Prisma model with manifest as JSON string.
 */
export interface InstalledPlugin {
  id: string
  name: string
  version: string
  description: string
  kind: PluginKind
  source: string
  manifest: PluginManifest
  enabled: boolean
  installedAt: Date
  updatedAt: Date
}

// ─── Plugin Install Source ────────────────────────────────────────────────────

/** Matches Rust enum PluginInstallSource { LocalPath, GitUrl } */
export type PluginInstallSource =
  | { type: 'local_path'; path: string }
  | { type: 'git_url'; url: string }

// ─── Plugin Registry ─────────────────────────────────────────────────────────

/**
 * Matches Rust struct InstalledPluginRegistry { plugins: BTreeMap<String, InstalledPluginRecord> }.
 * Aggregates hooks from all enabled plugins (mirrors aggregated_hooks()).
 */
export class PluginRegistry {
  private readonly plugins: Map<string, InstalledPlugin>

  constructor(plugins: InstalledPlugin[] = []) {
    this.plugins = new Map()
    for (const p of plugins) {
      this.plugins.set(p.id, p)
    }
  }

  get(id: string): InstalledPlugin | undefined {
    return this.plugins.get(id)
  }

  list(): InstalledPlugin[] {
    return Array.from(this.plugins.values())
  }

  enabled(): InstalledPlugin[] {
    return this.list().filter((p) => p.enabled)
  }

  /** Mirrors Rust PluginRegistry::aggregated_hooks() */
  aggregatedHooks(): PluginHooks {
    const preToolUse: string[] = []
    const postToolUse: string[] = []
    for (const plugin of this.enabled()) {
      if (plugin.manifest.hooks?.PreToolUse) {
        preToolUse.push(...plugin.manifest.hooks.PreToolUse)
      }
      if (plugin.manifest.hooks?.PostToolUse) {
        postToolUse.push(...plugin.manifest.hooks.PostToolUse)
      }
    }
    return { PreToolUse: preToolUse, PostToolUse: postToolUse }
  }
}

// ─── Hook Run Result ─────────────────────────────────────────────────────────

/** Matches Rust struct HookRunResult { denied: bool, messages: Vec<String> } */
export interface HookRunResult {
  denied: boolean
  messages: string[]
}

// ─── Hook Runner ─────────────────────────────────────────────────────────────

/**
 * Mirrors Rust struct HookRunner.
 *
 * Note: In the browser/Next.js context hooks are shell scripts — actual execution
 * happens in the cocreatie-cli Node.js daemon (server.js).
 * This class tracks which hooks are registered and what events they respond to.
 */
export class HookRunner {
  private readonly hooks: PluginHooks

  constructor(hooks: PluginHooks) {
    this.hooks = hooks
  }

  static fromRegistry(registry: PluginRegistry): HookRunner {
    return new HookRunner(registry.aggregatedHooks())
  }

  /** Mirrors Rust HookRunner::run_pre_tool_use() */
  runPreToolUse(toolName: string): HookRunResult {
    const hooks = this.hooks.PreToolUse ?? []
    return {
      denied: false,
      messages: hooks.map((h) => `PreToolUse [${toolName}]: ${h}`),
    }
  }

  /** Mirrors Rust HookRunner::run_post_tool_use() */
  runPostToolUse(toolName: string, isError: boolean): HookRunResult {
    const hooks = this.hooks.PostToolUse ?? []
    return {
      denied: false,
      messages: hooks.map((h) =>
        `PostToolUse [${toolName}]${isError ? ' (error)' : ''}: ${h}`
      ),
    }
  }

  hasHooks(): boolean {
    return (
      (this.hooks.PreToolUse?.length ?? 0) > 0 ||
      (this.hooks.PostToolUse?.length ?? 0) > 0
    )
  }
}

// ─── Manifest Parser ─────────────────────────────────────────────────────────

/** Parse a raw JSON object into a validated PluginManifest */
export function parsePluginManifest(raw: unknown): PluginManifest {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Plugin manifest must be an object')
  }
  const obj = raw as Record<string, unknown>
  if (typeof obj.name !== 'string' || !obj.name) {
    throw new Error('Plugin manifest requires a non-empty "name"')
  }
  if (typeof obj.version !== 'string' || !obj.version) {
    throw new Error('Plugin manifest requires a non-empty "version"')
  }
  if (typeof obj.description !== 'string' || !obj.description) {
    throw new Error('Plugin manifest requires a non-empty "description"')
  }
  return obj as unknown as PluginManifest
}
