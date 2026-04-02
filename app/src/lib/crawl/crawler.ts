import type { CrawledPage, CrawlEvent, BrandingData } from './types';
import { parseRobotsTxt, isDisallowed, type RobotsRules } from './robots-parser';
import { parseSitemap } from './sitemap-parser';
import { categorisePage } from './categorizer';
import { extractContent, extractInternalLinks, extractBranding } from './content-extractor';

const PAGE_TIMEOUT = 15_000; // 15s per page
const CONCURRENCY = 3;
const MAX_CRAWL_TIME = 15 * 60 * 1000; // 15 minutes

type SendFn = (event: CrawlEvent) => void;

/**
 * Run the full deep crawl pipeline using Playwright (real browser).
 * Falls back to fetch() if Playwright is not available.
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

  // Launch Playwright browser
  let browser;
  let context;
  try {
    const { chromium } = await import('playwright');
    browser = await chromium.launch({ headless: true });
    context = await browser.newContext({
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      viewport: { width: 1280, height: 720 },
    });
    send({ type: 'phase', phase: 'discovery', progress: 10 });
  } catch (err) {
    console.error('[crawler] Playwright launch failed, falling back to fetch:', err);
    // Fallback to fetch-based crawling
    return runCrawlFetch(targetUrl, baseOrigin, baseDomain, send, startTime);
  }

  const visited = new Set<string>();
  const queue: string[] = [];
  let robotsRules: RobotsRules = { disallowed: [] };

  /* ---- Phase 1: Discovery ---- */

  // 1a. Fetch robots.txt (lightweight, no browser needed)
  try {
    const res = await fetch(`${baseOrigin}/robots.txt`, { signal: AbortSignal.timeout(5000) });
    if (res.ok) robotsRules = parseRobotsTxt(await res.text());
  } catch {
    // No robots.txt
  }
  send({ type: 'phase', phase: 'discovery', progress: 25 });

  // 1b. Fetch sitemap.xml
  let sitemapUrls: string[] = [];
  try {
    const res = await fetch(`${baseOrigin}/sitemap.xml`, { signal: AbortSignal.timeout(5000) });
    if (res.ok) sitemapUrls = parseSitemap(await res.text(), baseDomain);
  } catch {
    // No sitemap
  }
  send({ type: 'phase', phase: 'discovery', progress: 50 });

  // 1c. Load homepage with Playwright (renders JavaScript!)
  let homepageHtml = '';
  try {
    const page = await context.newPage();
    await page.goto(targetUrl, { waitUntil: 'networkidle', timeout: PAGE_TIMEOUT });
    homepageHtml = await page.content();
    await page.close();

    const homepageLinks = extractInternalLinks(homepageHtml, targetUrl);
    const allDiscovered = new Set([targetUrl, ...sitemapUrls, ...homepageLinks]);

    for (const url of allDiscovered) {
      try {
        const u = new URL(url);
        if (u.hostname === baseDomain && !isDisallowed(u.pathname, robotsRules)) {
          queue.push(url);
        }
      } catch {
        // Skip invalid
      }
    }
  } catch (err) {
    console.error('[crawler] Homepage load failed:', err);
    queue.push(...sitemapUrls);
    if (queue.length === 0) queue.push(targetUrl);
  }

  send({ type: 'phase', phase: 'discovery', progress: 100, totalUrls: queue.length });

  /* ---- Phase 2: Scraping (with Playwright) ---- */

  const rawPages: Array<{ url: string; html: string; title: string; description: string }> = [];

  // Add homepage if we already have it
  if (homepageHtml) {
    const { title, description } = extractContent(homepageHtml, targetUrl);
    rawPages.push({ url: targetUrl, html: homepageHtml, title, description });
    visited.add(normaliseUrl(targetUrl));
  }

  const remaining = queue.filter((url) => !visited.has(normaliseUrl(url)));
  let index = rawPages.length;
  // scraped count tracked via index

  const processUrl = async (url: string): Promise<void> => {
    const normUrl = normaliseUrl(url);
    if (visited.has(normUrl)) return;
    visited.add(normUrl);

    if (Date.now() - startTime > MAX_CRAWL_TIME) return;

    const currentIndex = ++index;
    const total = Math.max(queue.length, remaining.length + rawPages.length);
    send({ type: 'page-start', url: shortenUrl(url, baseOrigin), index: currentIndex, total });

    try {
      const page = await context!.newPage();
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: PAGE_TIMEOUT });
      // Wait a bit for JS rendering
      await page.waitForTimeout(1000);
      const html = await page.content();
      await page.close();

      const { title, description } = extractContent(html, url);
      rawPages.push({ url, html, title, description });

      // Discover new links
      const newLinks = extractInternalLinks(html, url);
      for (const link of newLinks) {
        const normLink = normaliseUrl(link);
        if (!visited.has(normLink)) {
          try {
            const u = new URL(link);
            if (u.hostname === baseDomain && !isDisallowed(u.pathname, robotsRules)) {
              remaining.push(link);
            }
          } catch { /* skip */ }
        }
      }

      // scraped++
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

  // Close browser
  await browser.close();

  /* ---- Phase 3: Analysis ---- */

  send({ type: 'phase', phase: 'analysis', progress: 0 });

  const branding: BrandingData = homepageHtml
    ? extractBranding(homepageHtml, targetUrl)
    : defaultBranding();

  send({ type: 'phase', phase: 'analysis', progress: 30, branding });

  const pages: CrawledPage[] = [];
  for (let i = 0; i < rawPages.length; i++) {
    const raw = rawPages[i];
    const { markdown } = extractContent(raw.html, raw.url);
    const category = categorisePage(raw.url, raw.title);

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

    const progress = Math.round(30 + ((i + 1) / rawPages.length) * 70);
    send({ type: 'phase', phase: 'analysis', progress });
  }

  /* ---- Phase 4: Structuring ---- */

  send({ type: 'phase', phase: 'structuring', progress: 50 });

  const seen = new Set<string>();
  const uniquePages = pages.filter((p) => {
    const key = normaliseUrl(p.url);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  send({ type: 'phase', phase: 'structuring', progress: 100 });
  send({ type: 'complete', pages: uniquePages, branding });
}

/**
 * Fallback: fetch-based crawling without Playwright.
 */
async function runCrawlFetch(
  targetUrl: string,
  baseOrigin: string,
  baseDomain: string,
  send: SendFn,
  startTime: number
): Promise<void> {
  const visited = new Set<string>();
  const queue: string[] = [targetUrl];
  let robotsRules: RobotsRules = { disallowed: [] };

  try {
    const res = await fetch(`${baseOrigin}/robots.txt`, { signal: AbortSignal.timeout(5000) });
    if (res.ok) robotsRules = parseRobotsTxt(await res.text());
  } catch { /* no robots */ }
  send({ type: 'phase', phase: 'discovery', progress: 30 });

  try {
    const res = await fetch(`${baseOrigin}/sitemap.xml`, { signal: AbortSignal.timeout(5000) });
    if (res.ok) {
      const urls = parseSitemap(await res.text(), baseDomain);
      queue.push(...urls);
    }
  } catch { /* no sitemap */ }
  send({ type: 'phase', phase: 'discovery', progress: 100, totalUrls: queue.length });

  const rawPages: Array<{ url: string; html: string; title: string; description: string }> = [];
  const remaining = [...queue];
  let index = 0;

  let cursor = 0;
  while (cursor < remaining.length) {
    if (Date.now() - startTime > MAX_CRAWL_TIME) break;
    const batch = remaining.slice(cursor, cursor + CONCURRENCY);
    cursor += batch.length;

    await Promise.allSettled(batch.map(async (url) => {
      const normUrl = normaliseUrl(url);
      if (visited.has(normUrl)) return;
      visited.add(normUrl);

      const currentIndex = ++index;
      send({ type: 'page-start', url: shortenUrl(url, baseOrigin), index: currentIndex, total: remaining.length });

      try {
        const res = await fetch(url, {
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SOLARIFBot/1.0)' },
          signal: AbortSignal.timeout(10000),
          redirect: 'follow',
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const html = await res.text();
        const { title, description } = extractContent(html, url);
        rawPages.push({ url, html, title, description });

        const newLinks = extractInternalLinks(html, url);
        for (const link of newLinks) {
          if (!visited.has(normaliseUrl(link))) {
            try {
              const u = new URL(link);
              if (u.hostname === baseDomain && !isDisallowed(u.pathname, robotsRules)) {
                remaining.push(link);
              }
            } catch { /* skip */ }
          }
        }

        send({
          type: 'page-done',
          url: shortenUrl(url, baseOrigin),
          title: title.slice(0, 100),
          category: categorisePage(url, title),
          index: currentIndex,
          total: remaining.length,
        });
      } catch (err) {
        send({
          type: 'page-error',
          url: shortenUrl(url, baseOrigin),
          error: err instanceof Error ? err.message : 'Unknown error',
          index: currentIndex,
          total: remaining.length,
        });
      }
    }));
  }

  send({ type: 'phase', phase: 'analysis', progress: 0 });
  const branding = rawPages.length > 0 ? extractBranding(rawPages[0].html, targetUrl) : defaultBranding();
  send({ type: 'phase', phase: 'analysis', progress: 30, branding });

  const pages: CrawledPage[] = [];
  for (let i = 0; i < rawPages.length; i++) {
    const raw = rawPages[i];
    const { markdown } = extractContent(raw.html, raw.url);
    if (!markdown || markdown.length < 50) continue;
    pages.push({
      id: generateId(),
      url: raw.url,
      title: raw.title || shortenUrl(raw.url, baseOrigin),
      description: raw.description,
      category: categorisePage(raw.url, raw.title),
      content: markdown,
      status: 'done',
      selected: true,
    });
    send({ type: 'phase', phase: 'analysis', progress: Math.round(30 + ((i + 1) / rawPages.length) * 70) });
  }

  send({ type: 'phase', phase: 'structuring', progress: 100 });
  send({ type: 'complete', pages, branding });
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function normaliseUrl(url: string): string {
  try {
    const u = new URL(url);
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
