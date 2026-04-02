/**
 * MCP Protocol Types — translated from Rust to TypeScript
 *
 * Source: claw-code-main/rust/crates/runtime/src/mcp_stdio.rs
 * Translated: JsonRpc types, McpTool, McpListToolsResult, McpToolCallResult, etc.
 */

// ─── JSON-RPC 2.0 ─────────────────────────────────────────────────────────────

export type JsonRpcId = number | string | null;

export interface JsonRpcRequest<T = unknown> {
  jsonrpc: '2.0';
  id: JsonRpcId;
  method: string;
  params?: T;
}

export function makeJsonRpcRequest<T>(
  id: JsonRpcId,
  method: string,
  params?: T,
): JsonRpcRequest<T> {
  const req: JsonRpcRequest<T> = { jsonrpc: '2.0', id, method };
  if (params !== undefined) req.params = params;
  return req;
}

export interface JsonRpcError {
  code: number;
  message: string;
  data?: unknown;
}

export interface JsonRpcResponse<T = unknown> {
  jsonrpc: '2.0';
  id: JsonRpcId;
  result?: T;
  error?: JsonRpcError;
}

// ─── Initialize ───────────────────────────────────────────────────────────────

export interface McpInitializeParams {
  protocolVersion: string;
  capabilities: Record<string, unknown>;
  clientInfo: McpInitializeClientInfo;
}

export interface McpInitializeClientInfo {
  name: string;
  version: string;
}

export interface McpInitializeResult {
  protocolVersion: string;
  capabilities: Record<string, unknown>;
  serverInfo: McpInitializeServerInfo;
}

export interface McpInitializeServerInfo {
  name: string;
  version: string;
}

// ─── Tools ────────────────────────────────────────────────────────────────────

export interface McpListToolsParams {
  cursor?: string;
}

export interface McpTool {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
  annotations?: Record<string, unknown>;
  _meta?: Record<string, unknown>;
}

export interface McpListToolsResult {
  tools: McpTool[];
  nextCursor?: string;
}

export interface McpToolCallParams {
  name: string;
  arguments?: Record<string, unknown>;
  _meta?: Record<string, unknown>;
}

export interface McpToolCallContent {
  type: string;
  [key: string]: unknown;
}

export interface McpToolCallResult {
  content: McpToolCallContent[];
  structuredContent?: unknown;
  isError?: boolean;
  _meta?: Record<string, unknown>;
}

// ─── Resources ────────────────────────────────────────────────────────────────

export interface McpListResourcesParams {
  cursor?: string;
}

export interface McpResource {
  uri: string;
  name?: string;
  description?: string;
  mimeType?: string;
  annotations?: Record<string, unknown>;
  _meta?: Record<string, unknown>;
}

export interface McpListResourcesResult {
  resources: McpResource[];
  nextCursor?: string;
}

export interface McpReadResourceParams {
  uri: string;
}

export interface McpResourceContents {
  uri: string;
  mimeType?: string;
  text?: string;
  blob?: string;
  _meta?: Record<string, unknown>;
}

export interface McpReadResourceResult {
  contents: McpResourceContents[];
}

// ─── Manager errors ───────────────────────────────────────────────────────────

export class McpServerManagerError extends Error {
  constructor(
    message: string,
    public readonly kind:
      | 'io'
      | 'json_rpc'
      | 'invalid_response'
      | 'unknown_tool'
      | 'unknown_server',
    public readonly serverName?: string,
    public readonly method?: string,
    public readonly rpcError?: JsonRpcError,
  ) {
    super(message);
    this.name = 'McpServerManagerError';
  }
}

// ─── Managed tool (resolved name) ────────────────────────────────────────────

export interface ManagedMcpTool {
  serverName: string;
  qualifiedName: string;
  rawName: string;
  tool: McpTool;
}
