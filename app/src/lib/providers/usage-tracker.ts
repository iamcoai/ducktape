// app/src/lib/providers/usage-tracker.ts
// Exact port from OpenClaw: pi-embedded-runner/usage-accumulator.ts
import { prisma } from "@/lib/prisma"
import { getModelDefinition, parseModelId } from "./registry"
import type { UsageAccumulator } from "./types"

export function createUsageAccumulator(): UsageAccumulator {
  return {
    input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0,
    lastInput: 0, lastOutput: 0, lastCacheRead: 0, lastCacheWrite: 0, lastTotal: 0,
  }
}

export function mergeUsageIntoAccumulator(
  target: UsageAccumulator,
  usage: { input?: number; output?: number; cacheRead?: number; cacheWrite?: number; total?: number } | undefined
): void {
  if (!usage) return
  const hasValues = [usage.input, usage.output, usage.cacheRead, usage.cacheWrite, usage.total]
    .some((v) => typeof v === "number" && Number.isFinite(v) && v > 0)
  if (!hasValues) return

  const callTotal = usage.total ??
    (usage.input ?? 0) + (usage.output ?? 0) + (usage.cacheRead ?? 0) + (usage.cacheWrite ?? 0)

  target.input += usage.input ?? 0
  target.output += usage.output ?? 0
  target.cacheRead += usage.cacheRead ?? 0
  target.cacheWrite += usage.cacheWrite ?? 0
  target.total += callTotal
  target.lastInput = usage.input ?? 0
  target.lastOutput = usage.output ?? 0
  target.lastCacheRead = usage.cacheRead ?? 0
  target.lastCacheWrite = usage.cacheWrite ?? 0
  target.lastTotal = callTotal
}

export function calculateCost(
  modelId: string,
  usage: UsageAccumulator
): number {
  const { providerId, modelName } = parseModelId(modelId)
  const modelDef = getModelDefinition(providerId, modelName)
  if (!modelDef) return 0

  const { cost } = modelDef
  // Costs are per 1M tokens
  return (
    (usage.input * cost.input / 1_000_000) +
    (usage.output * cost.output / 1_000_000) +
    (usage.cacheRead * cost.cacheRead / 1_000_000) +
    (usage.cacheWrite * cost.cacheWrite / 1_000_000)
  )
}

export async function logUsage(params: {
  userId: string
  model: string
  usage: UsageAccumulator
  endpoint: string
  agentId?: string
  latencyMs: number
}): Promise<void> {
  const cost = calculateCost(params.model, params.usage)

  await prisma.usageLog.create({
    data: {
      userId: params.userId,
      model: params.model,
      tokens: params.usage.total,
      promptTokens: params.usage.input,
      completionTokens: params.usage.output,
      cost,
      endpoint: params.endpoint,
      agentId: params.agentId,
      latencyMs: params.latencyMs,
      status: "SUCCESS",
    },
  })
}
