/**
 * MCP Server Manager — translated from Rust to TypeScript (Node.js)
 *
 * Source: claw-code-main/rust/crates/runtime/src/mcp_stdio.rs → McpServerManager
 * Uses Node.js child_process.spawn instead of Tokio process.
 * JSON-RPC 2.0 over stdin/stdout (newline-delimited).
 *
 * Supports stdio transport only (same scope as the Rust McpServerManager).
 */

import { spawn, ChildProcess } from 'child_process';
import * as readline from 'readline';
import {
  JsonRpcId,
  JsonRpcResponse,
  ManagedMcpTool,
  McpInitializeParams,
  McpInitializeResult,
  McpListToolsResult,
  McpServerManagerError,
  McpToolCallParams,
  McpToolCallResult,
  makeJsonRpcRequest,
} from './types';
import { McpClientBootstrap } from './transport';
import { mcpToolName } from './utils';

// ─── Internal structures ──────────────────────────────────────────────────────

interface ToolRoute {
  serverName: string;
  rawName: string;
}

interface PendingRequest {
  resolve: (value: JsonRpcResponse) => void;
  reject: (reason: Error) => void;
}

interface ManagedMcpServer {
  bootstrap: McpClientBootstrap;
  process: ChildProcess | null;
  initialized: boolean;
  pendingRequests: Map<string | number, PendingRequest>;
  nextRequestId: number;
}

// ─── McpServerManager ─────────────────────────────────────────────────────────

/** Manages a pool of stdio MCP server processes.
 *  Mirrors McpServerManager from mcp_stdio.rs, translated to Node.js.
 */
export class McpServerManager {
  private servers = new Map<string, ManagedMcpServer>();
  private toolIndex = new Map<string, ToolRoute>();

  constructor(bootstraps: McpClientBootstrap[]) {
    for (const bootstrap of bootstraps) {
      if (bootstrap.transport.kind === 'stdio') {
        this.servers.set(bootstrap.serverName, {
          bootstrap,
          process: null,
          initialized: false,
          pendingRequests: new Map(),
          nextRequestId: 1,
        });
      }
    }
  }

  /** Initialize all configured stdio servers. */
  async initializeAll(): Promise<void> {
    for (const [serverName] of this.servers) {
      await this.ensureInitialized(serverName);
    }
  }

  /** List all tools across all initialized servers. */
  async listAllTools(): Promise<ManagedMcpTool[]> {
    const result: ManagedMcpTool[] = [];
    for (const serverName of this.servers.keys()) {
      const tools = await this.listToolsForServer(serverName);
      result.push(...tools);
    }
    return result;
  }

  /** Call a tool by its qualified name (mcp__server__tool). */
  async callTool(
    qualifiedName: string,
    args: Record<string, unknown> = {},
  ): Promise<McpToolCallResult> {
    const route = this.toolIndex.get(qualifiedName);
    if (!route) {
      throw new McpServerManagerError(
        `unknown MCP tool \`${qualifiedName}\``,
        'unknown_tool',
      );
    }
    return this.callToolOnServer(route.serverName, route.rawName, args);
  }

  /** Shut down all running server processes. */
  async shutdown(): Promise<void> {
    for (const [, server] of this.servers) {
      if (server.process) {
        server.process.stdin?.end();
        server.process.kill('SIGTERM');
        server.process = null;
        server.initialized = false;
      }
    }
  }

  // ─── Private ───────────────────────────────────────────────────────────────

  private async ensureInitialized(serverName: string): Promise<ManagedMcpServer> {
    const server = this.servers.get(serverName);
    if (!server) {
      throw new McpServerManagerError(
        `unknown MCP server \`${serverName}\``,
        'unknown_server',
        serverName,
      );
    }
    if (server.initialized) return server;

    const transport = server.bootstrap.transport;
    if (transport.kind !== 'stdio') {
      throw new McpServerManagerError(
        `server \`${serverName}\` transport ${transport.kind} is not supported`,
        'io',
        serverName,
      );
    }

    // Spawn the process
    const proc = spawn(transport.command, transport.args, {
      env: { ...process.env, ...transport.env },
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    server.process = proc;

    // Wire up stdout reader
    const rl = readline.createInterface({ input: proc.stdout! });
    rl.on('line', (line) => {
      if (!line.trim()) return;
      try {
        const msg = JSON.parse(line) as JsonRpcResponse;
        const id = msg.id;
        if (id !== null && id !== undefined) {
          const key = typeof id === 'string' ? id : (id as number);
          const pending = server.pendingRequests.get(key);
          if (pending) {
            server.pendingRequests.delete(key);
            pending.resolve(msg);
          }
        }
      } catch {
        // non-JSON line from server (e.g., debug output) — ignore
      }
    });

    proc.on('exit', () => {
      server.initialized = false;
      server.process = null;
      for (const [, pending] of server.pendingRequests) {
        pending.reject(new Error(`MCP server \`${serverName}\` exited unexpectedly`));
      }
      server.pendingRequests.clear();
    });

    // Initialize handshake
    const initParams: McpInitializeParams = {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'COCREATORS', version: '1.0.0' },
    };

    const initResult = await this.sendRequest<McpInitializeResult>(
      server,
      serverName,
      'initialize',
      initParams,
    );

    if (!initResult.protocolVersion) {
      throw new McpServerManagerError(
        `MCP server \`${serverName}\` returned invalid initialize response`,
        'invalid_response',
        serverName,
        'initialize',
      );
    }

    // Send initialized notification (no response expected)
    this.sendNotification(server, 'notifications/initialized');

    server.initialized = true;
    return server;
  }

  private async listToolsForServer(serverName: string): Promise<ManagedMcpTool[]> {
    const server = await this.ensureInitialized(serverName);
    const result = await this.sendRequest<McpListToolsResult>(
      server,
      serverName,
      'tools/list',
      {},
    );

    const managed: ManagedMcpTool[] = [];
    for (const tool of result.tools ?? []) {
      const qualifiedName = mcpToolName(serverName, tool.name);
      this.toolIndex.set(qualifiedName, { serverName, rawName: tool.name });
      managed.push({
        serverName,
        qualifiedName,
        rawName: tool.name,
        tool,
      });
    }
    return managed;
  }

  private async callToolOnServer(
    serverName: string,
    rawName: string,
    args: Record<string, unknown>,
  ): Promise<McpToolCallResult> {
    const server = await this.ensureInitialized(serverName);
    const params: McpToolCallParams = { name: rawName, arguments: args };
    return this.sendRequest<McpToolCallResult>(server, serverName, 'tools/call', params);
  }

  private sendRequest<T>(
    server: ManagedMcpServer,
    serverName: string,
    method: string,
    params: unknown,
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      if (!server.process?.stdin) {
        reject(
          new McpServerManagerError(
            `MCP server \`${serverName}\` process is not running`,
            'io',
            serverName,
          ),
        );
        return;
      }

      const id = server.nextRequestId++;
      const req = makeJsonRpcRequest<unknown>(id, method, params);

      server.pendingRequests.set(id as JsonRpcId as number, {
        resolve: (resp: JsonRpcResponse) => {
          if (resp.error) {
            reject(
              new McpServerManagerError(
                `MCP server \`${serverName}\` returned JSON-RPC error for ${method}: ${resp.error.message} (${resp.error.code})`,
                'json_rpc',
                serverName,
                method,
                resp.error,
              ),
            );
          } else {
            resolve(resp.result as T);
          }
        },
        reject,
      });

      const line = JSON.stringify(req) + '\n';
      server.process.stdin.write(line, (err) => {
        if (err) {
          server.pendingRequests.delete(id);
          reject(
            new McpServerManagerError(
              `failed to write to MCP server \`${serverName}\`: ${err.message}`,
              'io',
              serverName,
            ),
          );
        }
      });
    });
  }

  private sendNotification(server: ManagedMcpServer, method: string): void {
    if (!server.process?.stdin) return;
    const notif = { jsonrpc: '2.0', method };
    server.process.stdin.write(JSON.stringify(notif) + '\n');
  }
}
