import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getAllSpecialistTemplates, renderSpecialistDocument } from '@/lib/onboarding/specialist-templates';

/**
 * POST /api/onboarding/seed-documents
 *
 * Seeds the specialist output documents as KnowledgeFile entries:
 * 1. /Onboarding/Analyse/*.md — analysis documents per specialist
 * 2. /Wiki/Company/*.md — wiki pages for agent context
 *
 * Reads _document from each CompanyIntelligence section.
 * Called after workspace generation in Phase 5.
 */
export async function POST() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const ci = await prisma.companyIntelligence.findUnique({
    where: { userId: session.user.id },
  });

  if (!ci) return NextResponse.json({ error: 'No CompanyIntelligence found' }, { status: 404 });

  const templates = getAllSpecialistTemplates();
  const seededFiles: string[] = [];

  // Ensure folder structure exists
  const analyseFolder = await ensureFolder('/Onboarding/Analyse', 'Analyse');
  const wikiCompanyFolder = await ensureFolder('/Wiki/Company', 'Company', '/Wiki');

  for (const template of templates) {
    const sectionRaw = (ci as Record<string, unknown>)[template.sectionKey];
    if (!sectionRaw || typeof sectionRaw !== 'string') continue;

    let sectionData: Record<string, unknown>;
    try {
      sectionData = JSON.parse(sectionRaw);
    } catch {
      continue;
    }

    // Use stored _document or render on-the-fly from template
    const identityRaw = (ci as Record<string, unknown>).identity;
    const companyName = identityRaw ? (JSON.parse(identityRaw as string).companyName as string) : '';
    const document = (sectionData._document as string) || renderSpecialistDocument(template.sectionKey, sectionData, companyName);
    if (!document) continue;

    const wordCount = document.split(/\s+/).length;
    const abstract = document.split('\n').find((line) =>
      line.trim() && !line.startsWith('#') && !line.startsWith('---') && !line.startsWith('|') && !line.startsWith('>')
    )?.trim().slice(0, 200) || '';

    // 1. Seed as /Onboarding/Analyse/{filename}
    const analysePath = `/Onboarding/Analyse/${template.filename}`;
    const existingAnalyse = await prisma.knowledgeFile.findFirst({ where: { path: analysePath } });
    if (existingAnalyse) {
      await prisma.knowledgeFile.update({
        where: { id: existingAnalyse.id },
        data: { content: document, abstract, wordCount },
      });
    } else {
      await prisma.knowledgeFile.create({
        data: {
          name: template.filename,
          path: analysePath,
          type: 'FILE',
          parentId: analyseFolder.id,
          content: document,
          category: 'onboarding',
          language: 'nl',
          keywords: `onboarding,analyse,${template.sectionKey},${template.title.toLowerCase()}`,
          tags: 'onboarding,analyse',
          abstract,
          wordCount,
          mimeType: 'text/markdown',
        },
      });
    }
    seededFiles.push(analysePath);

    // 2. Seed as /Wiki/Company/{filename}
    const wikiPath = `/Wiki/Company/${template.filename}`;
    const existingWiki = await prisma.knowledgeFile.findFirst({ where: { path: wikiPath } });
    if (existingWiki) {
      await prisma.knowledgeFile.update({
        where: { id: existingWiki.id },
        data: { content: document, abstract, wordCount },
      });
    } else {
      await prisma.knowledgeFile.create({
        data: {
          name: template.filename,
          path: wikiPath,
          type: 'FILE',
          parentId: wikiCompanyFolder.id,
          content: document,
          category: 'wiki',
          language: 'nl',
          keywords: `wiki,company,${template.sectionKey},${template.title.toLowerCase()}`,
          tags: 'wiki,company',
          abstract,
          wordCount,
          mimeType: 'text/markdown',
        },
      });
    }
    seededFiles.push(wikiPath);
  }

  return NextResponse.json({ ok: true, seeded: seededFiles.length, files: seededFiles });
}

/**
 * Ensure a folder exists at the given path, creating parent if needed.
 */
async function ensureFolder(path: string, name: string, parentPath?: string) {
  let folder = await prisma.knowledgeFile.findFirst({
    where: { path, type: 'FOLDER' },
  });

  if (!folder) {
    let parentId: string | null = null;

    if (parentPath) {
      let parent = await prisma.knowledgeFile.findFirst({
        where: { path: parentPath, type: 'FOLDER' },
      });
      if (!parent) {
        parent = await prisma.knowledgeFile.create({
          data: {
            name: parentPath.split('/').pop() || parentPath,
            path: parentPath,
            type: 'FOLDER',
            language: 'nl',
            keywords: '',
            tags: '',
          },
        });
      }
      parentId = parent.id;
    } else {
      // Check if parent folder exists from the path
      const parentDir = path.split('/').slice(0, -1).join('/');
      if (parentDir && parentDir !== '') {
        const parent = await prisma.knowledgeFile.findFirst({
          where: { path: parentDir, type: 'FOLDER' },
        });
        if (parent) parentId = parent.id;
      }
    }

    folder = await prisma.knowledgeFile.create({
      data: {
        name,
        path,
        type: 'FOLDER',
        parentId,
        language: 'nl',
        keywords: '',
        tags: '',
      },
    });
  }

  return folder;
}
