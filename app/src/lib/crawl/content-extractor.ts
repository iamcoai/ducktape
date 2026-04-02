import * as cheerio from 'cheerio';
import TurndownService from 'turndown';

const turndown = new TurndownService({
  headingStyle: 'atx',
  codeBlockStyle: 'fenced',
  bulletListMarker: '-',
});

// Remove images to keep content text-only
turndown.addRule('removeImages', {
  filter: 'img',
  replacement: () => '',
});

/**
 * Extract the main text content from an HTML page and convert to Markdown.
 * Strips navigation, footer, scripts, styles, and other non-content elements.
 */
export function extractContent(html: string, baseUrl: string): { title: string; description: string; markdown: string } {
  const $ = cheerio.load(html);

  // Extract metadata first
  const ogSiteName = $('meta[property="og:site_name"]').attr('content')?.trim() || '';
  const ogTitle = $('meta[property="og:title"]').attr('content')?.trim() || '';
  const htmlTitle = $('title').text().trim();
  const h1Text = $('h1').first().text().trim();

  // Strip site name suffix from title strings (e.g. "Page Title | SiteName" → "Page Title")
  const stripSiteName = (t: string): string => {
    if (!ogSiteName || !t) return t;
    return t.replace(
      new RegExp(`\\s*[-|–—]\\s*${ogSiteName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'i'),
      ''
    ).trim();
  };

  // Priority: h1 (most specific) → og:title → <title> → og:site_name fallback
  const title =
    h1Text ||
    stripSiteName(ogTitle) ||
    stripSiteName(htmlTitle) ||
    ogSiteName ||
    '';

  const description =
    $('meta[name="description"]').attr('content')?.trim() ||
    $('meta[property="og:description"]').attr('content')?.trim() ||
    '';

  // Remove non-content elements
  $('nav, footer, header, aside, script, style, noscript, iframe, svg, form').remove();
  $('[role="navigation"], [role="banner"], [role="contentinfo"]').remove();
  $('.nav, .navbar, .footer, .sidebar, .cookie, .popup, .modal, .menu').remove();

  // Try to find the main content area
  let contentHtml = '';
  const main = $('main, article, [role="main"], .main-content, .content, #content');
  if (main.length > 0) {
    contentHtml = main.first().html() || '';
  } else {
    contentHtml = $('body').html() || '';
  }

  if (!contentHtml.trim()) {
    return { title, description, markdown: '' };
  }

  // Resolve relative URLs in links
  const $content = cheerio.load(contentHtml);
  $content('a').each((_, el) => {
    const href = $content(el).attr('href');
    if (href && !href.startsWith('http') && !href.startsWith('#') && !href.startsWith('mailto:')) {
      try {
        $content(el).attr('href', new URL(href, baseUrl).toString());
      } catch {
        // Skip invalid URLs
      }
    }
  });

  // Convert to Markdown
  const markdown = turndown
    .turndown($content.html() || '')
    .replace(/\n{3,}/g, '\n\n') // Collapse excessive newlines
    .trim();

  return { title, description, markdown };
}

/**
 * Extract all internal links from an HTML page.
 */
export function extractInternalLinks(html: string, baseUrl: string): string[] {
  const $ = cheerio.load(html);
  const links: string[] = [];

  try {
    const base = new URL(baseUrl);

    $('a[href]').each((_, el) => {
      const href = $(el).attr('href');
      if (!href) return;

      try {
        const resolved = new URL(href, baseUrl);

        // Same domain only
        if (resolved.hostname !== base.hostname) return;

        // Skip anchors, mailto, tel, javascript
        if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return;

        // Skip file downloads
        if (/\.(pdf|zip|png|jpg|jpeg|gif|svg|webp|mp4|mp3|doc|docx|xls|xlsx|ppt|pptx|csv)$/i.test(resolved.pathname)) return;

        // Normalise: remove hash, keep path + search
        resolved.hash = '';
        links.push(resolved.toString());
      } catch {
        // Skip invalid URLs
      }
    });
  } catch {
    // Invalid base URL
  }

  return [...new Set(links)];
}

/**
 * Extract branding information from the homepage HTML.
 * Reuses patterns from the existing /api/admin/scrape route.
 */
export function extractBranding(html: string, baseUrl: string): {
  companyName: string;
  description: string;
  logo: string | null;
  logos: string[];
  primaryColor: string;
  secondaryColor: string;
  allColors: string[];
  toneOfVoice: string;
} {
  const $ = cheerio.load(html);

  const companyName =
    $('meta[property="og:site_name"]').attr('content')?.trim() ||
    $('meta[property="og:title"]').attr('content')?.trim() ||
    $('title').text().trim() ||
    '';

  const description =
    $('meta[name="description"]').attr('content')?.trim() ||
    $('meta[property="og:description"]').attr('content')?.trim() ||
    '';

  // Logos
  const logos: string[] = [];
  const ogImage = $('meta[property="og:image"]').attr('content');
  if (ogImage) logos.push(resolveUrl(ogImage, baseUrl));

  $('link[rel="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"]').each((_, el) => {
    const href = $(el).attr('href');
    if (href) logos.push(resolveUrl(href, baseUrl));
  });

  $('img').each((_, el) => {
    const src = $(el).attr('src') ?? '';
    const alt = $(el).attr('alt') ?? '';
    const cls = $(el).attr('class') ?? '';
    if (/logo/i.test(src) || /logo/i.test(alt) || /logo/i.test(cls)) {
      logos.push(resolveUrl(src, baseUrl));
    }
  });

  const uniqueLogos = [...new Set(logos)].slice(0, 5);

  // Colors
  const colorRegex = /#(?:[0-9a-fA-F]{3,8})\b/g;
  const matches = html.match(colorRegex) ?? [];
  const allColors = [...new Set(matches)]
    .filter((c) => c.length >= 4)
    .filter((c) => !['#fff', '#FFF', '#ffffff', '#FFFFFF', '#000', '#000000'].includes(c))
    .slice(0, 20);

  const primaryColor = allColors[0] ?? '#0066FF';
  const secondaryColor = allColors[1] ?? '#1A1A2E';

  // Tone of voice
  const headings: string[] = [];
  $('h1, h2').each((_, el) => {
    const t = $(el).text().trim();
    if (t) headings.push(t);
  });
  const toneOfVoice = [description, ...headings.slice(0, 5)]
    .filter(Boolean)
    .join(' | ') || 'Unable to determine tone of voice from page content.';

  return {
    companyName,
    description,
    logo: uniqueLogos[0] ?? null,
    logos: uniqueLogos,
    primaryColor,
    secondaryColor,
    allColors,
    toneOfVoice,
  };
}

function resolveUrl(href: string, base: string): string {
  try {
    return new URL(href, base).toString();
  } catch {
    return href;
  }
}
