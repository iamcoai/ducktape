import type { BrandingData } from '@/lib/crawl/types';
import { BRANCH_OPTIONS, type AgentTemplate } from '@/lib/branch-templates';
import type { BusinessProfile } from '@/lib/stores/onboarding-store';
import type { ClawSubagentType } from '@/lib/claw-agent-presets';

/**
 * Match vrije branche tekst naar een branch key.
 * Probeert eerst exact match op BRANCH_OPTIONS naam, dan fuzzy op keywords.
 */
export function matchBranchKey(brancheText: string): string {
  if (!brancheText) return 'overig';
  const lower = brancheText.toLowerCase().trim();

  // Exact match op branch option naam
  const idx = BRANCH_OPTIONS.findIndex(
    (b) => b.toLowerCase() === lower
  );
  if (idx >= 0) {
    // Convert display name to key: "Bouw & Installatie" → "bouw_installatie"
    return BRANCH_OPTIONS[idx]
      .toLowerCase()
      .replace(/[&]/g, '')
      .replace(/\s+/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '');
  }

  // Fuzzy: check of branche tekst een BRANCH_OPTIONS naam bevat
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

/**
 * Bouw de placeholder data voor fillTemplate() uit branding + businessProfile.
 */
export function buildTemplateData(
  branding: BrandingData,
  profile: BusinessProfile
): Record<string, string> {
  const diensten = Array.isArray(profile.diensten)
    ? profile.diensten.map((d: string | { naam?: string }) => typeof d === 'string' ? d : (d as { naam?: string }).naam || '').filter(Boolean)
    : [];
  const kernwaarden = Array.isArray(profile.kernwaarden) ? profile.kernwaarden : [];
  const doelgroep = typeof profile.doelgroep === 'string'
    ? profile.doelgroep
    : '';

  return {
    bedrijfsnaam: branding.companyName || profile.naam || 'Mijn Bedrijf',
    branche: profile.branche || '',
    diensten: diensten.join(', '),
    doelgroep,
    communicatiestijl: profile.communicatiestijl || branding.toneOfVoice || '',
    kernwaarden: kernwaarden.join(', '),
    regio: profile.regio || 'Nederland',
    medewerkers_aantal: profile.aantalMedewerkers?.toString() || '',
    missie: '',
    visie: '',
    tagline: '',
    primary_color: branding.primaryColor || '#0066FF',
  };
}

export function derivePresetTypeForTemplate(agentTemplate: AgentTemplate): ClawSubagentType {
  const label = `${agentTemplate.name} ${agentTemplate.description}`.toLowerCase();
  if (label.includes('directie') || label.includes('strategie')) return 'general-purpose';
  if (label.includes('planning') || label.includes('project') || label.includes('route')) return 'Plan';
  if (label.includes('controle') || label.includes('kwaliteit') || label.includes('review')) return 'Verification';
  if (label.includes('helpdesk') || label.includes('klantenservice') || label.includes('gids')) return 'claw-guide';
  if (label.includes('marketing') || label.includes('creatief') || label.includes('development') || label.includes('advies')) return 'Explore';
  return 'general-purpose';
}
