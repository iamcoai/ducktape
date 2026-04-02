/**
 * MCP Naming Utilities — translated from Rust to TypeScript
 *
 * Source: claw-code-main/rust/crates/runtime/src/mcp.rs
 * Functions: normalize_name_for_mcp, mcp_tool_prefix, mcp_tool_name
 */

const CLAUDEAI_SERVER_PREFIX = 'claude.ai ';

/** Normalize a server or tool name for use in MCP tool identifiers.
 *  Transliteration of normalize_name_for_mcp() from mcp.rs.
 */
export function normalizeNameForMcp(name: string): string {
  let normalized = Array.from(name)
    .map((ch) => (/[a-zA-Z0-9_-]/.test(ch) ? ch : '_'))
    .join('');

  if (name.startsWith(CLAUDEAI_SERVER_PREFIX)) {
    normalized = collapseUnderscores(normalized).replace(/^_+|_+$/g, '');
  }

  return normalized;
}

/** Returns the tool prefix for a given MCP server name.
 *  Mirrors mcp_tool_prefix() from mcp.rs.
 *  Example: "github.com" → "mcp__github_com__"
 */
export function mcpToolPrefix(serverName: string): string {
  return `mcp__${normalizeNameForMcp(serverName)}__`;
}

/** Returns the fully qualified MCP tool name.
 *  Mirrors mcp_tool_name() from mcp.rs.
 *  Example: mcpToolName("github.com", "search") → "mcp__github_com__search"
 */
export function mcpToolName(serverName: string, toolName: string): string {
  return `${mcpToolPrefix(serverName)}${normalizeNameForMcp(toolName)}`;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function collapseUnderscores(value: string): string {
  let result = '';
  let lastWasUnderscore = false;
  for (const ch of value) {
    if (ch === '_') {
      if (!lastWasUnderscore) result += ch;
      lastWasUnderscore = true;
    } else {
      result += ch;
      lastWasUnderscore = false;
    }
  }
  return result;
}
