/**
 * MCP Client Transport Types — translated from Rust to TypeScript
 *
 * Source: claw-code-main/rust/crates/runtime/src/mcp_client.rs
 * Types: McpClientTransport, McpStdioTransport, McpRemoteTransport, McpClientBootstrap
 */

import { mcpToolPrefix, normalizeNameForMcp } from './utils';

// ─── Transport variants ───────────────────────────────────────────────────────

export interface McpStdioTransport {
  kind: 'stdio';
  command: string;
  args: string[];
  env: Record<string, string>;
}

export interface McpRemoteTransport {
  kind: 'sse' | 'http' | 'ws';
  url: string;
  headers: Record<string, string>;
  headersHelper?: string;
  auth: McpClientAuth;
}

export interface McpSdkTransport {
  kind: 'sdk';
  name: string;
}

export interface McpManagedProxyTransport {
  kind: 'managed_proxy';
  url: string;
  id: string;
}

export type McpClientTransport =
  | McpStdioTransport
  | McpRemoteTransport
  | McpSdkTransport
  | McpManagedProxyTransport;

// ─── Auth ─────────────────────────────────────────────────────────────────────

export type McpClientAuth =
  | { kind: 'none' }
  | { kind: 'oauth'; clientId?: string; callbackPort?: number; authServerMetadataUrl?: string };

export function requiresUserAuth(auth: McpClientAuth): boolean {
  return auth.kind === 'oauth';
}

// ─── Server config (persisted in DB) ─────────────────────────────────────────

export interface McpServerConfig {
  transport: 'stdio' | 'sse' | 'http' | 'ws';
  // stdio fields
  command?: string;
  args?: string[];
  env?: Record<string, string>;
  // remote fields
  url?: string;
  headers?: Record<string, string>;
}

// ─── Bootstrap ───────────────────────────────────────────────────────────────

/** Mirrors McpClientBootstrap from mcp_client.rs. */
export interface McpClientBootstrap {
  serverName: string;
  normalizedName: string;
  toolPrefix: string;
  signature: string | null;
  transport: McpClientTransport;
}

/** Build a McpClientBootstrap from a McpServerConfig.
 *  Mirrors McpClientBootstrap::from_scoped_config() from mcp_client.rs.
 */
export function bootstrapFromConfig(
  serverName: string,
  config: McpServerConfig,
): McpClientBootstrap {
  return {
    serverName,
    normalizedName: normalizeNameForMcp(serverName),
    toolPrefix: mcpToolPrefix(serverName),
    signature: buildSignature(serverName, config),
    transport: buildTransport(config),
  };
}

function buildSignature(serverName: string, config: McpServerConfig): string | null {
  if (config.transport === 'stdio' && config.command) {
    const parts = [config.command, ...(config.args ?? [])];
    return `stdio:[${parts.join('|')}]`;
  }
  if (config.url) {
    return `url:${config.url}`;
  }
  return null;
}

function buildTransport(config: McpServerConfig): McpClientTransport {
  if (config.transport === 'stdio') {
    return {
      kind: 'stdio',
      command: config.command ?? '',
      args: config.args ?? [],
      env: config.env ?? {},
    };
  }
  if (config.transport === 'sse' || config.transport === 'http' || config.transport === 'ws') {
    return {
      kind: config.transport,
      url: config.url ?? '',
      headers: config.headers ?? {},
      auth: { kind: 'none' },
    };
  }
  throw new Error(`unsupported transport: ${config.transport}`);
}
