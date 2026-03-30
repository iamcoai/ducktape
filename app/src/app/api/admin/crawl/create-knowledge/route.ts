import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import type { CreateKnowledgeRequest, CreateKnowledgeResponse, PageCategory } from '@/lib/crawl/types';

/**
 * POST /api/admin/crawl/create-knowledge
 *
 * Takes the crawl results and creates a full knowledge tree + updates branding.
 */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as CreateKnowledgeRequest;
    const { pages, branding } = body;

    if (!pages || !Array.isArray(pages)) {
      return NextResponse.json({ error: 'Missing pages array' }, { status: 400 });
    }

    const companyName = branding?.companyName || 'Client Website';

    // Group pages by category
    const grouped = new Map<PageCategory, typeof pages>();
    for (const page of pages) {
      if (!page.selected) continue;
      const list = grouped.get(page.category) || [];
      list.push(page);
      grouped.set(page.category, list);
    }

    let foldersCreated = 0;
    let filesCreated = 0;

    // Create root folder
    const rootFolder = await prisma.knowledgeFile.create({
      data: {
        name: companyName,
        path: `/${companyName}`,
        type: 'FOLDER',
        parentId: null,
        tags: 'scraped,auto-generated',
      },
    });
    foldersCreated++;

    // Create category folders and files
    for (const [category, categoryPages] of grouped) {
      const categoryFolder = await prisma.knowledgeFile.create({
        data: {
          name: category,
          path: `/${companyName}/${category}`,
          type: 'FOLDER',
          parentId: rootFolder.id,
          tags: `scraped,${category.toLowerCase()},auto-generated`,
        },
      });
      foldersCreated++;

      for (const page of categoryPages) {
        // Clean the title for use as a filename
        const fileName = sanitizeFileName(page.title || 'Untitled');

        await prisma.knowledgeFile.create({
          data: {
            name: fileName,
            path: `/${companyName}/${category}/${fileName}`,
            type: 'FILE',
            parentId: categoryFolder.id,
            content: page.content,
            tags: `scraped,${category.toLowerCase()},auto-imported`,
            metadata: JSON.stringify({
              sourceUrl: page.url,
              scrapedAt: new Date().toISOString(),
              category: page.category,
            }),
          },
        });
        filesCreated++;
      }
    }

    // Update BrandConfig
    let brandConfigUpdated = false;
    if (branding) {
      const existing = await prisma.brandConfig.findFirst();
      if (existing) {
        await prisma.brandConfig.update({
          where: { id: existing.id },
          data: {
            companyName: branding.companyName || existing.companyName,
            logo: branding.logo ?? existing.logo,
            primaryColor: branding.primaryColor || existing.primaryColor,
            secondaryColor: branding.secondaryColor || existing.secondaryColor,
            toneOfVoice: branding.toneOfVoice || existing.toneOfVoice,
            scrapedData: JSON.stringify(branding),
          },
        });
      } else {
        await prisma.brandConfig.create({
          data: {
            companyName: branding.companyName || 'Client',
            logo: branding.logo,
            primaryColor: branding.primaryColor || '#0066FF',
            secondaryColor: branding.secondaryColor || '#1A1A2E',
            toneOfVoice: branding.toneOfVoice,
            scrapedData: JSON.stringify(branding),
          },
        });
      }
      brandConfigUpdated = true;
    }

    const response: CreateKnowledgeResponse = {
      foldersCreated,
      filesCreated,
      brandConfigUpdated,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('[crawl/create-knowledge] POST error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to create knowledge base' },
      { status: 500 }
    );
  }
}

/**
 * Clean a string for use as a file name.
 */
function sanitizeFileName(name: string): string {
  return name
    .replace(/[<>:"/\\|?*]/g, '') // Remove illegal chars
    .replace(/\s+/g, ' ') // Collapse whitespace
    .trim()
    .slice(0, 100) || 'Untitled';
}
