import { NextRequest, NextResponse } from 'next/server';
import * as cheerio from 'cheerio';

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

/** Resolve a potentially relative URL against the base. */
function resolveUrl(href: string, base: string): string {
  try {
    return new URL(href, base).toString();
  } catch {
    return href;
  }
}

/** Extract hex colour values from inline styles and style tags. */
function extractColors(html: string): string[] {
  const colorRegex = /#(?:[0-9a-fA-F]{3,8})\b/g;
  const matches = html.match(colorRegex) ?? [];
  // Deduplicate, ignore very short or white/black defaults
  const unique = [...new Set(matches)]
    .filter((c) => c.length >= 4)
    .filter((c) => !['#fff', '#FFF', '#ffffff', '#FFFFFF', '#000', '#000000'].includes(c));
  return unique.slice(0, 20);
}

/** Heuristic: pick primary and secondary colours from extracted list. */
function pickBrandColors(colors: string[]): { primary: string; secondary: string } {
  const primary = colors[0] ?? '#0066FF';
  const secondary = colors[1] ?? '#1A1A2E';
  return { primary, secondary };
}

/** Check whether a URL looks like a blog or article page. */
function isBlogLink(href: string, text: string): boolean {
  const lower = (href + ' ' + text).toLowerCase();
  return (
    lower.includes('blog') ||
    lower.includes('article') ||
    lower.includes('news') ||
    lower.includes('post') ||
    lower.includes('insights')
  );
}

/** Check whether a URL or text looks like a services page. */
function isServiceLink(href: string, text: string): boolean {
  const lower = (href + ' ' + text).toLowerCase();
  return (
    lower.includes('service') ||
    lower.includes('solution') ||
    lower.includes('product') ||
    lower.includes('offering') ||
    lower.includes('capability')
  );
}

/* ------------------------------------------------------------------ */
/*  POST handler                                                       */
/* ------------------------------------------------------------------ */

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { url } = body as { url?: string };

    if (!url || typeof url !== 'string') {
      return NextResponse.json(
        { error: 'Missing or invalid `url` field.' },
        { status: 400 }
      );
    }

    // Normalise URL
    const targetUrl = url.startsWith('http') ? url : `https://${url}`;

    // Fetch the page
    const response = await fetch(targetUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; COCREATORSBot/1.0; +https://cocreators.io)',
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: AbortSignal.timeout(15_000),
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: `Failed to fetch URL: ${response.status} ${response.statusText}` },
        { status: 502 }
      );
    }

    const html = await response.text();
    const $ = cheerio.load(html);

    // ---- Title / Company Name ----
    const title =
      $('meta[property="og:site_name"]').attr('content')?.trim() ||
      $('meta[property="og:title"]').attr('content')?.trim() ||
      $('title').text().trim() ||
      '';

    // ---- Description ----
    const description =
      $('meta[name="description"]').attr('content')?.trim() ||
      $('meta[property="og:description"]').attr('content')?.trim() ||
      '';

    // ---- Logos ----
    const logos: string[] = [];

    // Open Graph image
    const ogImage = $('meta[property="og:image"]').attr('content');
    if (ogImage) logos.push(resolveUrl(ogImage, targetUrl));

    // Favicon / apple-touch-icon
    $('link[rel="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"]').each(
      (_, el) => {
        const href = $(el).attr('href');
        if (href) logos.push(resolveUrl(href, targetUrl));
      }
    );

    // Images with "logo" in src, alt, or class
    $('img').each((_, el) => {
      const src = $(el).attr('src') ?? '';
      const alt = $(el).attr('alt') ?? '';
      const cls = $(el).attr('class') ?? '';
      if (
        /logo/i.test(src) ||
        /logo/i.test(alt) ||
        /logo/i.test(cls)
      ) {
        logos.push(resolveUrl(src, targetUrl));
      }
    });

    // SVGs with "logo" in class or parent
    $('svg').each((_, el) => {
      const cls = $(el).attr('class') ?? '';
      const parentCls = $(el).parent().attr('class') ?? '';
      if (/logo/i.test(cls) || /logo/i.test(parentCls)) {
        // Can't easily extract SVG as a URL, skip
      }
    });

    const uniqueLogos = [...new Set(logos)].slice(0, 5);

    // ---- Colors ----
    const allColors = extractColors(html);
    const brandColors = pickBrandColors(allColors);

    // ---- Links: blog articles ----
    const articles: { title: string; url: string }[] = [];
    $('a').each((_, el) => {
      const href = $(el).attr('href') ?? '';
      const text = $(el).text().trim();
      if (href && text && isBlogLink(href, text)) {
        articles.push({
          title: text.slice(0, 200),
          url: resolveUrl(href, targetUrl),
        });
      }
    });
    // Deduplicate by URL
    const uniqueArticles = articles
      .filter(
        (a, i, arr) => arr.findIndex((b) => b.url === a.url) === i
      )
      .slice(0, 20);

    // ---- Services ----
    const services: string[] = [];

    // Try to find a services section by heading
    $('h2, h3, h4').each((_, el) => {
      const heading = $(el).text().trim().toLowerCase();
      if (
        heading.includes('service') ||
        heading.includes('solution') ||
        heading.includes('what we do') ||
        heading.includes('offering')
      ) {
        // Grab sibling list items or next element's list items
        $(el)
          .nextAll('ul, ol')
          .first()
          .find('li')
          .each((__, li) => {
            const t = $(li).text().trim();
            if (t && t.length < 200) services.push(t);
          });
      }
    });

    // Also gather service-like links from nav
    $('a').each((_, el) => {
      const href = $(el).attr('href') ?? '';
      const text = $(el).text().trim();
      if (href && text && isServiceLink(href, text) && text.length < 100) {
        services.push(text);
      }
    });

    const uniqueServices = [...new Set(services)].slice(0, 15);

    // ---- Tone of voice (heuristic from description + headings) ----
    const headings: string[] = [];
    $('h1, h2').each((_, el) => {
      const t = $(el).text().trim();
      if (t) headings.push(t);
    });
    const toneSnippet = [description, ...headings.slice(0, 5)]
      .filter(Boolean)
      .join(' | ');

    // ---- Build response ----
    return NextResponse.json({
      companyName: title,
      description,
      logo: uniqueLogos[0] ?? null,
      logos: uniqueLogos,
      primaryColor: brandColors.primary,
      secondaryColor: brandColors.secondary,
      allColors,
      articles: uniqueArticles,
      services: uniqueServices,
      toneOfVoice: toneSnippet || 'Unable to determine tone of voice from page content.',
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unknown error occurred';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
