import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { processDocument } from '@/lib/knowledge-processor';
import type { CreateKnowledgeRequest, CreateKnowledgeResponse } from '@/lib/crawl/types';

/**
 * POST /api/admin/crawl/create-knowledge
 *
 * Takes crawl results and creates a properly structured knowledge tree:
 * - Root folder = company name
 * - Category folders (Services, Blog, About, Contact, etc.)
 * - Subfolders based on URL path structure
 * - Files with real page titles (not "Cocreators")
 * - Smart tagging: abstract, keywords, category per document
 */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as CreateKnowledgeRequest;
    const { pages, branding } = body;

    if (!pages || !Array.isArray(pages)) {
      return NextResponse.json({ error: 'Missing pages array' }, { status: 400 });
    }

    const companyName = branding?.companyName || 'Client Website';
    const selectedPages = pages.filter(p => p.selected);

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

    // Analyse pages and build a smart folder structure
    const structure = buildKnowledgeStructure(selectedPages, companyName);

    // Create folders and files
    const folderCache = new Map<string, string>(); // path → folderId
    folderCache.set(`/${companyName}`, rootFolder.id);

    for (const item of structure) {
      if (item.type === 'FOLDER') {
        // Ensure parent exists
        const parentId = folderCache.get(item.parentPath) || rootFolder.id;

        const folder = await prisma.knowledgeFile.create({
          data: {
            name: item.name,
            path: item.path,
            type: 'FOLDER',
            parentId,
            tags: `scraped,${item.category},auto-generated`,
          },
        });
        folderCache.set(item.path, folder.id);
        foldersCreated++;
      } else {
        // FILE — create with smart tagging
        const parentId = folderCache.get(item.parentPath) || rootFolder.id;
        const meta = processDocument(item.name, item.content || '', item.path);

        await prisma.knowledgeFile.create({
          data: {
            name: item.name,
            path: item.path,
            type: 'FILE',
            parentId,
            content: item.content,
            tags: `scraped,${item.category},auto-imported`,
            metadata: JSON.stringify({
              sourceUrl: item.sourceUrl,
              scrapedAt: new Date().toISOString(),
              category: item.category,
            }),
            abstract: meta.abstract,
            keywords: meta.keywords,
            category: meta.category,
            language: meta.language,
            wordCount: meta.wordCount,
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

    return NextResponse.json({
      foldersCreated,
      filesCreated,
      brandConfigUpdated,
    } as CreateKnowledgeResponse);
  } catch (error) {
    console.error('[crawl/create-knowledge] POST error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to create knowledge base' },
      { status: 500 }
    );
  }
}

/* ------------------------------------------------------------------ */
/*  Smart Knowledge Structure Builder                                  */
/* ------------------------------------------------------------------ */

interface StructureItem {
  type: 'FOLDER' | 'FILE';
  name: string;
  path: string;
  parentPath: string;
  category: string;
  content?: string;
  sourceUrl?: string;
}

interface CrawledPage {
  url: string;
  title: string;
  description?: string;
  category: string;
  content: string;
  selected?: boolean;
}

/**
 * Build a knowledge folder/file structure from crawled pages.
 *
 * Strategy:
 * 1. Parse URL path to determine folder hierarchy
 * 2. Use page title (not site name) as filename
 * 3. Group by smart categories based on URL + content
 * 4. Create subfolders for URL path segments
 */
function buildKnowledgeStructure(
  pages: CrawledPage[],
  companyName: string
): StructureItem[] {
  const items: StructureItem[] = [];
  const createdFolders = new Set<string>();
  const root = `/${companyName}`;

  // Category display names
  const CATEGORY_NAMES: Record<string, string> = {
    about: 'Over Ons',
    services: 'Diensten',
    blog: 'Blog & Artikelen',
    contact: 'Contact',
    faq: 'Veelgestelde Vragen',
    legal: 'Juridisch',
    pricing: 'Prijzen',
    portfolio: 'Portfolio & Cases',
    company: 'Bedrijf',
    other: 'Overige Paginas',
  };

  for (const page of pages) {
    // Determine real category from URL
    const category = smartCategorize(page.url, page.title, page.content, page.category);
    const categoryName = CATEGORY_NAMES[category] || CATEGORY_NAMES.other;
    const categoryPath = `${root}/${categoryName}`;

    // Create category folder if needed
    if (!createdFolders.has(categoryPath)) {
      items.push({
        type: 'FOLDER',
        name: categoryName,
        path: categoryPath,
        parentPath: root,
        category,
      });
      createdFolders.add(categoryPath);
    }

    // Parse URL for subfolder structure
    const urlPath = getUrlPath(page.url);
    const segments = urlPath.split('/').filter(Boolean);

    // If more than 2 segments, create subfolder for the section
    let parentPath = categoryPath;
    if (segments.length >= 2) {
      const subfolderName = sanitizeName(segments[0]);
      if (subfolderName && subfolderName.length > 1) {
        const subfolderPath = `${categoryPath}/${capitalize(subfolderName)}`;
        if (!createdFolders.has(subfolderPath)) {
          items.push({
            type: 'FOLDER',
            name: capitalize(subfolderName),
            path: subfolderPath,
            parentPath: categoryPath,
            category,
          });
          createdFolders.add(subfolderPath);
        }
        parentPath = subfolderPath;
      }
    }

    // Create file with real page title
    const fileName = getCleanTitle(page.title, page.url, companyName);
    const filePath = `${parentPath}/${fileName}`;

    items.push({
      type: 'FILE',
      name: fileName,
      path: filePath,
      parentPath,
      category,
      content: page.content,
      sourceUrl: page.url,
    });
  }

  return items;
}

/**
 * Smart categorization — better than just URL patterns.
 * Analyses URL path, title, AND content to determine category.
 */
function smartCategorize(
  url: string,
  title: string,
  content: string,
  fallbackCategory: string
): string {
  const urlPath = getUrlPath(url).toLowerCase();
  const lowerTitle = title.toLowerCase();
  const contentSample = content.slice(0, 1000).toLowerCase();

  // URL-based (strongest signal)
  if (/\/(about|over-ons|over|team|wie-zijn|our-team|mission|visie)/.test(urlPath)) return 'about';
  if (/\/(services?|diensten?|solutions?|products?|aanbod|what-we-do)/.test(urlPath)) return 'services';
  if (/\/(blog|news|nieuws|articles?|insights?|academy|kennisbank|posts?)/.test(urlPath)) return 'blog';
  if (/\/(contact|get-in-touch|neem-contact)/.test(urlPath)) return 'contact';
  if (/\/(faq|veelgestelde|help|support)/.test(urlPath)) return 'faq';
  if (/\/(terms|voorwaarden|privacy|disclaimer|legal|cookies?)/.test(urlPath)) return 'legal';
  if (/\/(pricing|prijzen|tarieven|plans?|pakketten)/.test(urlPath)) return 'pricing';
  if (/\/(portfolio|cases?|case-stud|projects?|referenties?|klanten|clients?)/.test(urlPath)) return 'portfolio';

  // Title-based (secondary signal)
  if (/about|over ons|team|wie zijn|our team/i.test(lowerTitle)) return 'about';
  if (/service|dienst|solution|product|offering/i.test(lowerTitle)) return 'services';
  if (/blog|article|news|insight|academy/i.test(lowerTitle)) return 'blog';
  if (/contact|reach|bereik/i.test(lowerTitle)) return 'contact';
  if (/faq|question|vraag|help/i.test(lowerTitle)) return 'faq';
  if (/terms|privacy|legal|disclaimer/i.test(lowerTitle)) return 'legal';
  if (/pricing|price|tarief|kosten/i.test(lowerTitle)) return 'pricing';
  if (/portfolio|case|project|referent/i.test(lowerTitle)) return 'portfolio';

  // Content-based (weakest signal, but catches remaining)
  if (/insurance|verzekering|polis|claim|coverage|dekking/i.test(contentSample)) return 'services';
  if (/blog|posted|published|author|article/i.test(contentSample)) return 'blog';
  if (/phone|telefoon|email|address|adres|bereik/i.test(contentSample) && content.length < 2000) return 'contact';

  // Homepage
  if (urlPath === '/' || urlPath === '') return 'company';

  return fallbackCategory !== 'Other' ? fallbackCategory.toLowerCase() : 'other';
}

/**
 * Extract a clean, unique page title — NOT the site name.
 */
function getCleanTitle(title: string, url: string, companyName: string): string {
  let clean = title;

  // Remove common site name patterns from title
  // "Solar Insurance - Cocreators" → "Solar Insurance"
  // "Cocreators | About Us" → "About Us"
  // "Cocreators - Solar Insurance" → "Solar Insurance"
  const separators = [' - ', ' | ', ' — ', ' · ', ' :: '];
  for (const sep of separators) {
    if (clean.includes(sep)) {
      const parts = clean.split(sep);
      // Remove the part that's just the company name
      const filtered = parts.filter(
        p => !p.trim().toLowerCase().includes(companyName.toLowerCase())
      );
      if (filtered.length > 0) {
        clean = filtered.join(sep);
      } else {
        // All parts contain company name, take the longest
        clean = parts.sort((a, b) => b.length - a.length)[0];
      }
    }
  }

  // If title is still just the company name, use URL path
  if (clean.toLowerCase().trim() === companyName.toLowerCase() || !clean.trim()) {
    const urlPath = getUrlPath(url);
    const lastSegment = urlPath.split('/').filter(Boolean).pop() || 'index';
    clean = capitalize(lastSegment.replace(/[-_]/g, ' '));
  }

  return sanitizeName(clean).slice(0, 100) || 'Untitled';
}

function getUrlPath(url: string): string {
  try {
    return new URL(url).pathname;
  } catch {
    return url;
  }
}

function sanitizeName(name: string): string {
  return name
    .replace(/[<>:"/\\|?*#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}
