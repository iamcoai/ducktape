/**
 * Tool schemas for the unified engine.
 * 8 tools ported from the cocreatie-cli daemon, now defined as
 * Zod schemas compatible with Vercel AI SDK's `tools` parameter.
 */
import { z } from 'zod';

export const TOOL_DEFINITIONS = {
  readFile: {
    description: 'Read a file from the project directory',
    parameters: z.object({
      path: z.string().describe('Relative path from project root'),
      maxLines: z.number().optional().describe('Max lines to read'),
    }),
  },
  writeFile: {
    description: 'Write content to a file',
    parameters: z.object({
      path: z.string().describe('Relative path from project root'),
      content: z.string().describe('File content to write'),
    }),
  },
  editFile: {
    description: 'Replace a string in a file',
    parameters: z.object({
      path: z.string().describe('Relative path from project root'),
      oldString: z.string().describe('Exact string to find'),
      newString: z.string().describe('Replacement string'),
    }),
  },
  bash: {
    description: 'Execute a shell command',
    parameters: z.object({
      command: z.string().describe('Shell command to run'),
      timeout: z.number().optional().describe('Timeout in ms (default 30000)'),
    }),
  },
  glob: {
    description: 'Find files matching a glob pattern',
    parameters: z.object({
      pattern: z.string().describe('Glob pattern like **/*.ts'),
      cwd: z.string().optional().describe('Working directory'),
    }),
  },
  grep: {
    description: 'Search file contents with regex',
    parameters: z.object({
      pattern: z.string().describe('Regex pattern to search'),
      path: z.string().optional().describe('Directory to search in'),
      glob: z.string().optional().describe('File glob filter'),
    }),
  },
  listFiles: {
    description: 'List files in a directory',
    parameters: z.object({
      path: z.string().describe('Directory path'),
      recursive: z.boolean().optional(),
    }),
  },
  dbQuery: {
    description: 'Run a read-only Prisma query',
    parameters: z.object({
      model: z.string().describe('Prisma model name (e.g. "user", "project")'),
      operation: z.enum(['findMany', 'findFirst', 'count', 'aggregate']),
      args: z.any().optional().describe('Prisma query args as JSON'),
    }),
  },
} as const;

export type ToolName = keyof typeof TOOL_DEFINITIONS;
export const ALL_TOOL_NAMES = Object.keys(TOOL_DEFINITIONS) as ToolName[];
