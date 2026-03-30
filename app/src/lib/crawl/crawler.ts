import type { CrawledPage, CrawlEvent, BrandingData } from './types';
import { parseRobotsTxt, isDisallowed, type RobotsRules } from './robots-parser';
import { parseSitemap } from './sitemap-parser';
import { categorisePage } from './categorizer';
import { extractContent, extractInternalLinks, extractBranding } from './content-extractor';

const FETCH_TIMEOUT = 10_000; // 10s per page
const CONCURRENCY = 3;
const MAX_CRAWL_TIME = 5 * 60 * 1000; // 5 minutes
const USER_AGENT = 'Mozilla/5.0 (compatible; SOLARIFBot/1.0; +https://solarif.io)';

type SendFn = (event: CrawlEvent) => void;

/**
 * Fetch a URL with timeout and our user agent.
 */
async function fetchPage(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    },
    signal: AbortSignal.timeout(FETCH_TIMEOUT),
    redirect: 'follow',
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

/**
 * Run the full deep crawl pipeline.
 * Streams CrawlEvents via the send callback.
 */
export async function runCrawl(inputUrl: string, send: SendFn): Promise<void> {
  const startTime = Date.now();
  const targetUrl = inputUrl.startsWith('http') ? inputUrl : `https://${inputUrl}`;

  let baseOrigin: string;
  let baseDomain: string;
  try {
    const u = new URL(targetUrl);
    baseOrigin = u.origin;
    baseDomain = u.hostname;
  } catch {
    send({ type: 'phase', phase: 'discovery', progress: 100, totalUrls: 0 });
    send({ type: 'complete', pages: [], branding: defaultBranding() });
    return;
  }

  const visited = new Set<string>();
  const queue: string[] = [];
  let robotsRules: RobotsRules = { disallowed: [] };

  /* ---- Phase 1: Discovery ---- */

  // 1a. Fetch robots.txt
  try {
    const robotsTxt = await fetchPage(`${baseOrigin}/robots.txt`);
    robotsRules = parseRobotsTxt(robotsTxt);
  } catch {
    // No robots.txt — allow everything
  }
  send({ type: 'phase', phase: 'discovery', progress: 25 });

  // 1b. Fetch sitemap.xml
  let sitemapUrls: string[] = [];
  try {
    const sitemapXml = await fetchPage(`${baseOrigin}/sitemap.xml`);
    sitemapUrls = parseSitemap(sitemapXml, baseDomain);
  } catch {
    // No sitemap — rely on link discovery
  }
  send({ type: 'phase', phase: 'discovery', progress: 50 });

  // 1c. Fetch homepage and extract links
  let homepageHtml = '';
  try {
    homepageHtml = await fetchPage(targetUrl);
    const homepageLinks = extractInternalLinks(homepageHtml, targetUrl);

    // Combine sitemap + homepage links
    const allDiscovered = new Set([targetUrl, ...sitemapUrls, ...homepageLinks]);

    // Filter out disallowed URLs
    for (const url of allDiscovered) {
      try {
        const u = new URL(url);
        if (!isDisallowed(u.pathname, robotsRules)) {
          queue.push(url);
        }
      } catch {
        // Skip invalid
      }
    }
  } catch {
    // If homepage fails, try with sitemap URLs only
    queue.push(...sitemapUrls.filter((url) => {
      try {
        return !isDisallowed(new URL(url).pathname, robotsRules);
      } catch {
        return false;
      }
    }));
    if (queue.length === 0) queue.push(targetUrl);
  }

  send({ type: 'phase', phase: 'discovery', progress: 100, totalUrls: queue.length });

  /* ---- Phase 2: Scraping ---- */

  const rawPages: Array<{
    url: string;
    html: string;
    title: string;
    description: string;
  }> = [];

  // If we already fetched the homepage, add it
  if (homepageHtml) {
    const { title, description } = extractContent(homepageHtml, targetUrl);
    rawPages.push({ url: targetUrl, html: homepageHtml, title, description });
    visited.add(normaliseUrl(targetUrl));
  }

  let scraped = rawPages.length;
  const total = queue.length;

  // Process remaining URLs with concurrency control
  const remaining = queue.filter((url) => !visited.has(normaliseUrl(url)));
  let index = scraped;

  const processUrl = async (url: string): Promise<void> => {
    const normUrl = normaliseUrl(url);
    if (visited.has(normUrl)) return;
    visited.add(normUrl);

    // Check time limit
    if (Date.now() - startTime > MAX_CRAWL_TIME) return;

    const currentIndex = ++index;
    send({ type: 'page-start', url: shortenUrl(url, baseOrigin), index: currentIndex, total });

    try {
      const html = await fetchPage(url);
      const { title, description } = extractContent(html, url);
      rawPages.push({ url, html, title, description });

      // Discover new links from this page
      const newLinks = extractInternalLinks(html, url);
      for (const link of newLinks) {
        const normLink = normaliseUrl(link);
        if (!visited.has(normLink) && !remaining.includes(link)) {
          try {
            if (!isDisallowed(new URL(link).pathname, robotsRules)) {
              remaining.push(link);
            }
          } catch {
            // Skip
          }
        }
      }

      scraped++;
      send({
        type: 'page-done',
        url: shortenUrl(url, baseOrigin),
        title: title.slice(0, 100),
        category: categorisePage(url, title),
        index: currentIndex,
        total: Math.max(total, remaining.length + rawPages.length),
      });
    } catch (err) {
      send({
        type: 'page-error',
        url: shortenUrl(url, baseOrigin),
        error: err instanceof Error ? err.message : 'Unknown error',
        index: currentIndex,
        total,
      });
    }
  };

  // BFS with concurrency
  let cursor = 0;
  while (cursor < remaining.length) {
    if (Date.now() - startTime > MAX_CRAWL_TIME) break;

    const batch = remaining.slice(cursor, cursor + CONCURRENCY);
    cursor += batch.length;
    await Promise.allSettled(batch.map(processUrl));
  }

  /* ---- Phase 3: Analysis ---- */

  send({ type: 'phase', phase: 'analysis', progress: 0 });

  // Extract branding from homepage
  const branding: BrandingData = homepageHtml
    ? extractBranding(homepageHtml, targetUrl)
    : defaultBranding();

  send({ type: 'phase', phase: 'analysis', progress: 30, branding });

  // Convert all pages to CrawledPage with Markdown content and categories
  const pages: CrawledPage[] = [];
  for (let i = 0; i < rawPages.length; i++) {
    const raw = rawPages[i];
    const { markdown } = extractContent(raw.html, raw.url);
    const category = categorisePage(raw.url, raw.title);

    // Skip pages with no meaningful content
    if (!markdown || markdown.length < 50) continue;

    pages.push({
      id: generateId(),
      url: raw.url,
      title: raw.title || shortenUrl(raw.url, baseOrigin),
      description: raw.description,
      category,
      content: markdown,
      status: 'done',
      selected: true,
    });

    // Progress updates
    const progress = Math.round(30 + ((i + 1) / rawPages.length) * 70);
    send({ type: 'phase', phase: 'analysis', progress });
  }

  /* ---- Phase 4: Structuring ---- */

  send({ type: 'phase', phase: 'structuring', progress: 50 });

  // Deduplicate pages by URL
  const seen = new Set<string>();
  const uniquePages = pages.filter((p) => {
    const key = normaliseUrl(p.url);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  send({ type: 'phase', phase: 'structuring', progress: 100 });

  /* ---- Complete ---- */

  send({ type: 'complete', pages: uniquePages, branding });
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function normaliseUrl(url: string): string {
  try {
    const u = new URL(url);
    // Remove trailing slash, hash, and common tracking params
    u.hash = '';
    u.searchParams.delete('utm_source');
    u.searchParams.delete('utm_medium');
    u.searchParams.delete('utm_campaign');
    const path = u.pathname.replace(/\/+$/, '') || '/';
    return `${u.origin}${path}${u.search}`;
  } catch {
    return url;
  }
}

function shortenUrl(url: string, origin: string): string {
  try {
    const u = new URL(url);
    return u.pathname + u.search;
  } catch {
    return url.replace(origin, '');
  }
}

function defaultBranding(): BrandingData {
  return {
    companyName: '',
    description: '',
    logo: null,
    logos: [],
    primaryColor: '#0066FF',
    secondaryColor: '#1A1A2E',
    allColors: [],
    toneOfVoice: '',
  };
}

let _idCounter = 0;
function generateId(): string {
  return `crawl_${Date.now()}_${++_idCounter}`;
}
