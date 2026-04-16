/**
 * Document pre-processing pipeline.
 * Extracts metadata BEFORE storage for fast SQL retrieval.
 *
 * Inspired by:
 * - Context-Hub frontmatter.js: structured metadata at document top
 * - Context-Hub bm25.js: tokenize + keyword extraction
 * - OpenViking context.py: L0 abstract generation
 * - COCREATORS categorizer.ts: URL/content-based categorization
 */

export interface DocumentMetadata {
  abstract: string;
  keywords: string;
  category: string;
  language: string;
  wordCount: number;
}

const STOP_WORDS = new Set([
  // Dutch
  'de', 'het', 'een', 'en', 'van', 'in', 'is', 'op', 'dat', 'die', 'niet',
  'zijn', 'voor', 'aan', 'met', 'als', 'maar', 'om', 'ook', 'dan', 'nog',
  'bij', 'na', 'uit', 'wel', 'geen', 'kan', 'meer', 'moet', 'al', 'was',
  'tot', 'door', 'over', 'naar', 'deze', 'wordt', 'dit', 'wat', 'worden',
  'haar', 'hun', 'wij', 'zij', 'jij', 'hij', 'ons', 'onze', 'jullie',
  // English
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
  'of', 'with', 'by', 'from', 'is', 'are', 'was', 'were', 'be', 'been',
  'has', 'have', 'had', 'do', 'does', 'did', 'will', 'would', 'could',
  'should', 'may', 'might', 'can', 'this', 'that', 'these', 'those',
  'it', 'its', 'not', 'no', 'so', 'if', 'than', 'too', 'very', 'just',
  'about', 'up', 'out', 'all', 'your', 'our', 'we', 'you', 'they',
]);

const CATEGORY_PATTERNS: Array<{ category: string; pattern: RegExp }> = [
  { category: 'about', pattern: /about|over.?ons|team|who.?we.?are|missie|visie|history/i },
  { category: 'services', pattern: /services?|diensten?|solutions?|oplossingen?|products?|producten?|aanbod/i },
  { category: 'blog', pattern: /blog|news|nieuws|insights?|artikelen?|articles?|posts?|updates?/i },
  { category: 'contact', pattern: /contact|get.?in.?touch|neem.?contact/i },
  { category: 'faq', pattern: /faq|veelgestelde|help|support|knowledge.?base/i },
  { category: 'legal', pattern: /terms|voorwaarden|privacy|disclaimer|cookies?|gdpr|avg/i },
  { category: 'pricing', pattern: /pricing|prijzen|tarieven|plans?|pakketten|kosten/i },
  { category: 'portfolio', pattern: /portfolio|cases?|case.?stud|work|projecten|referenties?|klanten/i },
];

/**
 * Analyse document content and generate metadata before storage.
 * No vector DB, no LLM — pure text analysis.
 */
export function processDocument(
  name: string,
  content: string,
  path: string
): DocumentMetadata {
  const text = content || '';

  return {
    abstract: extractAbstract(text, name),
    keywords: extractKeywords(text),
    category: categorizeDocument(name, path, text),
    language: detectLanguage(text),
    wordCount: text.split(/\s+/).filter(Boolean).length,
  };
}

/**
 * L0 Abstract: first heading + first paragraph.
 * Max 300 characters.
 */
function extractAbstract(content: string, name: string): string {
  const lines = content.split('\n').filter(l => l.trim());

  const headingLine = lines.find(l => l.startsWith('#'));
  const heading = headingLine
    ? headingLine.replace(/^#+\s*/, '').trim()
    : name;

  const paraLine = lines.find(
    l =>
      !l.startsWith('#') &&
      !l.startsWith('-') &&
      !l.startsWith('*') &&
      !l.startsWith('|') &&
      l.trim().length > 20
  );
  const para = paraLine?.trim() || '';

  const abstract = para ? `${heading}: ${para}` : heading;
  return abstract.slice(0, 300);
}

/**
 * Extract top-10 keywords using term frequency.
 * Excludes stopwords in both Dutch and English.
 */
function extractKeywords(content: string): string {
  const tokens = content
    .toLowerCase()
    .replace(/[^\w\sàáâãäåèéêëìíîïòóôõöùúûüýÿñç-]/g, ' ')
    .split(/[\s\-\/,.\n]+/)
    .filter(t => t.length > 2 && !STOP_WORDS.has(t));

  const freq = new Map<string, number>();
  for (const token of tokens) {
    freq.set(token, (freq.get(token) || 0) + 1);
  }

  const top = [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([word]) => word);

  return top.join(',');
}

/**
 * Categorize document based on name, path, and content.
 */
function categorizeDocument(
  name: string,
  path: string,
  content: string
): string {
  const combined = `${path} ${name}`.toLowerCase();

  for (const { category, pattern } of CATEGORY_PATTERNS) {
    if (pattern.test(combined)) return category;
  }

  // Fallback: check content headings
  const firstLines = content.slice(0, 500).toLowerCase();
  for (const { category, pattern } of CATEGORY_PATTERNS) {
    if (pattern.test(firstLines)) return category;
  }

  return 'other';
}

/**
 * Simple language detection based on stopword frequency.
 */
function detectLanguage(content: string): string {
  const words = content.toLowerCase().split(/\s+/).slice(0, 200);
  const nlWords = [
    'de', 'het', 'een', 'en', 'van', 'voor', 'dat', 'niet', 'zijn', 'wordt',
    'ook', 'maar',
  ];
  const enWords = [
    'the', 'and', 'for', 'that', 'with', 'are', 'from', 'have', 'this',
    'will', 'not', 'can',
  ];

  let nlScore = 0;
  let enScore = 0;
  for (const w of words) {
    if (nlWords.includes(w)) nlScore++;
    if (enWords.includes(w)) enScore++;
  }

  return nlScore >= enScore ? 'nl' : 'en';
}
