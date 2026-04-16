import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import type { BrandingData } from '@/lib/crawl/types';
import type { BusinessProfile } from '@/lib/stores/onboarding-store';
import { getFullTemplateForBranch, fillTemplate } from '@/lib/branch-templates';
import { buildPresetAgentToolsPayload } from '@/lib/claw-agent-presets';
import { resolveNativePaperclipCompany } from '@/lib/paperclip-native';
import { buildTemplateData, derivePresetTypeForTemplate, matchBranchKey } from '@/lib/onboarding-template-utils';

function parseJson<T>(value: string | null | undefined): T | null {
  if (!value) return null;
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

function parseStringArray(value: string | null | undefined): string[] {
  const parsed = parseJson<unknown>(value);
  if (Array.isArray(parsed)) {
    return parsed.map((entry) => (typeof entry === 'string' ? entry : '')).filter(Boolean);
  }
  return [];
}

export async function POST() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const brand = await prisma.brandConfig.findFirst();
    if (!brand) {
      return NextResponse.json({ error: 'Branding ontbreekt' }, { status: 404 });
    }

    const parsedProfile = parseJson<BusinessProfile>(brand.businessProfile);
    const targetAudience = parseJson<{ doelgroep?: string }>(brand.targetAudience);
    const services = parseJson<Array<{ name?: string } | string>>(brand.services)
      ?.map((entry) => typeof entry === 'string' ? entry : entry.name || '')
      .filter(Boolean) ?? [];
    const coreValues = parseStringArray(brand.coreValues);

    const businessProfile: BusinessProfile = parsedProfile ?? {
      naam: brand.companyName || 'Mijn Bedrijf',
      branche: brand.branch || 'Overig',
      diensten: services,
      regio: brand.region || 'Nederland',
      doelgroep: targetAudience?.doelgroep || '',
      communicatiestijl: brand.toneOfVoice || '',
      kernwaarden: coreValues,
      aantalMedewerkers: brand.employeeCount ?? undefined,
    };

    const branding: BrandingData = {
      companyName: brand.companyName,
      description: brand.businessProfile || '',
      logo: brand.logo ?? null,
      logos: brand.logo ? [brand.logo] : [],
      primaryColor: brand.primaryColor || '#0066FF',
      secondaryColor: brand.secondaryColor || '#1A1A2E',
      allColors: [
        brand.primaryColor || '#0066FF',
        brand.secondaryColor || '#1A1A2E',
      ],
      toneOfVoice: brand.toneOfVoice || '',
      socialLinks: {},
      contactInfo: { emails: [], phones: [], addresses: [], kvk: '', btw: '' },
    };

    const branchKey = matchBranchKey(businessProfile.branche);
    const templates = getFullTemplateForBranch(branchKey);
    const templateData = buildTemplateData(branding, businessProfile);
    const company = await resolveNativePaperclipCompany();

    let created = 0;
    let skipped = 0;

    for (const agentTemplate of templates.agents) {
      const agentName = fillTemplate(agentTemplate.name, templateData);
      const existing = await prisma.agent.findFirst({
        where: { name: agentName, userId: session.user.id },
      });

      if (existing) {
        skipped++;
        continue;
      }

      const agentDesc = fillTemplate(agentTemplate.description, templateData);
      const systemPrompt = fillTemplate(agentTemplate.systemPromptTemplate, templateData);
      const presetType = derivePresetTypeForTemplate(agentTemplate);
      const toolsJson = JSON.stringify(
        buildPresetAgentToolsPayload({
          presetType,
          knowledgeMode: 'auto',
          knowledgeIds: [],
          knowledgeDocs: agentTemplate.knowledgeDocs,
        })
      );

      await prisma.agent.create({
        data: {
          name: agentName,
          description: agentDesc,
          systemPrompt,
          model: agentTemplate.model || 'openai/gpt-4o',
          tools: toolsJson,
          title: agentName,
          capabilities: agentDesc,
          adapterType: 'process',
          companyId: company.id,
          userId: session.user.id,
        },
      });
      created++;
    }

    return NextResponse.json({
      success: true,
      total: templates.agents.length,
      created,
      skipped,
    });
  } catch (error) {
    console.error('[AGENTS_BACKFILL]', error);
    return NextResponse.json(
      { error: 'Backfill mislukt' },
      { status: 500 }
    );
  }
}
