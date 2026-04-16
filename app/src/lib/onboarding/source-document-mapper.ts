/**
 * Source Document Mapper — Deterministic CrawledPage[] → 12 fixed source documents.
 *
 * This is the OUTPUT CONTRACT of the scraper phase and the INPUT CONTRACT of the
 * specialist phase. Always produces exactly 12 source documents, regardless of
 * website size or content. Empty categories still produce a doc with a
 * placeholder, so the downstream specialist prompts can rely on a stable input
 * shape.
 *
 * Zero AI involvement. Pure regex + routing rules.
 */

import type { CrawledPage, BrandingData } from '@/lib/crawl/types';
import type { ContentBlocks } from '@/lib/scrape/asset-discovery';

/* ================================================================
   Source Document Definitions (the fixed 12)
   ================================================================ */

export type SourceDocumentId =
  | '01-bedrijf-profiel'
  | '02-bedrijf-over-ons'
  | '03-bedrijf-team'
  | '04-aanbod-diensten'
  | '05-aanbod-prijzen'
  | '06-aanbod-cases'
  | '07-klant-faq'
  | '08-klant-contact'
  | '09-klant-reviews'
  | '10-content-blog'
  | '11-legal-documenten'
  | '12-overig-pagina';

export interface SourceDocumentDef {
  id: SourceDocumentId;
  filename: string;
  title: string;
  description: string;
}

export const SOURCE_DOCUMENTS: SourceDocumentDef[] = [
  { id: '01-bedrijf-profiel',    filename: '01-bedrijf-profiel.md',    title: 'Bedrijf — Profiel',           description: 'Homepage content, kernpropositie' },
  { id: '02-bedrijf-over-ons',   filename: '02-bedrijf-over-ons.md',   title: 'Bedrijf — Over Ons',          description: 'Missie, visie, geschiedenis' },
  { id: '03-bedrijf-team',       filename: '03-bedrijf-team.md',       title: 'Bedrijf — Team',              description: 'Team, mensen, organisatie' },
  { id: '04-aanbod-diensten',    filename: '04-aanbod-diensten.md',    title: 'Aanbod — Diensten',           description: 'Producten, diensten, oplossingen' },
  { id: '05-aanbod-prijzen',     filename: '05-aanbod-prijzen.md',     title: 'Aanbod — Prijzen',            description: 'Prijzen, tarieven, pakketten' },
  { id: '06-aanbod-cases',       filename: '06-aanbod-cases.md',       title: 'Aanbod — Cases',              description: 'Cases, portfolio, projecten' },
  { id: '07-klant-faq',          filename: '07-klant-faq.md',          title: 'Klant — FAQ',                 description: 'Veelgestelde vragen, support' },
  { id: '08-klant-contact',      filename: '08-klant-contact.md',      title: 'Klant — Contact',             description: 'Contactgegevens, locatie' },
  { id: '09-klant-reviews',      filename: '09-klant-reviews.md',      title: 'Klant — Reviews',             description: 'Testimonials, reviews, case studies' },
  { id: '10-content-blog',       filename: '10-content-blog.md',       title: 'Content — Blog',              description: 'Blog posts, artikelen (10 meest recente)' },
  { id: '11-legal-documenten',   filename: '11-legal-documenten.md',   title: 'Legal — Documenten',          description: 'Terms, privacy, legal' },
  { id: '12-overig-pagina',      filename: '12-overig-pagina.md',      title: 'Overig — Pagina',             description: 'Overige content' },
];

/* ================================================================
   Routing Rules — Page → SourceDocumentId
   ================================================================ */

const TEAM_URL_PATTERN = /\/(team|our-team|people|medewerkers|collega(s)?|ons-team)(\/|$|\?)/i;
const REVIEWS_URL_PATTERN = /(testimonial|review|case-?stud|referent|succes(verhaal|story)|klantverhaal)/i;

export function routePageToSource(page: CrawledPage): SourceDocumentId {
  const urlPath = safeUrlPath(page.url);
  const urlAndTitle = (urlPath + ' ' + (page.title || '')).toLowerCase();

  switch (page.category) {
    case 'Company':
      return '01-bedrijf-profiel';
    case 'About':
      return TEAM_URL_PATTERN.test(urlPath) ? '03-bedrijf-team' : '02-bedrijf-over-ons';
    case 'Services':
      return '04-aanbod-diensten';
    case 'Pricing':
      return '05-aanbod-prijzen';
    case 'Portfolio':
      return REVIEWS_URL_PATTERN.test(urlAndTitle) ? '09-klant-reviews' : '06-aanbod-cases';
    case 'FAQ':
      return '07-klant-faq';
    case 'Contact':
      return '08-klant-contact';
    case 'Blog':
      return '10-content-blog';
    case 'Legal':
      return '11-legal-documenten';
    case 'Other':
    default:
      return '12-overig-pagina';
  }
}

function safeUrlPath(url: string): string {
  try {
    return new URL(url).pathname;
  } catch {
    return url;
  }
}

/* ================================================================
   Content Merging — Multiple pages → Single markdown doc
   ================================================================ */

const MAX_PAGE_CONTENT_CHARS = 3000; // truncate long pages to prevent token overflow
const MAX_PAGES_PER_DOC = 10; // hard cap for merged pages per source doc

export interface SourceDocument {
  id: SourceDocumentId;
  filename: string;
  title: string;
  content: string;          // merged markdown
  sourcePageCount: number;  // how many scraped pages contributed
  isEmpty: boolean;         // true if placeholder (no content)
  wordCount: number;
}

export interface MapOptions {
  branding?: BrandingData;
  contentBlocks?: ContentBlocks;
}

/**
 * Transforms CrawledPage[] into the fixed 12 source documents.
 * Always returns exactly 12 items in order. Empty categories get placeholders.
 *
 * When `options.branding` is provided, the contact doc is enriched with
 * social URLs + emails + phones + addresses aggregated across the crawl.
 * When `options.contentBlocks` is provided, FAQ / pricing / testimonials
 * blocks found on ANY page (including homepage) are injected into the
 * corresponding source doc, so sites without a dedicated /faq or /pricing
 * page still get structured content.
 */
export function mapPagesToSourceDocuments(
  pages: CrawledPage[],
  options: MapOptions = {},
): SourceDocument[] {
  // Group pages by source doc id
  const buckets = new Map<SourceDocumentId, CrawledPage[]>();
  for (const def of SOURCE_DOCUMENTS) buckets.set(def.id, []);

  for (const page of pages) {
    if (page.status === 'error') continue;
    if (!page.content || page.content.trim().length < 20) continue;
    const docId = routePageToSource(page);
    const bucket = buckets.get(docId);
    if (bucket) bucket.push(page);
  }

  // For the blog bucket: sort by URL descending (most recent URL patterns first)
  const blogPages = buckets.get('10-content-blog') ?? [];
  blogPages.sort((a, b) => b.url.localeCompare(a.url));

  return SOURCE_DOCUMENTS.map((def) => {
    const bucketPages = (buckets.get(def.id) ?? []).slice(0, MAX_PAGES_PER_DOC);
    const doc = renderSourceDocument(def, bucketPages);
    return enrichSourceDocument(doc, def, options);
  });
}

/* ================================================================
   Enrichment: inject branding.contactInfo + contentBlocks
   into the right source docs. Keeps the bucket content untouched
   and appends structured sections below it.
   ================================================================ */

function enrichSourceDocument(
  doc: SourceDocument,
  def: SourceDocumentDef,
  options: MapOptions,
): SourceDocument {
  let extra = '';

  if (def.id === '01-bedrijf-profiel' && options.branding) {
    extra = renderCompanyMeta(options.branding);
  } else if (def.id === '08-klant-contact' && options.branding) {
    extra = renderContactSection(options.branding);
  } else if (def.id === '07-klant-faq' && options.contentBlocks?.faq?.length) {
    extra = renderFaqBlocks(options.contentBlocks.faq);
  } else if (def.id === '09-klant-reviews' && options.contentBlocks?.testimonials?.length) {
    extra = renderTestimonialBlocks(options.contentBlocks.testimonials);
  } else if (def.id === '05-aanbod-prijzen' && options.contentBlocks?.pricing?.length) {
    extra = renderPricingBlocks(options.contentBlocks.pricing);
  }

  if (!extra) return doc;

  const merged = doc.isEmpty
    ? [
        `# ${def.title}`,
        '',
        `_Gestructureerde content uit de hele website (geen dedicated ${def.title} pagina gevonden)._`,
        '',
        extra,
      ].join('\n')
    : doc.content + '\n\n---\n\n' + extra;

  return {
    ...doc,
    content: merged,
    wordCount: countWords(merged),
    isEmpty: false,
  };
}

function renderCompanyMeta(b: BrandingData): string {
  const lines: string[] = ['## Merkmetadata (uit homepage)'];
  if (b.companyName) lines.push(`- **Bedrijfsnaam**: ${b.companyName}`);
  if (b.description) lines.push(`- **Beschrijving**: ${b.description}`);
  if (b.toneOfVoice) lines.push(`- **Tone of voice (uit headings)**: ${b.toneOfVoice.slice(0, 400)}`);
  if (b.primaryColor) lines.push(`- **Primaire kleur**: ${b.primaryColor}`);
  if (b.secondaryColor) lines.push(`- **Secundaire kleur**: ${b.secondaryColor}`);
  if (b.logo) lines.push(`- **Logo**: ${b.logo}`);
  return lines.length > 1 ? lines.join('\n') : '';
}

function renderContactSection(b: BrandingData): string {
  const parts: string[] = [];

  const c = b.contactInfo;
  if (c && (c.emails.length || c.phones.length || c.addresses.length || c.kvk || c.btw)) {
    parts.push('## Gestructureerde contactgegevens');
    if (c.addresses.length) {
      parts.push('');
      parts.push('**Adres:**');
      for (const a of c.addresses.slice(0, 3)) parts.push(`- ${a}`);
    }
    if (c.emails.length) {
      parts.push('');
      parts.push('**E-mail:**');
      for (const e of c.emails.slice(0, 5)) parts.push(`- ${e}`);
    }
    if (c.phones.length) {
      parts.push('');
      parts.push('**Telefoon:**');
      for (const p of c.phones.slice(0, 5)) parts.push(`- ${p}`);
    }
    if (c.kvk || c.btw) {
      parts.push('');
      parts.push('**Juridisch:**');
      if (c.kvk) parts.push(`- KvK-nummer: ${c.kvk}`);
      if (c.btw) parts.push(`- BTW-nummer: ${c.btw}`);
    }
  }

  const s = b.socialLinks;
  if (s && Object.keys(s).length > 0) {
    parts.push('');
    parts.push('## Social media');
    for (const [platform, url] of Object.entries(s)) {
      if (url) parts.push(`- **${platform.charAt(0).toUpperCase() + platform.slice(1)}**: ${url}`);
    }
  }

  return parts.join('\n');
}

function renderFaqBlocks(faq: ContentBlocks['faq']): string {
  const lines: string[] = ['## Veelgestelde vragen (ontdekt op meerdere pagina\'s)'];
  for (const item of faq.slice(0, 25)) {
    lines.push('');
    lines.push(`### ${item.q}`);
    lines.push('');
    lines.push(item.a);
  }
  return lines.join('\n');
}

function renderTestimonialBlocks(testimonials: ContentBlocks['testimonials']): string {
  const lines: string[] = ['## Reviews & testimonials (ontdekt op meerdere pagina\'s)'];
  for (const t of testimonials.slice(0, 15)) {
    lines.push('');
    lines.push(`> ${t.quote}`);
    if (t.author) lines.push(`> — **${t.author}**`);
  }
  return lines.join('\n');
}

function renderPricingBlocks(pricing: ContentBlocks['pricing']): string {
  const lines: string[] = ['## Prijs-elementen (ontdekt op meerdere pagina\'s)'];
  for (const p of pricing.slice(0, 10)) {
    lines.push('');
    const heading = p.name || 'Prijsoptie';
    lines.push(`### ${heading}${p.price ? ` — ${p.price}` : ''}`);
    lines.push('');
    lines.push(p.content);
  }
  return lines.join('\n');
}

function renderSourceDocument(def: SourceDocumentDef, pages: CrawledPage[]): SourceDocument {
  if (pages.length === 0) {
    const placeholder = [
      `# ${def.title}`,
      '',
      '> _Deze informatie is niet gevonden op de website tijdens de scrape._',
      '>',
      '> Voeg handmatig aan door dit bestand te bewerken in de kennisbank.',
      '',
      `**Categorie:** ${def.description}`,
      '',
      '---',
      '',
      '_Geen bron-pagina\'s gevonden in deze categorie._',
    ].join('\n');

    return {
      id: def.id,
      filename: def.filename,
      title: def.title,
      content: placeholder,
      sourcePageCount: 0,
      isEmpty: true,
      wordCount: countWords(placeholder),
    };
  }

  const sections: string[] = [`# ${def.title}`, ''];
  sections.push(`_Samengevoegd uit ${pages.length} website pagina's._`);
  sections.push('');

  for (const page of pages) {
    sections.push(`## Bron: [${page.title || page.url}](${page.url})`);
    sections.push('');
    const content = truncateContent(page.content, MAX_PAGE_CONTENT_CHARS);
    sections.push(content);
    sections.push('');
    sections.push('---');
    sections.push('');
  }

  // Remove trailing separator
  while (sections.length && (sections[sections.length - 1] === '---' || sections[sections.length - 1] === '')) {
    sections.pop();
  }

  const content = sections.join('\n');
  return {
    id: def.id,
    filename: def.filename,
    title: def.title,
    content,
    sourcePageCount: pages.length,
    isEmpty: false,
    wordCount: countWords(content),
  };
}

function truncateContent(content: string, maxChars: number): string {
  if (content.length <= maxChars) return content;
  const truncated = content.slice(0, maxChars);
  const lastNewline = truncated.lastIndexOf('\n');
  const cutPoint = lastNewline > maxChars * 0.8 ? lastNewline : maxChars;
  return truncated.slice(0, cutPoint) + '\n\n_...content afgekapt (te lang)..._';
}

function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

/* ================================================================
   Knowledge base path (used by seed-sources route)
   ================================================================ */

export const WEBSITE_FOLDER_PATH = '/Kennisbank/Website';

export function sourceDocumentPath(filename: string): string {
  return `${WEBSITE_FOLDER_PATH}/${filename}`;
}
