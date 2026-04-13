import type { BrandingData } from '@/lib/crawl/types';
import type { BusinessProfile } from '@/lib/stores/onboarding-store';
import {
  type AgentTemplate,
  BRANCH_OPTIONS,
  fillTemplate,
  getFullTemplateForBranch,
  getUniversalTemplates,
} from '@/lib/branch-templates';
import { getClawAgentPreset, type ClawSubagentType } from '@/lib/claw-agent-presets';

export interface OnboardingAgentPlan {
  templateName: string;
  name: string;
  description: string;
  systemPrompt: string;
  knowledgeDocs: string[];
  source: 'universeel' | 'branche';
  sourceLabel: string;
  reason: string;
  presetType: ClawSubagentType;
  presetLabel: string;
}

function matchBranchKey(brancheText: string): string {
  if (!brancheText) return 'overig';
  const lower = brancheText.toLowerCase().trim();

  const idx = BRANCH_OPTIONS.findIndex((b) => b.toLowerCase() === lower);
  if (idx >= 0) {
    return BRANCH_OPTIONS[idx]
      .toLowerCase()
      .replace(/[&]/g, '')
      .replace(/\s+/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '');
  }

  for (const option of BRANCH_OPTIONS) {
    if (lower.includes(option.toLowerCase()) || option.toLowerCase().includes(lower)) {
      return option
        .toLowerCase()
        .replace(/[&]/g, '')
        .replace(/\s+/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_|_$/g, '');
    }
  }

  return 'overig';
}

function buildTemplateData(
  branding: BrandingData | null,
  profile: BusinessProfile
): Record<string, string> {
  const diensten = Array.isArray(profile.diensten) ? profile.diensten.filter(Boolean) : [];
  const kernwaarden = Array.isArray(profile.kernwaarden) ? profile.kernwaarden : [];

  return {
    bedrijfsnaam: branding?.companyName || profile.naam || 'Mijn Bedrijf',
    branche: profile.branche || '',
    diensten: diensten.join(', '),
    doelgroep: profile.doelgroep || '',
    communicatiestijl: profile.communicatiestijl || branding?.toneOfVoice || '',
    kernwaarden: kernwaarden.join(', '),
    regio: profile.regio || 'Nederland',
    medewerkers_aantal: profile.aantalMedewerkers?.toString() || '',
    missie: '',
    visie: '',
    tagline: '',
    primary_color: branding?.primaryColor || '#0066FF',
  };
}

function presetTypeForTemplate(agentTemplate: AgentTemplate): ClawSubagentType {
  const label = `${agentTemplate.name} ${agentTemplate.description}`.toLowerCase();
  if (label.includes('directie') || label.includes('strategie')) return 'general-purpose';
  if (label.includes('planning') || label.includes('project') || label.includes('route')) return 'Plan';
  if (label.includes('controle') || label.includes('kwaliteit') || label.includes('review')) return 'Verification';
  if (label.includes('helpdesk') || label.includes('klantenservice') || label.includes('gids')) return 'claw-guide';
  if (label.includes('marketing') || label.includes('creatief') || label.includes('development') || label.includes('advies')) return 'Explore';
  return 'general-purpose';
}

export function buildOnboardingAgentPlan(
  businessProfile: BusinessProfile,
  branding: BrandingData | null
): OnboardingAgentPlan[] {
  const branchKey = matchBranchKey(businessProfile.branche);
  const universal = getUniversalTemplates();
  const templates = (() => {
    try {
      return getFullTemplateForBranch(branchKey);
    } catch {
      return universal;
    }
  })();
  const templateData = buildTemplateData(branding, businessProfile);
  const universalNames = new Set(universal.agents.map((agent) => agent.name));

  return templates.agents.map((agentTemplate) => {
    const source = universalNames.has(agentTemplate.name) ? 'universeel' : 'branche';
    const presetType = presetTypeForTemplate(agentTemplate);
    const preset = getClawAgentPreset(presetType);

    return {
      templateName: agentTemplate.name,
      name: fillTemplate(agentTemplate.name, templateData),
      description: fillTemplate(agentTemplate.description, templateData),
      systemPrompt: fillTemplate(agentTemplate.systemPromptTemplate, templateData),
      knowledgeDocs: agentTemplate.knowledgeDocs,
      source,
      sourceLabel: source === 'universeel' ? 'Universeel' : `Branche: ${businessProfile.branche}`,
      reason: source === 'universeel'
        ? `Deze assistent hoort bij vrijwel elk MKB-bedrijf en ondersteunt een kernfunctie in de werkruimte.`
        : `Deze assistent past bij ${businessProfile.branche} en ondersteunt werk dat specifiek is voor deze branche.`,
      presetType,
      presetLabel: preset.label,
    };
  });
}
