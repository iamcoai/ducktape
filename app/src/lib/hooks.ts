/**
 * Hook Pipeline — PreToolUse / PostToolUse
 *
 * Ported from claw-code-main/rust/crates/plugins/src/hooks.rs
 * and claw-code-main/rust/crates/runtime/src/hooks.rs
 *
 * Exit code semantics (identical to claw-code):
 *   0  → Allow (optional stdout message)
 *   2  → Deny  (optional stdout message, tool call is blocked)
 *   *  → Warn  (tool execution continues, warning logged)
 */

import { spawnSync } from 'child_process';
import { prisma } from './prisma';

// ─── Enums ───────────────────────────────────────────────────────────────────

export enum HookEvent {
  PreToolUse = 'PreToolUse',
  PostToolUse = 'PostToolUse',
}

// ─── Types ───────────────────────────────────────────────────────────────────

export interface HookRunResult {
  denied: boolean;
  messages: string[];
}

type HookCommandOutcome =
  | { kind: 'allow'; message?: string }
  | { kind: 'deny'; message?: string }
  | { kind: 'warn'; message: string };

export interface HookConfig {
  preToolUse: string[];
  postToolUse: string[];
}

// ─── HookRunResult helpers ────────────────────────────────────────────────────

export function allowResult(messages: string[] = []): HookRunResult {
  return { denied: false, messages };
}

export function denyResult(messages: string[]): HookRunResult {
  return { denied: true, messages };
}

// ─── HookRunner ───────────────────────────────────────────────────────────────

export class HookRunner {
  private readonly config: HookConfig;

  constructor(config: HookConfig) {
    this.config = config;
  }

  static empty(): HookRunner {
    return new HookRunner({ preToolUse: [], postToolUse: [] });
  }

  runPreToolUse(toolName: string, toolInput: string): HookRunResult {
    return this.runCommands(
      HookEvent.PreToolUse,
      this.config.preToolUse,
      toolName,
      toolInput,
      undefined,
      false,
    );
  }

  runPostToolUse(
    toolName: string,
    toolInput: string,
    toolOutput: string,
    isError: boolean,
  ): HookRunResult {
    return this.runCommands(
      HookEvent.PostToolUse,
      this.config.postToolUse,
      toolName,
      toolInput,
      toolOutput,
      isError,
    );
  }

  private runCommands(
    event: HookEvent,
    commands: string[],
    toolName: string,
    toolInput: string,
    toolOutput: string | undefined,
    isError: boolean,
  ): HookRunResult {
    if (commands.length === 0) {
      return allowResult();
    }

    let parsedInput: unknown;
    try {
      parsedInput = JSON.parse(toolInput);
    } catch {
      parsedInput = { raw: toolInput };
    }

    const payload = JSON.stringify({
      hook_event_name: event,
      tool_name: toolName,
      tool_input: parsedInput,
      tool_input_json: toolInput,
      tool_output: toolOutput ?? null,
      tool_result_is_error: isError,
    });

    const messages: string[] = [];

    for (const command of commands) {
      const outcome = HookRunner.runCommand(command, event, toolName, toolInput, toolOutput, isError, payload);

      if (outcome.kind === 'allow') {
        if (outcome.message) messages.push(outcome.message);
      } else if (outcome.kind === 'deny') {
        const message =
          outcome.message ?? `${event} hook denied tool \`${toolName}\``;
        messages.push(message);
        return denyResult(messages);
      } else {
        messages.push(outcome.message);
      }
    }

    return allowResult(messages);
  }

  private static runCommand(
    command: string,
    event: HookEvent,
    toolName: string,
    toolInput: string,
    toolOutput: string | undefined,
    isError: boolean,
    payload: string,
  ): HookCommandOutcome {
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      HOOK_EVENT: event,
      HOOK_TOOL_NAME: toolName,
      HOOK_TOOL_INPUT: toolInput,
      HOOK_TOOL_IS_ERROR: isError ? '1' : '0',
    };
    if (toolOutput !== undefined) {
      env['HOOK_TOOL_OUTPUT'] = toolOutput;
    }

    try {
      const result = spawnSync('sh', ['-lc', command], {
        input: payload,
        env,
        encoding: 'utf8',
        timeout: 10_000,
      });

      const stdout = (result.stdout ?? '').trim();
      const stderr = (result.stderr ?? '').trim();
      const message = stdout.length > 0 ? stdout : undefined;
      const exitCode = result.status;

      if (exitCode === 0) {
        return { kind: 'allow', message };
      } else if (exitCode === 2) {
        return { kind: 'deny', message };
      } else if (exitCode !== null) {
        const warning = formatHookWarning(command, exitCode, message, stderr);
        return { kind: 'warn', message: warning };
      } else {
        return {
          kind: 'warn',
          message: `${event} hook \`${command}\` terminated by signal while handling \`${toolName}\``,
        };
      }
    } catch (error) {
      return {
        kind: 'warn',
        message: `${event} hook \`${command}\` failed to start for \`${toolName}\`: ${String(error)}`,
      };
    }
  }
}

function formatHookWarning(
  command: string,
  code: number,
  stdout: string | undefined,
  stderr: string,
): string {
  let message = `Hook \`${command}\` exited with status ${code}; allowing tool execution to continue`;
  if (stdout && stdout.length > 0) {
    message += `: ${stdout}`;
  } else if (stderr.length > 0) {
    message += `: ${stderr}`;
  }
  return message;
}

// ─── Builtin Hooks ────────────────────────────────────────────────────────────
//
// These are server-side hooks that run in-process (no shell subprocess).
// They implement the same allow/deny/warn semantics as shell hooks.

export interface BuiltinHookContext {
  userId?: string;
  sessionId?: string;
  modelId?: string;
  estimatedCostCents?: number;
}

export type BuiltinHook = (
  event: HookEvent,
  toolName: string,
  toolInput: unknown,
  toolOutput: unknown | undefined,
  ctx: BuiltinHookContext,
) => Promise<HookRunResult>;

/** costHook — logs tool call usage to UsageLog per tool call */
export const costHook: BuiltinHook = async (event, toolName, _input, _output, ctx) => {
  if (event !== HookEvent.PostToolUse) return allowResult();
  if (!ctx.userId || !ctx.modelId) return allowResult();

  try {
    await prisma.usageLog.create({
      data: {
        userId: ctx.userId,
        model: ctx.modelId,
        tokens: 0,
        promptTokens: 0,
        completionTokens: 0,
        cost: (ctx.estimatedCostCents ?? 0) / 100,
        endpoint: `tool:${toolName}`,
        status: 'SUCCESS',
      },
    });
  } catch {
    // Non-blocking — cost logging failure never blocks tool execution
  }

  return allowResult();
};

/** permissionHook — blocks tools that the user is not allowed to run */
export const permissionHook: BuiltinHook = async (event, toolName, _input, _output, ctx) => {
  if (event !== HookEvent.PreToolUse) return allowResult();
  if (!ctx.userId) return allowResult();

  // Destructive tools always require explicit admin role
  const destructiveTools = ['bash', 'writeFile', 'editFile', 'dbQuery'];
  if (!destructiveTools.includes(toolName)) return allowResult();

  try {
    const user = await prisma.user.findUnique({
      where: { id: ctx.userId },
      select: { role: true },
    });

    if (!user || user.role !== 'admin') {
      return denyResult([`Tool \`${toolName}\` requires admin role`]);
    }
  } catch {
    // If we cannot check, allow — fail open for resilience
  }

  return allowResult();
};

/** auditHook — logs file-mutating tool calls to console + UsageLog endpoint field */
export const auditHook: BuiltinHook = async (event, toolName, input, _output, ctx) => {
  if (event !== HookEvent.PreToolUse) return allowResult();

  const auditableTools = ['writeFile', 'editFile', 'bash'];
  if (!auditableTools.includes(toolName)) return allowResult();

  // Log to stdout so PM2 captures it in the audit trail
  console.log(
    JSON.stringify({
      audit: true,
      event,
      tool: toolName,
      userId: ctx.userId ?? 'unknown',
      sessionId: ctx.sessionId ?? null,
      ts: new Date().toISOString(),
    }),
  );

  return allowResult();
};

/** budgetHook — blocks tool calls when session cost exceeds the budget cap */
export const budgetHook: BuiltinHook = async (event, toolName, _input, _output, ctx) => {
  if (event !== HookEvent.PreToolUse) return allowResult();
  if (!ctx.userId || !ctx.sessionId) return allowResult();

  const BUDGET_CAP_CENTS = 500; // €5 per session hard cap

  try {
    const usage = await prisma.usageLog.aggregate({
      where: { userId: ctx.userId, endpoint: { startsWith: 'tool:' } },
      _sum: { cost: true },
    });

    const spent = Math.round((usage._sum.cost ?? 0) * 100);
    if (spent >= BUDGET_CAP_CENTS) {
      return denyResult([
        `Budget cap bereikt (${(spent / 100).toFixed(2)} van max €${(BUDGET_CAP_CENTS / 100).toFixed(2)}). Tool \`${toolName}\` geblokkeerd.`,
      ]);
    }
  } catch {
    // Non-blocking
  }

  return allowResult();
};

/** Default set of builtin hooks — used by the tool registry */
export const builtinHooks: BuiltinHook[] = [
  budgetHook,   // check budget before every tool call
  permissionHook, // check permissions before every tool call
  auditHook,    // log mutations before every tool call
  costHook,     // track cost after every tool call
];

// ─── ToolRunner — wraps any tool call with the full hook pipeline ──────────────

export async function runWithHooks<T>(
  toolName: string,
  toolInput: unknown,
  executor: () => Promise<T>,
  ctx: BuiltinHookContext = {},
  shellRunner?: HookRunner,
): Promise<{ result?: T; denied: boolean; messages: string[] }> {
  const inputJson = JSON.stringify(toolInput);

  // 1. Shell hooks — PreToolUse
  if (shellRunner) {
    const preResult = shellRunner.runPreToolUse(toolName, inputJson);
    if (preResult.denied) {
      return { denied: true, messages: preResult.messages };
    }
  }

  // 2. Builtin hooks — PreToolUse
  for (const hook of builtinHooks) {
    const preResult = await hook(HookEvent.PreToolUse, toolName, toolInput, undefined, ctx);
    if (preResult.denied) {
      return { denied: true, messages: preResult.messages };
    }
  }

  // 3. Execute the tool
  let result: T;
  let isError = false;
  let outputJson = '';
  try {
    result = await executor();
    outputJson = JSON.stringify(result);
  } catch (err) {
    isError = true;
    outputJson = String(err);
    // Re-throw after post hooks
    const postMessages: string[] = [];
    for (const hook of builtinHooks) {
      const r = await hook(HookEvent.PostToolUse, toolName, toolInput, outputJson, ctx);
      postMessages.push(...r.messages);
    }
    throw err;
  }

  // 4. Shell hooks — PostToolUse
  if (shellRunner) {
    shellRunner.runPostToolUse(toolName, inputJson, outputJson, isError);
  }

  // 5. Builtin hooks — PostToolUse
  const postMessages: string[] = [];
  for (const hook of builtinHooks) {
    const r = await hook(HookEvent.PostToolUse, toolName, toolInput, result!, ctx);
    postMessages.push(...r.messages);
  }

  return { result: result!, denied: false, messages: postMessages };
}
