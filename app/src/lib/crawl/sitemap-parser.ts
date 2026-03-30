import * as cheerio from 'cheerio';

/**
 * Parse a sitemap.xml body and return all <loc> URLs.
 * Handles both regular sitemaps and sitemap index files.
 */
export function parseSitemap(xml: string, baseDomain: string): string[] {
  const $ = cheerio.load(xml, { xmlMode: true });
  const urls: string[] = [];

  $('loc').each((_, el) => {
    const loc = $(el).text().trim();
    if (loc) {
      try {
        const u = new URL(loc);
        // Only same-domain URLs
        if (u.hostname === baseDomain || u.hostname === `www.${baseDomain}` || baseDomain === `www.${u.hostname}`) {
          urls.push(u.toString());
        }
      } catch {
        // Skip invalid URLs
      }
    }
  });

  return [...new Set(urls)];
}
