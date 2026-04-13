/**
 * Per-agent tool allowlist enforcement.
 * Determines which tools an agent (interactive or autonomous) may use.
 */
import type { ToolName } from './definitions';

const ROLE_DEFAULTS: Record<string, ToolName[]> = {
  interactive: ['readFile', 'writeFile', 'editFile', 'bash', 'glob', 'grep', 'listFiles', 'dbQuery'],
  readonly: ['readFile', 'glob', 'grep', 'listFiles', 'dbQuery'],
  writer: ['readFile', 'writeFile', 'editFile', 'glob', 'grep', 'listFiles', 'dbQuery'],
  full: ['readFile', 'writeFile', 'editFile', 'bash', 'glob', 'grep', 'listFiles', 'dbQuery'],
  'wiki-only': ['readFile', 'writeFile', 'editFile', 'glob', 'grep', 'listFiles'],
};

export function getAllowedTools(
  agentToolsJson?: string | null,
  fallbackRole: string = 'interactive',
): ToolName[] {
  if (agentToolsJson) {
    try {
      const parsed = JSON.parse(agentToolsJson);
      if (Array.isArray(parsed.allowedTools)) {
        return parsed.allowedTools.filter((t: string) =>
          (ROLE_DEFAULTS.interactive as string[]).includes(t),
        ) as ToolName[];
      }
      if (parsed.policyScope && ROLE_DEFAULTS[parsed.policyScope]) {
        return ROLE_DEFAULTS[parsed.policyScope];
      }
    } catch {}
  }
  return ROLE_DEFAULTS[fallbackRole] || ROLE_DEFAULTS.interactive;
}

export function isToolAllowed(tool: ToolName, allowed: ToolName[]): boolean {
  return allowed.includes(tool);
}
