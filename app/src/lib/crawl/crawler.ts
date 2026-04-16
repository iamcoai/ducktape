import type { CrawledPage, CrawlEvent, BrandingData, PageCategory } from './types';
import { parseRobotsTxt, isDisallowed, type RobotsRules } from './robots-parser';
import { parseSitemap } from './sitemap-parser';
import { categorisePage } from './categorizer';
import { extractContent, extractInternalLinks, extractBranding } from './content-extractor';
import {
  ASSET_DISCOVERY_SCRIPT,
  CONTENT_BLOCKS_SCRIPT,
  parseAssetDiscoveryResult,
  parseContentBlocksResult,
  mergeSocialLinks,
  mergeContactInfo,
  mergeContentBlocks,
  type AssetDiscoveryResult,
  type SocialLinks,
  type ContactInfo,
  type ContentBlocks,
} from '@/lib/scrape/asset-discovery';
import { downloadDiscoveredAssets, type DownloadedAsset } from '@/lib/scrape/enhanced-scraper';

/* ================================================================
   HARDCODED CAPS — the crawler never exceeds these, regardless of
   website size. Prevents 1200-page websites from taking 3 hours
   or hitting rate limits.
   ================================================================ */

const PAGE_TIMEOUT = 15_000;        // 15s per page
const CONCURRENCY = 3;              // parallel pages per batch
const MAX_CRAWL_TIME = 3 * 60 * 1000; // 3 minutes HARD CAP
const MAX_TOTAL_PAGES = 60;         // hard cap regardless of discovered URLs
const MAX_CONSECUTIVE_FAILURES = 10; // circuit breaker
const MIN_PAGES_FOR_SUCCESS = 3;    // below this → thin-website fallback

const PER_CATEGORY_MAX: Record<PageCategory, number> = {
  Company:   1,   // homepage only
  About:     6,   // about, team, mission, vision, history, careers
  Services:  15,  // sample of offerings
  Pricing:   3,
  Blog:      10,  // only 10 most recent
  FAQ:       3,
  Portfolio: 10,  // sample
  Contact:   2,
  Legal:     3,
  Other:     7,
};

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
  let homepageSocialLinks: SocialLinks | undefined;
  let homepageContactInfo: ContactInfo | undefined;
  let homepageContentBlocks: ContentBlocks | undefined;
  let homepageAssets: AssetDiscoveryResult | undefined;
  let downloadedAssets: DownloadedAsset[] = [];
  try {
    const page = await context.newPage();
    await page.goto(targetUrl, { waitUntil: 'networkidle', timeout: PAGE_TIMEOUT });
    homepageHtml = await page.content();

    try {
      const rawAssets = (await page.evaluate(ASSET_DISCOVERY_SCRIPT)) as string;
      const assets = parseAssetDiscoveryResult(rawAssets);
      homepageAssets = assets;
      homepageSocialLinks = assets.socialLinks;
      homepageContactInfo = assets.contactInfo;
    } catch (e) {
      console.warn('[crawler] asset-discovery failed on homepage:', e instanceof Error ? e.message : e);
    }
    try {
      const rawBlocks = (await page.evaluate(CONTENT_BLOCKS_SCRIPT)) as string;
      homepageContentBlocks = parseContentBlocksResult(rawBlocks);
    } catch (e) {
      console.warn('[crawler] content-blocks failed on homepage:', e instanceof Error ? e.message : e);
    }

    await page.close();

    if (homepageAssets) {
      try {
        downloadedAssets = await downloadDiscoveredAssets(homepageAssets, targetUrl);
        console.log(`[crawler] downloaded ${downloadedAssets.length} homepage assets (logo/hero/og)`);
      } catch (e) {
        console.warn('[crawler] asset download failed:', e instanceof Error ? e.message : e);
      }
    }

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

  interface RawPage {
    url: string;
    html: string;
    title: string;
    description: string;
    socialLinks?: SocialLinks;
    contactInfo?: ContactInfo;
    contentBlocks?: ContentBlocks;
  }
  const rawPages: RawPage[] = [];

  // Add homepage if we already have it
  if (homepageHtml) {
    const { title, description } = extractContent(homepageHtml, targetUrl);
    rawPages.push({
      url: targetUrl,
      html: homepageHtml,
      title,
      description,
      socialLinks: homepageSocialLinks,
      contactInfo: homepageContactInfo,
      contentBlocks: homepageContentBlocks,
    });
    visited.add(normaliseUrl(targetUrl));
  }

  // Prioritize queue: homepage first, then about/services/pricing, then blog last
  let remaining = prioritizeQueue(
    queue.filter((url) => !visited.has(normaliseUrl(url))),
    baseOrigin,
  );
  let index = rawPages.length;

  // Track per-category counts + circuit breaker state
  const categoryCounts: Record<PageCategory, number> = {
    Company: 0, About: 0, Services: 0, Pricing: 0, Blog: 0,
    FAQ: 0, Portfolio: 0, Contact: 0, Legal: 0, Other: 0,
  };
  // Count homepage if scraped
  if (homepageHtml) {
    const homeCat = categorisePage(targetUrl, '');
    categoryCounts[homeCat]++;
  }

  let consecutiveFailures = 0;
  let aborted = false;

  const processUrl = async (url: string): Promise<void> => {
    if (aborted) return;
    const normUrl = normaliseUrl(url);
    if (visited.has(normUrl)) return;
    visited.add(normUrl);

    // ── HARD CAP CHECKS ──
    if (Date.now() - startTime > MAX_CRAWL_TIME) return;
    if (rawPages.length >= MAX_TOTAL_PAGES) return;

    // Pre-scrape category check (URL-based only, title unknown yet)
    const predictedCategory = categorisePage(url, '');
    if (categoryCounts[predictedCategory] >= PER_CATEGORY_MAX[predictedCategory]) {
      return; // skip: category cap hit
    }

    const currentIndex = ++index;
    const total = Math.max(queue.length, remaining.length + rawPages.length);
    send({ type: 'page-start', url: shortenUrl(url, baseOrigin), index: currentIndex, total });

    try {
      const page = await context!.newPage();
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: PAGE_TIMEOUT });
      await page.waitForTimeout(1000);
      const html = await page.content();

      // Run browser-injectable enrichment scripts BEFORE closing the page.
      // Each script is wrapped in try/catch — failure must NEVER break the crawl.
      let socialLinks: SocialLinks | undefined;
      let contactInfo: ContactInfo | undefined;
      let contentBlocks: ContentBlocks | undefined;
      try {
        const rawAssets = (await page.evaluate(ASSET_DISCOVERY_SCRIPT)) as string;
        const assets = parseAssetDiscoveryResult(rawAssets);
        socialLinks = assets.socialLinks;
        contactInfo = assets.contactInfo;
      } catch (scriptErr) {
        console.warn(`[crawler] asset-discovery failed on ${url}:`, scriptErr instanceof Error ? scriptErr.message : scriptErr);
      }
      try {
        const rawBlocks = (await page.evaluate(CONTENT_BLOCKS_SCRIPT)) as string;
        contentBlocks = parseContentBlocksResult(rawBlocks);
      } catch (scriptErr) {
        console.warn(`[crawler] content-blocks failed on ${url}:`, scriptErr instanceof Error ? scriptErr.message : scriptErr);
      }

      await page.close();

      const { title, description } = extractContent(html, url);
      const finalCategory = categorisePage(url, title);

      // Double-check category cap (may have changed based on title)
      if (categoryCounts[finalCategory] >= PER_CATEGORY_MAX[finalCategory]) {
        return; // skip: cap hit after title classification
      }

      rawPages.push({ url, html, title, description, socialLinks, contactInfo, contentBlocks });
      categoryCounts[finalCategory]++;
      consecutiveFailures = 0; // reset on success

      // Discover new links (but only add if we're not at total cap)
      if (rawPages.length < MAX_TOTAL_PAGES) {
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
      }

      send({
        type: 'page-done',
        url: shortenUrl(url, baseOrigin),
        title: title.slice(0, 100),
        category: finalCategory,
        index: currentIndex,
        total: Math.max(total, remaining.length + rawPages.length),
      });
    } catch (err) {
      consecutiveFailures++;
      send({
        type: 'page-error',
        url: shortenUrl(url, baseOrigin),
        error: err instanceof Error ? err.message : 'Unknown error',
        index: currentIndex,
        total,
      });
      // Circuit breaker: 10 failures in a row → abort
      if (consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
        console.warn(`[crawler] Circuit breaker triggered: ${MAX_CONSECUTIVE_FAILURES} consecutive failures — aborting crawl`);
        aborted = true;
      }
    }
  };

  // BFS with concurrency + all hard caps
  let cursor = 0;
  while (cursor < remaining.length) {
    if (aborted) break;
    if (Date.now() - startTime > MAX_CRAWL_TIME) break;
    if (rawPages.length >= MAX_TOTAL_PAGES) break;

    const batch = remaining.slice(cursor, cursor + CONCURRENCY);
    cursor += batch.length;
    await Promise.allSettled(batch.map(processUrl));

    // Re-sort blog URLs by descending (most recent URL pattern last)
    // This keeps the prioritization stable as new links are discovered
    if (remaining.length > 40) {
      remaining = prioritizeQueue(remaining.slice(cursor), baseOrigin);
      cursor = 0;
    }
  }

  // Close browser
  await browser.close();

  /* ---- Phase 3: Analysis ---- */

  send({ type: 'phase', phase: 'analysis', progress: 0 });

  const baseBranding: BrandingData = homepageHtml
    ? extractBranding(homepageHtml, targetUrl)
    : defaultBranding();

  // Aggregate per-page enrichment across the whole crawl
  const aggregatedSocial = mergeSocialLinks(rawPages);
  const aggregatedContact = mergeContactInfo(rawPages);
  const aggregatedBlocks = mergeContentBlocks(rawPages);

  // Promote a downloaded logo to the BrandingData if the homepage logo URL
  // was relative or the download succeeded — this gives the UI a stable
  // internal path instead of an external URL that may disappear.
  const downloadedLogo = downloadedAssets.find((a) => a.kind === 'logo');
  const brandingLogo = downloadedLogo?.path ?? baseBranding.logo;

  const branding: BrandingData = {
    ...baseBranding,
    logo: brandingLogo,
    socialLinks: aggregatedSocial,
    contactInfo: aggregatedContact,
  };

  console.log(
    `[crawler] enrichment aggregated: ` +
      `social=${Object.keys(aggregatedSocial).length}, ` +
      `emails=${aggregatedContact.emails.length}, ` +
      `phones=${aggregatedContact.phones.length}, ` +
      `addresses=${aggregatedContact.addresses.length}, ` +
      `kvk=${aggregatedContact.kvk ? '1' : '0'}, ` +
      `btw=${aggregatedContact.btw ? '1' : '0'}, ` +
      `faq=${aggregatedBlocks.faq.length}, ` +
      `pricing=${aggregatedBlocks.pricing.length}, ` +
      `testimonials=${aggregatedBlocks.testimonials.length}, ` +
      `assetsDownloaded=${downloadedAssets.length}`,
  );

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
      socialLinks: raw.socialLinks,
      contactInfo: raw.contactInfo,
      contentBlocks: raw.contentBlocks,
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
  send({
    type: 'complete',
    pages: uniquePages,
    branding,
    contentBlocks: aggregatedBlocks,
    downloadedAssets,
  });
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
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; COCREATORSBot/1.0)' },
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

/**
 * Prioritize URLs for crawling: high-value pages first, blog last.
 * This ensures we hit the about/services/pricing pages before consuming
 * the crawl budget on 700 blog posts. Blog URLs are sorted descending
 * (most recent URL pattern first) so newer content wins the 10-slot cap.
 */
function prioritizeQueue(urls: string[], baseOrigin: string): string[] {
  const priority = (url: string): number => {
    try {
      const path = new URL(url).pathname.toLowerCase();
      if (path === '/' || path === '') return 0;                          // homepage first
      if (/\/(about|over-ons|mission|missie)/.test(path)) return 1;
      if (/\/(service|dienst|product|aanbod)/.test(path)) return 2;
      if (/\/(pricing|prijzen|tarieven)/.test(path)) return 3;
      if (/\/(contact|faq|help)/.test(path)) return 4;
      if (/\/(team|people|medewerkers)/.test(path)) return 5;
      if (/\/(portfolio|cases|referenties)/.test(path)) return 6;
      if (/\/(testimonial|review)/.test(path)) return 7;
      if (/\/(legal|terms|privacy|voorwaarden)/.test(path)) return 8;
      if (/\/(blog|news|nieuws|article)/.test(path)) return 100; // last
      return 50;                                                            // middle
    } catch {
      return 99;
    }
  };

  return urls.slice().sort((a, b) => {
    const pa = priority(a);
    const pb = priority(b);
    if (pa !== pb) return pa - pb;
    // Blog URLs: sort descending (newer URLs win)
    if (pa === 100) return b.localeCompare(a);
    return a.localeCompare(b);
  });
}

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
    socialLinks: {},
    contactInfo: { emails: [], phones: [], addresses: [], kvk: '', btw: '' },
  };
}

let _idCounter = 0;
function generateId(): string {
  return `crawl_${Date.now()}_${++_idCounter}`;
}
