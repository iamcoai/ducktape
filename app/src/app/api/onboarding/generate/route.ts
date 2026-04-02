import { NextRequest } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import type { BrandingData } from '@/lib/crawl/types';
import type { BusinessProfile } from '@/lib/stores/onboarding-store';

export interface GenerateEvent {
  type: 'step_start' | 'step_done' | 'step_error' | 'progress' | 'complete' | 'error';
  stepId?: string;
  label?: string;
  detail?: string;
  progress?: number;
  result?: { projectsCreated: number; agentsCreated: number };
  message?: string;
}

/**
 * POST /api/onboarding/generate
 * Sets up the workspace based on branding + business profile.
 * Streams SSE progress events.
 * Body: { branding: BrandingData, businessProfile: BusinessProfile }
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

  try {
    const body = await req.json();
    branding = body.branding;
    businessProfile = body.businessProfile;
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

      try {
        // --- Step 1: Branding ---
        send({ type: 'step_start', stepId: 'branding', label: 'Branding bijwerken', progress: 5 });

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
            },
          });
        }

        send({ type: 'step_done', stepId: 'branding', detail: branding.companyName, progress: 20 });

        // --- Step 2: Afdelingen ---
        send({ type: 'step_start', stepId: 'departments', label: 'Afdelingen controleren', progress: 25 });

        const deptCount = await prisma.department.count();
        send({
          type: 'step_done',
          stepId: 'departments',
          detail: `${deptCount} afdelingen klaar`,
          progress: 35,
        });

        // --- Step 3: Projecten ---
        send({ type: 'step_start', stepId: 'projects', label: 'Projecten aanmaken', progress: 40 });

        // Find a suitable department to attach projects to
        const generalDept = await prisma.department.findFirst({
          orderBy: { order: 'asc' },
        });

        if (generalDept && businessProfile.diensten?.length > 0) {
          // Create up to 3 projects from the top services
          const services = businessProfile.diensten.slice(0, 3);
          for (let i = 0; i < services.length; i++) {
            const service = services[i];
            const prefix = service
              .split(' ')
              .map((w: string) => w[0]?.toUpperCase() ?? '')
              .join('')
              .slice(0, 4) || `P${i + 1}`;

            // Check if project with same prefix already exists
            const existingProject = await prisma.project.findFirst({
              where: { prefix: prefix.toUpperCase() },
            });

            if (!existingProject) {
              const project = await prisma.project.create({
                data: {
                  name: service,
                  description: `Project voor ${service} bij ${branding.companyName}`,
                  prefix: prefix.toUpperCase(),
                  departmentId: generalDept.id,
                  ownerId: userId,
                  color: ['#3B82F6', '#10B981', '#F59E0B'][i % 3],
                  icon: 'Folder',
                },
              });

              await prisma.kanbanBoard.create({
                data: {
                  name: `${prefix.toUpperCase()} Board`,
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
              detail: `${i + 1}/${services.length} aangemaakt`,
              progress: 40 + Math.round(((i + 1) / services.length) * 20),
            });
          }
        }

        send({
          type: 'step_done',
          stepId: 'projects',
          detail: `${projectsCreated} projecten aangemaakt`,
          progress: 65,
        });

        // --- Step 4: AI Assistenten ---
        send({ type: 'step_start', stepId: 'agents', label: 'AI Assistenten aanmaken', progress: 70 });

        // Create a general business assistant based on the profile
        const existingAgents = await prisma.agent.count({ where: { userId } });

        if (existingAgents === 0) {
          const agentDefs = [
            {
              name: `${branding.companyName} Assistent`,
              description: `Algemene AI assistent voor ${branding.companyName}`,
              systemPrompt: `Je bent een AI assistent voor ${branding.companyName}. ${businessProfile.communicatiestijl ? `Communicatiestijl: ${businessProfile.communicatiestijl}.` : ''} Bedrijf actief in ${businessProfile.branche} voor ${businessProfile.doelgroep}. Diensten: ${businessProfile.diensten.join(', ')}.`,
            },
            {
              name: 'Content Schrijver',
              description: 'Schrijft teksten in de stijl van het bedrijf',
              systemPrompt: `Je bent een content schrijver voor ${branding.companyName}. Schrijf op een ${businessProfile.communicatiestijl || 'professionele en toegankelijke'} manier. Kernwaarden: ${businessProfile.kernwaarden.join(', ')}.`,
            },
          ];

          for (const def of agentDefs) {
            await prisma.agent.create({
              data: {
                name: def.name,
                description: def.description,
                systemPrompt: def.systemPrompt,
                model: 'openai/gpt-4o',
                userId,
              },
            });
            agentsCreated++;
          }
        }

        send({
          type: 'step_done',
          stepId: 'agents',
          detail: agentsCreated > 0 ? `${agentsCreated} assistenten aangemaakt` : 'Assistenten al aanwezig',
          progress: 95,
        });

        // --- Complete ---
        send({
          type: 'complete',
          progress: 100,
          result: { projectsCreated, agentsCreated },
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Generatie mislukt';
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
