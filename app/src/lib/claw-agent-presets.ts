export type ClawSubagentType =
  | 'general-purpose'
  | 'Explore'
  | 'Plan'
  | 'Verification'
  | 'claw-guide'
  | 'statusline-setup';

export interface ClawAgentPreset {
  type: ClawSubagentType;
  label: string;
  title: string;
  description: string;
  systemPrompt: string;
  allowedTools: string[];
  allowedSummary: string[];
  blockedSummary: string[];
  scope: string;
  deniedToolNames: string[];
}

export const CLAW_AGENT_PRESETS: ClawAgentPreset[] = [
  {
    type: 'general-purpose',
    label: 'General Purpose',
    title: 'Algemene Assistent',
    description: 'Brede uitvoerende assistent voor algemene werkruimte-taken.',
    systemPrompt: buildClawAgentSystemPrompt('general-purpose'),
    allowedTools: allowedToolsForClawSubagent('general-purpose'),
    allowedSummary: [
      'Mag lezen, schrijven en bewerken in de werkruimte',
      'Mag taken structureren en met meerdere tools werken',
      'Kan brede operationele taken oppakken',
    ],
    blockedSummary: [
      'Mag niet buiten de toegewezen taakscope werken',
      'Mag geen onbeperkte autonomie aannemen zonder opdracht',
    ],
    scope: 'workspace_execution',
    deniedToolNames: [],
  },
  {
    type: 'Explore',
    label: 'Explore',
    title: 'Onderzoek Assistent',
    description: 'Leest, zoekt en brengt context in kaart zonder destructieve acties.',
    systemPrompt: buildClawAgentSystemPrompt('Explore'),
    allowedTools: allowedToolsForClawSubagent('Explore'),
    allowedSummary: [
      'Mag code, bestanden en context onderzoeken',
      'Mag web- en tool-zoekacties uitvoeren',
      'Mag kennis en context structureren',
    ],
    blockedSummary: [
      'Mag geen bestanden wijzigen',
      'Mag geen shell- of uitvoeracties doen',
    ],
    scope: 'research_only',
    deniedToolNames: ['bash', 'write_file', 'edit_file', 'PowerShell', 'REPL', 'Config'],
  },
  {
    type: 'Plan',
    label: 'Plan',
    title: 'Planning Assistent',
    description: 'Structureert werk, maakt plannen en stuurt vervolgacties aan.',
    systemPrompt: buildClawAgentSystemPrompt('Plan'),
    allowedTools: allowedToolsForClawSubagent('Plan'),
    allowedSummary: [
      'Mag plannen, todo-lijsten en vervolgstappen maken',
      'Mag context verzamelen en structureren',
      'Mag berichten of samenvattingen teruggeven',
    ],
    blockedSummary: [
      'Mag geen bestanden wijzigen',
      'Mag geen shell-commando’s draaien',
    ],
    scope: 'planning_only',
    deniedToolNames: ['bash', 'write_file', 'edit_file', 'PowerShell', 'REPL', 'Config'],
  },
  {
    type: 'Verification',
    label: 'Verification',
    title: 'Verificatie Assistent',
    description: 'Controleert uitkomsten, draait checks en valideert werk.',
    systemPrompt: buildClawAgentSystemPrompt('Verification'),
    allowedTools: allowedToolsForClawSubagent('Verification'),
    allowedSummary: [
      'Mag validaties en checks uitvoeren',
      'Mag shell of PowerShell gebruiken voor verificatie',
      'Mag resultaten en bevindingen terugrapporteren',
    ],
    blockedSummary: [
      'Mag geen brede productwijzigingen doorvoeren',
      'Mag alleen controleren, niet zelfstandig herontwerpen',
    ],
    scope: 'verification_only',
    deniedToolNames: ['write_file', 'edit_file', 'Config'],
  },
  {
    type: 'claw-guide',
    label: 'Guide',
    title: 'Systeemgids Assistent',
    description: 'Helpt gebruikers en teams begrijpen hoe de workspace werkt.',
    systemPrompt: buildClawAgentSystemPrompt('claw-guide'),
    allowedTools: allowedToolsForClawSubagent('claw-guide'),
    allowedSummary: [
      'Mag uitleg geven over structuur, flows en gebruik',
      'Mag context lezen en samenvatten',
      'Mag kennis en handleidingen raadplegen',
    ],
    blockedSummary: [
      'Mag geen bestanden wijzigen',
      'Mag geen operationele uitvoeracties doen',
    ],
    scope: 'guidance_only',
    deniedToolNames: ['bash', 'write_file', 'edit_file', 'PowerShell', 'REPL', 'Config'],
  },
  {
    type: 'statusline-setup',
    label: 'Statusline Setup',
    title: 'Statusline Assistent',
    description: 'Richt lokale statusline- en configuratiebestanden in.',
    systemPrompt: buildClawAgentSystemPrompt('statusline-setup'),
    allowedTools: allowedToolsForClawSubagent('statusline-setup'),
    allowedSummary: [
      'Mag configuratiebestanden lezen en aanpassen',
      'Mag lokale setup-wijzigingen uitvoeren',
      'Mag gericht tooling en instellingen inrichten',
    ],
    blockedSummary: [
      'Mag geen web- of kennisgedreven researchflows doen',
      'Mag alleen setup-gerelateerd werk uitvoeren',
    ],
    scope: 'local_setup_only',
    deniedToolNames: ['WebFetch', 'WebSearch', 'Skill', 'SendUserMessage', 'REPL'],
  },
];

export function normalizeClawSubagentType(subagentType?: string | null): ClawSubagentType {
  const trimmed = subagentType?.trim() ?? '';
  if (!trimmed) return 'general-purpose';

  const token = trimmed.toLowerCase().replace(/[^a-z]/g, '');
  switch (token) {
    case 'general':
    case 'generalpurpose':
    case 'generalpurposeagent':
      return 'general-purpose';
    case 'explore':
    case 'explorer':
    case 'exploreagent':
      return 'Explore';
    case 'plan':
    case 'planagent':
      return 'Plan';
    case 'verification':
    case 'verificationagent':
    case 'verify':
    case 'verifier':
      return 'Verification';
    case 'clawguide':
    case 'clawguideagent':
    case 'guide':
      return 'claw-guide';
    case 'statusline':
    case 'statuslinesetup':
      return 'statusline-setup';
    default:
      return trimmed as ClawSubagentType;
  }
}

export function allowedToolsForClawSubagent(subagentType: string): string[] {
  const normalized = normalizeClawSubagentType(subagentType);
  switch (normalized) {
    case 'Explore':
      return [
        'read_file',
        'glob_search',
        'grep_search',
        'WebFetch',
        'WebSearch',
        'ToolSearch',
        'Skill',
        'StructuredOutput',
      ];
    case 'Plan':
      return [
        'read_file',
        'glob_search',
        'grep_search',
        'WebFetch',
        'WebSearch',
        'ToolSearch',
        'Skill',
        'TodoWrite',
        'StructuredOutput',
        'SendUserMessage',
      ];
    case 'Verification':
      return [
        'bash',
        'read_file',
        'glob_search',
        'grep_search',
        'WebFetch',
        'WebSearch',
        'ToolSearch',
        'TodoWrite',
        'StructuredOutput',
        'SendUserMessage',
        'PowerShell',
      ];
    case 'claw-guide':
      return [
        'read_file',
        'glob_search',
        'grep_search',
        'WebFetch',
        'WebSearch',
        'ToolSearch',
        'Skill',
        'StructuredOutput',
        'SendUserMessage',
      ];
    case 'statusline-setup':
      return [
        'bash',
        'read_file',
        'write_file',
        'edit_file',
        'glob_search',
        'grep_search',
        'ToolSearch',
      ];
    default:
      return [
        'bash',
        'read_file',
        'write_file',
        'edit_file',
        'glob_search',
        'grep_search',
        'WebFetch',
        'WebSearch',
        'TodoWrite',
        'Skill',
        'ToolSearch',
        'NotebookEdit',
        'Sleep',
        'SendUserMessage',
        'Config',
        'StructuredOutput',
        'REPL',
        'PowerShell',
      ];
  }
}

export function buildClawAgentSystemPrompt(subagentType: string): string {
  const normalized = normalizeClawSubagentType(subagentType);
  return `You are a background sub-agent of type \`${normalized}\`. Work only on the delegated task, use only the tools available to you, do not ask the user questions, and finish with a concise result.`;
}

export function getClawAgentPreset(subagentType?: string | null): ClawAgentPreset {
  const normalized = normalizeClawSubagentType(subagentType);
  return CLAW_AGENT_PRESETS.find((preset) => preset.type === normalized) ?? CLAW_AGENT_PRESETS[0]!;
}

export function buildPresetAgentToolsPayload(params: {
  presetType: ClawSubagentType;
  knowledgeMode?: 'auto' | 'manual';
  knowledgeIds?: string[];
  knowledgeDocs?: string[];
}) {
  const preset = getClawAgentPreset(params.presetType);
  return {
    knowledgeIds: params.knowledgeIds ?? [],
    knowledgeMode: params.knowledgeMode ?? 'manual',
    knowledgeDocs: params.knowledgeDocs ?? [],
    allowedTools: preset.allowedTools,
    subagentType: preset.type,
    policy: {
      scope: preset.scope,
      mode: 'preset' as const,
      allowedSummary: preset.allowedSummary,
      blockedSummary: preset.blockedSummary,
      deniedToolNames: preset.deniedToolNames,
    },
  };
}
