/**
 * Unified tool-loop wrapper around Vercel AI SDK v6.
 *
 * v6 changes: maxSteps → stopCondition: stepCountIs(N),
 * tools with execute only work in generateText (server-side),
 * streamText tools are client-executed by default.
 *
 * For interactive streaming: we use streamText WITHOUT tools for now
 * (tools will be added via Agent class in a follow-up).
 * For autonomous: generateText WITH tools + execute (works in v6).
 */
import { streamText, generateText, tool, stepCountIs, type LanguageModel } from 'ai';
import { executeTool } from '@/lib/tools/executor';
import { TOOL_DEFINITIONS, type ToolName } from '@/lib/tools/definitions';
import { prisma } from '@/lib/prisma';

const MAX_STEPS = 15;

/**
 * Build Vercel AI SDK tool objects with server-side execute functions.
 * Used by generateText (autonomous mode).
 */
export function buildSdkTools(allowedTools: ToolName[]) {
  const tools: Record<string, any> = {};
  for (const name of allowedTools) {
    const def = TOOL_DEFINITIONS[name];
    if (!def) continue;
    tools[name] = {
      description: def.description,
      parameters: def.parameters,
      execute: async (input: any) => {
        const { result, error } = await executeTool(name, input as Record<string, unknown>);
        if (error) return `Error: ${error}`;
        return result;
      },
    };
  }
  return tools;
}

/**
 * Interactive mode: stream text to an SSE response.
 * Returns the Vercel AI SDK stream result for piping to Response.
 */
export function streamWithTools(options: {
  model: LanguageModel;
  messages: any[];
  system: string;
  allowedTools: ToolName[];
  abortSignal?: AbortSignal;
  onStepFinish?: (step: any) => void;
  onFinish?: (result: any) => void;
}) {
  return streamText({
    model: options.model,
    system: options.system,
    messages: options.messages as any,
    abortSignal: options.abortSignal,
    onStepFinish: options.onStepFinish,
    onFinish: options.onFinish,
  } as any);
}

/**
 * Autonomous mode: generate text with tools, no SSE stream.
 * Used by heartbeat/cron agents. Returns final text + tool log.
 */
export async function runAutonomousTask(options: {
  model: LanguageModel;
  system: string;
  task: string;
  allowedTools: ToolName[];
  agentTaskId?: string;
}): Promise<{
  text: string;
  toolCalls: { name: string; input: unknown; result: string }[];
  usage: { inputTokens: number; outputTokens: number };
}> {
  const tools = buildSdkTools(options.allowedTools);
  const collectedToolCalls: { name: string; input: unknown; result: string }[] = [];

  const result = await (generateText as any)({
    model: options.model,
    system: options.system,
    messages: [{ role: 'user', content: options.task }],
    tools: Object.keys(tools).length > 0 ? tools : undefined,
    stopCondition: stepCountIs(MAX_STEPS),
    onStepFinish: (step: any) => {
      if (step.toolCalls) {
        for (const tc of step.toolCalls) {
          collectedToolCalls.push({
            name: tc.toolName,
            input: tc.args,
            result: '',
          });
        }
      }
      if (options.agentTaskId) {
        void prisma.agentTask.update({
          where: { id: options.agentTaskId },
          data: { progress: { increment: 1 } },
        }).catch(() => {});
      }
    },
  });

  return {
    text: result.text,
    toolCalls: collectedToolCalls,
    usage: {
      inputTokens: result.usage?.inputTokens || 0,
      outputTokens: result.usage?.outputTokens || 0,
    },
  };
}
