/**
 * Server-side tool executor for the unified engine.
 * Ported from cocreatie-cli/server.js:190-252 with proper safety.
 */
import { execSync } from 'child_process';
import fs from 'fs/promises';
import path from 'path';
import fg from 'fast-glob';
import { prisma } from '@/lib/prisma';
import type { ToolName } from './definitions';

const PROJECT_ROOT = process.env.COCREATORS_ROOT || process.cwd();
const MAX_OUTPUT = 50_000;

function safePath(userPath: string): string {
  const resolved = path.resolve(PROJECT_ROOT, userPath);
  if (!resolved.startsWith(PROJECT_ROOT)) {
    throw new Error(`Path traversal blocked: ${userPath}`);
  }
  return resolved;
}

export async function executeTool(
  name: ToolName,
  input: Record<string, unknown>,
): Promise<{ result: string; error?: string }> {
  try {
    switch (name) {
      case 'readFile': {
        const p = safePath(input.path as string);
        const content = await fs.readFile(p, 'utf-8');
        const lines = content.split('\n');
        const maxLines = (input.maxLines as number) || 500;
        return { result: lines.slice(0, maxLines).join('\n') };
      }
      case 'writeFile': {
        const p = safePath(input.path as string);
        await fs.mkdir(path.dirname(p), { recursive: true });
        await fs.writeFile(p, input.content as string, 'utf-8');
        return { result: `Written ${(input.content as string).length} chars to ${input.path}` };
      }
      case 'editFile': {
        const p = safePath(input.path as string);
        const content = await fs.readFile(p, 'utf-8');
        const oldStr = input.oldString as string;
        if (!content.includes(oldStr)) {
          return { result: '', error: `String not found in ${input.path}` };
        }
        await fs.writeFile(p, content.replace(oldStr, input.newString as string), 'utf-8');
        return { result: `Replaced in ${input.path}` };
      }
      case 'bash': {
        const timeout = (input.timeout as number) || 30_000;
        const output = execSync(input.command as string, {
          cwd: PROJECT_ROOT,
          timeout,
          maxBuffer: 1024 * 1024,
          encoding: 'utf-8',
        });
        return { result: output.slice(0, MAX_OUTPUT) };
      }
      case 'glob': {
        const cwd = input.cwd ? safePath(input.cwd as string) : PROJECT_ROOT;
        const matches = await fg(input.pattern as string, {
          cwd,
          onlyFiles: true,
          dot: false,
          ignore: ['**/node_modules/**', '**/.git/**'],
        });
        return { result: matches.slice(0, 200).join('\n') };
      }
      case 'grep': {
        const dir = input.path ? safePath(input.path as string) : PROJECT_ROOT;
        const globArg = input.glob ? `--glob '${input.glob}'` : '';
        const escapedPattern = (input.pattern as string).replace(/'/g, "'\\''");
        const cmd = `rg --max-count 50 -n ${globArg} '${escapedPattern}' '${dir}' 2>/dev/null || true`;
        const output = execSync(cmd, { cwd: PROJECT_ROOT, encoding: 'utf-8', timeout: 15_000 });
        return { result: output.slice(0, MAX_OUTPUT) };
      }
      case 'listFiles': {
        const p = safePath(input.path as string);
        const entries = await fs.readdir(p, { withFileTypes: true, recursive: !!input.recursive });
        const lines = entries.slice(0, 500).map((e) =>
          `${e.isDirectory() ? 'd' : 'f'} ${e.name}`
        );
        return { result: lines.join('\n') };
      }
      case 'dbQuery': {
        const model = (input.model as string).toLowerCase();
        const op = input.operation as string;
        const args = (input.args as Record<string, unknown>) || {};
        if (!['findMany', 'findFirst', 'count', 'aggregate'].includes(op)) {
          return { result: '', error: `Operation ${op} not allowed` };
        }
        const delegate = (prisma as any)[model];
        if (!delegate) return { result: '', error: `Model ${model} not found` };
        const data = await delegate[op]({ ...args, take: args.take || 50 });
        return { result: JSON.stringify(data, null, 2).slice(0, MAX_OUTPUT) };
      }
      default:
        return { result: '', error: `Unknown tool: ${name}` };
    }
  } catch (err: any) {
    return { result: '', error: err.message?.slice(0, 2000) || 'Tool execution failed' };
  }
}
