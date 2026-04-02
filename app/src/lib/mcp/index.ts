/**
 * MCP Module — public API
 *
 * Re-exports all MCP types, utils, transport, manager.
 * Provides registerMcpTools() to inject MCP tools into the GlobalToolRegistry.
 */

export * from './types';
export * from './utils';
export * from './transport';
export { McpServerManager } from './manager';

import { McpServerManager } from './manager';
import { ManagedMcpTool } from './types';
import { GlobalToolRegistry, ToolSpec } from '../tool-registry';

/**
 * Discover all tools from running MCP servers and register them
 * into the GlobalToolRegistry under their qualified names.
 *
 * Called by Admin Chat daemon (server.js) after loading McpServer
 * configs from the database.
 */
export async function registerMcpTools(
  manager: McpServerManager,
  registry: GlobalToolRegistry,
): Promise<ManagedMcpTool[]> {
  const tools = await manager.listAllTools();

  for (const managed of tools) {
    const spec: ToolSpec = {
      name: managed.qualifiedName,
      description: managed.tool.description ?? `MCP tool: ${managed.rawName} (${managed.serverName})`,
      inputSchema: managed.tool.inputSchema ?? { type: 'object', additionalProperties: true },
      requiredPermission: 'danger_full_access',
      execute: async (input) => {
        const result = await manager.callTool(managed.qualifiedName, input as Record<string, unknown>);
        if (result.isError) {
          const text = result.content
            .filter((c) => c.type === 'text')
            .map((c) => c.text as string)
            .join('\n');
          throw new Error(text || 'MCP tool returned an error');
        }
        const text = result.content
          .filter((c) => c.type === 'text')
          .map((c) => c.text as string)
          .join('\n');
        if (text) return text;
        return JSON.stringify(result.structuredContent ?? result.content);
      },
    };

    // Skip if already registered (idempotent on reload)
    try {
      registry.registerTool(spec);
    } catch {
      // Tool already registered — ignore
    }
  }

  return tools;
}
