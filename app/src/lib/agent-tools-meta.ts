import type { ClawSubagentType } from '@/lib/claw-agent-presets';

export interface AgentPolicyMeta {
  scope: string;
  mode: 'preset' | 'custom';
  allowedSummary: string[];
  blockedSummary: string[];
  deniedToolNames: string[];
}

export interface AgentToolsMeta {
  knowledgeIds: string[];
  knowledgeMode: 'auto' | 'manual';
  knowledgeDocs: string[];
  allowedTools: string[];
  subagentType: ClawSubagentType;
  policy: AgentPolicyMeta | null;
}

export const DEFAULT_AGENT_TOOLS_META: AgentToolsMeta = {
  knowledgeIds: [],
  knowledgeMode: 'manual',
  knowledgeDocs: [],
  allowedTools: [],
  subagentType: 'general-purpose',
  policy: null,
};

export function parseAgentToolsMetaJson(
  raw: string | null | undefined,
  fallbackSubagentType: ClawSubagentType = 'general-purpose'
): AgentToolsMeta {
  if (!raw) {
    return {
      ...DEFAULT_AGENT_TOOLS_META,
      subagentType: fallbackSubagentType,
    };
  }

  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return {
        ...DEFAULT_AGENT_TOOLS_META,
        allowedTools: parsed.filter((value): value is string => typeof value === 'string'),
        subagentType: fallbackSubagentType,
      };
    }

    return {
      knowledgeIds: Array.isArray(parsed.knowledgeIds) ? parsed.knowledgeIds.filter((value: unknown): value is string => typeof value === 'string') : [],
      knowledgeMode: parsed.knowledgeMode === 'auto' ? 'auto' : 'manual',
      knowledgeDocs: Array.isArray(parsed.knowledgeDocs) ? parsed.knowledgeDocs.filter((value: unknown): value is string => typeof value === 'string') : [],
      allowedTools: Array.isArray(parsed.allowedTools) ? parsed.allowedTools.filter((value: unknown): value is string => typeof value === 'string') : [],
      subagentType: typeof parsed.subagentType === 'string' ? parsed.subagentType as ClawSubagentType : fallbackSubagentType,
      policy: parsed.policy && typeof parsed.policy === 'object'
        ? {
            scope: typeof parsed.policy.scope === 'string' ? parsed.policy.scope : 'workspace',
            mode: parsed.policy.mode === 'custom' ? 'custom' : 'preset',
            allowedSummary: Array.isArray(parsed.policy.allowedSummary) ? parsed.policy.allowedSummary.filter((value: unknown): value is string => typeof value === 'string') : [],
            blockedSummary: Array.isArray(parsed.policy.blockedSummary) ? parsed.policy.blockedSummary.filter((value: unknown): value is string => typeof value === 'string') : [],
            deniedToolNames: Array.isArray(parsed.policy.deniedToolNames) ? parsed.policy.deniedToolNames.filter((value: unknown): value is string => typeof value === 'string') : [],
          }
        : null,
    };
  } catch {
    return {
      ...DEFAULT_AGENT_TOOLS_META,
      subagentType: fallbackSubagentType,
    };
  }
}
