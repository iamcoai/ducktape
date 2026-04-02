import { prisma } from '@/lib/prisma';

/**
 * Persistent key-value memory per agent.
 *
 * Modelled after the claw-code memdir subsystem:
 *   memdir/memdir.ts        — core read/write
 *   memdir/memoryTypes.ts   — MemoryEntry type
 *   memdir/memoryScan.ts    — enumerate all entries
 *   memdir/teamMemPrompts.ts — format for system-prompt injection
 *
 * Storage: AgentMemory Prisma model (agentId + key → value, updatedAt).
 * Injection: snapshotMemory() formats all entries for the agent system prompt.
 */

export interface MemoryEntry {
  key: string;
  value: string;
  updatedAt: Date;
}

/** Persist or update a single memory entry for an agent. */
export async function saveMemory(
  agentId: string,
  key: string,
  value: string
): Promise<void> {
  await prisma.agentMemory.upsert({
    where: { agentId_key: { agentId, key } },
    create: { agentId, key, value },
    update: { value },
  });
}

/** Load a single memory entry. Returns null if not found. */
export async function loadMemory(
  agentId: string,
  key: string
): Promise<string | null> {
  const entry = await prisma.agentMemory.findUnique({
    where: { agentId_key: { agentId, key } },
    select: { value: true },
  });
  return entry?.value ?? null;
}

/** Load all memory entries for an agent, sorted by key. */
export async function listMemories(agentId: string): Promise<MemoryEntry[]> {
  const entries = await prisma.agentMemory.findMany({
    where: { agentId },
    orderBy: { key: 'asc' },
    select: { key: true, value: true, updatedAt: true },
  });
  return entries;
}

/** Delete a single memory entry. */
export async function deleteMemory(agentId: string, key: string): Promise<void> {
  await prisma.agentMemory.deleteMany({
    where: { agentId, key },
  });
}

/** Clear all memory for an agent. */
export async function clearMemory(agentId: string): Promise<void> {
  await prisma.agentMemory.deleteMany({ where: { agentId } });
}

/**
 * Return all memories formatted as a markdown block for system-prompt injection.
 * Mirrors claw-code memdir/teamMemPrompts.ts formatting.
 * Returns empty string if agent has no memories.
 */
export async function snapshotMemory(agentId: string): Promise<string> {
  const entries = await listMemories(agentId);
  if (entries.length === 0) return '';

  const lines = entries.map(e => `- **${e.key}**: ${e.value}`).join('\n');
  return `## Agent Geheugen\n${lines}\n`;
}
