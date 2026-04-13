import { NextRequest } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import type { BrandingData } from '@/lib/crawl/types';
import type { BusinessProfile } from '@/lib/stores/onboarding-store';
import {
  getFullTemplateForBranch,
  getUniversalTemplates,
  fillTemplate,
} from '@/lib/branch-templates';
import { buildPresetAgentToolsPayload } from '@/lib/claw-agent-presets';
import { resolveNativePaperclipCompany } from '@/lib/paperclip-native';
import { buildTemplateData, derivePresetTypeForTemplate, matchBranchKey } from '@/lib/onboarding-template-utils';

/** Parse employee count string ("1-5", "21-50") to a number (midpoint) or null */
function parseEmployeeCount(val: unknown): number | null {
  if (typeof val === 'number') return val;
  if (typeof val !== 'string' || !val) return null;
  const match = val.match(/(\d+)/);
  return match ? parseInt(match[1], 10) : null;
}

export interface GenerateEvent {
  type: 'step_start' | 'step_done' | 'step_error' | 'progress' | 'complete' | 'error';
  stepId?: string;
  label?: string;
  detail?: string;
  progress?: number;
  result?: { projectsCreated: number; agentsCreated: number; docsCreated: number; deptsCreated: number };
  message?: string;
}

/**
 * POST /api/onboarding/generate
 * Genereert de complete werkruimte op basis van branding + bedrijfsprofiel.
 * Gebruikt branch-templates voor assistenten, documenten, afdelingen, projecten.
 * Streamt SSE progress events.
 */
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let branding: BrandingData;
  let businessProfile: BusinessProfile;
  let selectedAgentTemplateNames: string[] | null = null;

  try {
    const body = await req.json();
    branding = body.branding;
    businessProfile = body.businessProfile;
    selectedAgentTemplateNames = Array.isArray(body.selectedAgentTemplateNames)
      ? body.selectedAgentTemplateNames.filter((value: unknown): value is string => typeof value === 'string' && value.trim().length > 0)
      : null;
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (!branding || !businessProfile) {
    return new Response(JSON.stringify({ error: 'Missing branding or businessProfile' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const encoder = new TextEncoder();
  const userId = session.user.id;

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: GenerateEvent) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        } catch {
          // Stream closed
        }
      };

      let projectsCreated = 0;
      let agentsCreated = 0;
      let docsCreated = 0;
      let deptsCreated = 0;

      try {
        // --- Resolve branch templates ---
        const branchKey = matchBranchKey(businessProfile.branche);
        let templates;
        try {
          templates = getFullTemplateForBranch(branchKey);
        } catch {
          // Fallback naar universele templates als branch key niet bestaat
          templates = getUniversalTemplates();
        }
        const templateData = buildTemplateData(branding, businessProfile);

        console.log(`[GENERATE] Branch: "${businessProfile.branche}" → key: "${branchKey}" → ${templates.agents.length} agents, ${templates.documents.length} docs, ${templates.departments.length} depts, ${templates.projects.length} projects`);

        // --- Step 1: Branding ---
        send({ type: 'step_start', stepId: 'branding', label: 'Huisstijl bijwerken', progress: 5 });

        const existingBrand = await prisma.brandConfig.findFirst();
        if (existingBrand) {
          await prisma.brandConfig.update({
            where: { id: existingBrand.id },
            data: {
              companyName: branding.companyName || existingBrand.companyName,
              logo: branding.logo || existingBrand.logo,
              primaryColor: branding.primaryColor || existingBrand.primaryColor,
              secondaryColor: branding.secondaryColor || existingBrand.secondaryColor,
              toneOfVoice: branding.toneOfVoice || existingBrand.toneOfVoice,
              branch: branchKey,
              region: businessProfile.regio || existingBrand.region,
              coreValues: JSON.stringify(Array.isArray(businessProfile.kernwaarden) ? businessProfile.kernwaarden : []),
              services: JSON.stringify(Array.isArray(businessProfile.diensten) ? businessProfile.diensten : []),
              targetAudience: JSON.stringify({ doelgroep: businessProfile.doelgroep || '' }),
              employeeCount: parseEmployeeCount(businessProfile.aantalMedewerkers) ?? existingBrand.employeeCount,
              businessProfile: JSON.stringify(businessProfile),
            },
          });
        } else {
          await prisma.brandConfig.create({
            data: {
              companyName: branding.companyName || 'Mijn Bedrijf',
              logo: branding.logo,
              primaryColor: branding.primaryColor || '#0066FF',
              secondaryColor: branding.secondaryColor || '#1A1A2E',
              toneOfVoice: branding.toneOfVoice,
              branch: branchKey,
              region: businessProfile.regio || 'Nederland',
              coreValues: JSON.stringify(Array.isArray(businessProfile.kernwaarden) ? businessProfile.kernwaarden : []),
              services: JSON.stringify(Array.isArray(businessProfile.diensten) ? businessProfile.diensten : []),
              targetAudience: JSON.stringify({ doelgroep: businessProfile.doelgroep || '' }),
              employeeCount: parseEmployeeCount(businessProfile.aantalMedewerkers) ?? null,
              businessProfile: JSON.stringify(businessProfile),
            },
          });
        }

        send({ type: 'step_done', stepId: 'branding', detail: branding.companyName, progress: 15 });

        // --- Step 2: Afdelingen uit templates ---
        send({ type: 'step_start', stepId: 'departments', label: 'Afdelingen instellen', progress: 18 });

        for (const dept of templates.departments) {
          await prisma.department.upsert({
            where: { slug: dept.slug },
            update: { name: dept.name, icon: dept.icon, color: dept.color },
            create: { name: dept.name, slug: dept.slug, icon: dept.icon, color: dept.color, order: deptsCreated },
          });
          deptsCreated++;
        }

        send({
          type: 'step_done',
          stepId: 'departments',
          detail: `${deptsCreated} afdelingen klaar`,
          progress: 25,
        });

        // --- Step 3: Kennisbank documenten uit templates ---
        send({ type: 'step_start', stepId: 'knowledge', label: 'Kennisbank vullen', progress: 28 });

        // Maak folders per categorie
        const folderIds: Record<string, string> = {};
        const uniqueFolders = [...new Set(templates.documents.map((d) => d.folder))];

        for (const folderName of uniqueFolders) {
          const existing = await prisma.knowledgeFile.findFirst({
            where: { name: folderName, type: 'FOLDER', parentId: null },
          });
          if (existing) {
            folderIds[folderName] = existing.id;
          } else {
            const folder = await prisma.knowledgeFile.create({
              data: {
                name: folderName,
                path: `/${folderName}`,
                type: 'FOLDER',
                parentId: null,
                content: '',
              },
            });
            folderIds[folderName] = folder.id;
          }
        }

        // Maak documenten met gevulde templates
        for (let i = 0; i < templates.documents.length; i++) {
          const docTemplate = templates.documents[i];
          const content = fillTemplate(docTemplate.contentTemplate, templateData);
          const docName = fillTemplate(docTemplate.name, templateData);

          // Check of document al bestaat
          const existing = await prisma.knowledgeFile.findFirst({
            where: { name: `${docName}.md`, parentId: folderIds[docTemplate.folder] || null },
          });

          if (!existing) {
            const wordCount = content.split(/\s+/).length;
            await prisma.knowledgeFile.create({
              data: {
                name: `${docName}.md`,
                path: `/${docTemplate.folder}/${docName}.md`,
                type: 'FILE',
                parentId: folderIds[docTemplate.folder] || null,
                content,
                tags: `${docTemplate.category},auto-generated`,
                category: docTemplate.category,
                wordCount,
                language: 'nl',
              },
            });
            docsCreated++;
          }

          send({
            type: 'progress',
            stepId: 'knowledge',
            detail: `${i + 1}/${templates.documents.length} documenten`,
            progress: 28 + Math.round(((i + 1) / templates.documents.length) * 17),
          });
        }

        send({
          type: 'step_done',
          stepId: 'knowledge',
          detail: `${docsCreated} documenten aangemaakt`,
          progress: 45,
        });

        // --- Step 4: Projecten uit templates ---
        send({ type: 'step_start', stepId: 'projects', label: 'Projecten aanmaken', progress: 48 });

        for (let i = 0; i < templates.projects.length; i++) {
          const projTemplate = templates.projects[i];
          const projName = fillTemplate(projTemplate.name, templateData);
          const projDesc = fillTemplate(projTemplate.description, templateData);

          // Vind department
          const dept = await prisma.department.findUnique({ where: { slug: projTemplate.departmentSlug } });

          // Check of project al bestaat
          const existingProj = await prisma.project.findFirst({ where: { prefix: projTemplate.prefix } });

          if (!existingProj) {
            const project = await prisma.project.create({
              data: {
                name: projName,
                description: projDesc,
                prefix: projTemplate.prefix,
                departmentId: dept?.id ?? (await prisma.department.findFirst({ orderBy: { order: 'asc' } }))?.id ?? '',
                ownerId: userId,
                color: dept?.color || ['#3B82F6', '#10B981', '#F59E0B'][i % 3],
              },
            });

            await prisma.kanbanBoard.create({
              data: {
                name: `${projTemplate.prefix} Board`,
                projectId: project.id,
                columns: {
                  create: [
                    { name: 'Backlog', order: 0 },
                    { name: 'Todo', order: 1 },
                    { name: 'In Progress', order: 2 },
                    { name: 'Review', order: 3 },
                    { name: 'Done', order: 4 },
                  ],
                },
              },
            });

            await prisma.projectMember.create({
              data: { projectId: project.id, userId, role: 'OWNER' },
            });

            projectsCreated++;
          }

          send({
            type: 'progress',
            stepId: 'projects',
            detail: `${i + 1}/${templates.projects.length} projecten`,
            progress: 48 + Math.round(((i + 1) / templates.projects.length) * 17),
          });
        }

        send({
          type: 'step_done',
          stepId: 'projects',
          detail: `${projectsCreated} projecten aangemaakt`,
          progress: 65,
        });

        // --- Step 5: AI Assistenten uit templates ---
        send({ type: 'step_start', stepId: 'agents', label: 'AI Assistenten instellen', progress: 68 });

        const agentsToCreate = selectedAgentTemplateNames && selectedAgentTemplateNames.length > 0
          ? templates.agents.filter((agentTemplate) => selectedAgentTemplateNames!.includes(agentTemplate.name))
          : templates.agents;
        const company = await resolveNativePaperclipCompany();

        for (let i = 0; i < agentsToCreate.length; i++) {
          const agentTemplate = agentsToCreate[i];
          const agentName = fillTemplate(agentTemplate.name, templateData);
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

          // Check of agent al bestaat
          const existing = await prisma.agent.findFirst({ where: { name: agentName, userId } });

          if (!existing) {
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
                userId,
              },
            });
            agentsCreated++;
          }

          send({
            type: 'progress',
            stepId: 'agents',
            detail: `${i + 1}/${agentsToCreate.length} assistenten`,
            progress: 68 + Math.round(((i + 1) / Math.max(agentsToCreate.length, 1)) * 27),
          });
        }

        send({
          type: 'step_done',
          stepId: 'agents',
          detail: `${agentsCreated} assistenten aangemaakt`,
          progress: 95,
        });

        // --- Complete ---
        send({
          type: 'complete',
          progress: 100,
          result: { projectsCreated, agentsCreated, docsCreated, deptsCreated },
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Generatie mislukt';
        console.error('[GENERATE] Error:', err);
        send({ type: 'error', message });
      } finally {
        try {
          controller.close();
        } catch {
          // Already closed
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    },
  });
}
