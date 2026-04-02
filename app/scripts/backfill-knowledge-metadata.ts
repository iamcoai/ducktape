import { PrismaClient } from '@prisma/client';

const STOP_WORDS = new Set([
  'de', 'het', 'een', 'en', 'van', 'in', 'is', 'op', 'dat', 'die', 'niet',
  'zijn', 'voor', 'aan', 'met', 'als', 'maar', 'om', 'ook', 'dan', 'nog',
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
  'of', 'with', 'by', 'from', 'is', 'are', 'was', 'were', 'be', 'been',
  'has', 'have', 'had', 'do', 'does', 'did', 'will', 'would', 'could',
  'should', 'may', 'might', 'can', 'this', 'that', 'these', 'those',
  'it', 'its', 'not', 'no', 'so', 'if', 'than', 'too', 'very', 'just',
]);

const CATEGORY_PATTERNS = [
  { category: 'about', pattern: /about|over.?ons|team|who.?we.?are|missie|visie/i },
  { category: 'services', pattern: /services?|diensten?|solutions?|products?|aanbod/i },
  { category: 'blog', pattern: /blog|news|nieuws|insights?|artikelen?|articles?/i },
  { category: 'contact', pattern: /contact|get.?in.?touch/i },
  { category: 'faq', pattern: /faq|veelgestelde|help|support/i },
  { category: 'legal', pattern: /terms|voorwaarden|privacy|disclaimer/i },
  { category: 'pricing', pattern: /pricing|prijzen|tarieven|kosten/i },
  { category: 'portfolio', pattern: /portfolio|cases?|projecten|referenties?/i },
];

function processDoc(name: string, content: string, path: string) {
  const text = content || '';
  const words = text.split(/\s+/).filter(Boolean);

  // Abstract
  const lines = text.split('\n').filter((l: string) => l.trim());
  const heading =
    lines
      .find((l: string) => l.startsWith('#'))
      ?.replace(/^#+\s*/, '')
      .trim() || name;
  const para =
    lines
      .find(
        (l: string) =>
          !l.startsWith('#') && !l.startsWith('-') && l.trim().length > 20
      )
      ?.trim() || '';
  const abstract = (para ? `${heading}: ${para}` : heading).slice(0, 300);

  // Keywords
  const tokens = text
    .toLowerCase()
    .replace(/[^\w\s-]/g, ' ')
    .split(/[\s\-\/,.\n]+/)
    .filter((t: string) => t.length > 2 && !STOP_WORDS.has(t));
  const freq = new Map<string, number>();
  for (const t of tokens) freq.set(t, (freq.get(t) || 0) + 1);
  const keywords = [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([w]) => w)
    .join(',');

  // Category
  const combined = `${path} ${name}`.toLowerCase();
  let category = 'other';
  for (const { category: cat, pattern } of CATEGORY_PATTERNS) {
    if (pattern.test(combined)) {
      category = cat;
      break;
    }
  }

  // Language
  const sample = text.toLowerCase().split(/\s+/).slice(0, 200);
  const nlScore = sample.filter((w: string) =>
    ['de', 'het', 'een', 'en', 'van', 'voor', 'dat', 'niet'].includes(w)
  ).length;
  const enScore = sample.filter((w: string) =>
    ['the', 'and', 'for', 'that', 'with', 'are', 'from', 'have'].includes(w)
  ).length;

  return {
    abstract,
    keywords,
    category,
    language: nlScore >= enScore ? 'nl' : 'en',
    wordCount: words.length,
  };
}

async function main() {
  const prisma = new PrismaClient();
  const files = await prisma.knowledgeFile.findMany({ where: { type: 'FILE' } });
  console.log(`Backfilling ${files.length} documents...`);

  for (const file of files) {
    const meta = processDoc(file.name, file.content || '', file.path);
    await prisma.knowledgeFile.update({
      where: { id: file.id },
      data: meta,
    });
    console.log(
      `  ✓ ${file.name} → [${meta.category}] ${meta.keywords.split(',').slice(0, 3).join(', ')}`
    );
  }

  console.log('Done.');
  await prisma.$disconnect();
}

main().catch(console.error);
