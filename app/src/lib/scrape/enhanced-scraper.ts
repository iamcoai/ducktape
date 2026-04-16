/**
 * Enhanced page scraper that extracts assets, multi-state content, and brand signals.
 * Runs AFTER the basic page content has been scraped during onboarding.
 *
 * Integrates patterns from ai-website-cloner-reference:
 * - Asset discovery (logo, hero, OG images with metadata)
 * - Multi-state extraction (tabs, accordions — click each, capture content)
 * - Brand color/font extraction via getComputedStyle
 *
 * Downloads key assets (logo, hero, OG image) to Knowledge storage
 * and creates KnowledgeFile entries so they're visible in the Drive UI.
 */

import type { Page } from 'playwright';
import {
  ASSET_DISCOVERY_SCRIPT,
  MULTI_STATE_SCRIPT,
  parseAssetDiscoveryResult,
  parseMultiStateResult,
  type AssetDiscoveryResult,
} from './asset-discovery';
import { getStorageBackend } from '@/lib/storage';
import { prisma } from '@/lib/prisma';

export interface DownloadedAsset {
  name: string;
  path: string;
  src: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  kind: 'logo' | 'hero' | 'og';
}

/**
 * Lean asset download. Given an AssetDiscoveryResult + source URL, downloads
 * the top logo, up to 2 hero images, and the OG image to storage. Does NOT
 * create KnowledgeFile rows — that's a separate step so the caller decides
 * which folder structure to use.
 */
export async function downloadDiscoveredAssets(
  assets: AssetDiscoveryResult,
  sourceUrl: string,
  options: { maxAssets?: number; fetchTimeoutMs?: number } = {},
): Promise<DownloadedAsset[]> {
  const maxAssets = options.maxAssets ?? 5;
  const fetchTimeoutMs = options.fetchTimeoutMs ?? 10_000;
  const storage = getStorageBackend();

  type Candidate = { src: string; kind: DownloadedAsset['kind'] };
  const candidates: Candidate[] = [
    ...assets.images.filter((i) => i.isLogo).slice(0, 1).map((i) => ({ src: i.src, kind: 'logo' as const })),
    ...assets.images.filter((i) => i.isHero && !i.isLogo).slice(0, 2).map((i) => ({ src: i.src, kind: 'hero' as const })),
    ...assets.ogImages.slice(0, 1).map((og) => ({ src: og.content, kind: 'og' as const })),
  ].slice(0, maxAssets);

  const seen = new Set<string>();
  const out: DownloadedAsset[] = [];
  let heroIndex = 0;

  for (const c of candidates) {
    if (!c.src || c.src.startsWith('data:')) continue;
    let absoluteUrl: string;
    try {
      absoluteUrl = new URL(c.src, sourceUrl).href;
    } catch {
      continue;
    }
    if (seen.has(absoluteUrl)) continue;
    seen.add(absoluteUrl);

    try {
      const response = await fetch(absoluteUrl, { signal: AbortSignal.timeout(fetchTimeoutMs) });
      if (!response.ok) continue;
      const contentType = response.headers.get('content-type') || 'application/octet-stream';
      const arrayBuf = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuf) as Buffer;
      if (buffer.byteLength === 0 || buffer.byteLength > 20 * 1024 * 1024) continue;

      const urlPath = absoluteUrl.split('?')[0];
      const rawExt = urlPath.split('.').pop()?.toLowerCase() || '';
      const ext = /^(png|jpg|jpeg|webp|svg|gif|ico)$/.test(rawExt) ? rawExt : 'png';
      const filename =
        c.kind === 'logo' ? `logo.${ext}` :
        c.kind === 'hero' ? `hero-${++heroIndex}.${ext}` :
        `og-image.${ext}`;
      const storageKey = `onboarding/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${filename}`;
      await storage.putBuffer(buffer, storageKey);

      out.push({
        name: filename,
        path: `/Onboarding/Website Assets/${filename}`,
        src: absoluteUrl,
        storageKey,
        mimeType: contentType.split(';')[0].trim() || `image/${ext === 'jpg' ? 'jpeg' : ext}`,
        sizeBytes: buffer.byteLength,
        kind: c.kind,
      });
    } catch {
      /* skip failed download — never break the crawl */
    }
  }

  return out;
}

/**
 * Create KnowledgeFile rows for downloaded assets under `/Onboarding/Website Assets/`.
 * Idempotent: existing rows with the same path are upserted with the new storageKey.
 */
export async function persistDownloadedAssets(assets: DownloadedAsset[]): Promise<number> {
  if (assets.length === 0) return 0;

  let parentFolder = await prisma.knowledgeFile.findFirst({
    where: { path: '/Onboarding', type: 'FOLDER' },
  });
  if (!parentFolder) {
    parentFolder = await prisma.knowledgeFile.create({
      data: {
        name: 'Onboarding',
        path: '/Onboarding',
        type: 'FOLDER',
        language: 'nl',
        keywords: 'onboarding',
        tags: 'onboarding',
      },
    });
  }

  let folder = await prisma.knowledgeFile.findFirst({
    where: { path: '/Onboarding/Website Assets', type: 'FOLDER' },
  });
  if (!folder) {
    folder = await prisma.knowledgeFile.create({
      data: {
        name: 'Website Assets',
        path: '/Onboarding/Website Assets',
        type: 'FOLDER',
        parentId: parentFolder.id,
        language: 'nl',
        keywords: 'onboarding,website,assets',
        tags: 'onboarding',
      },
    });
  }

  let created = 0;
  for (const asset of assets) {
    const existing = await prisma.knowledgeFile.findFirst({ where: { path: asset.path, type: 'FILE' } });
    if (existing) {
      await prisma.knowledgeFile.update({
        where: { id: existing.id },
        data: {
          storageBackend: 'local',
          storageKey: asset.storageKey,
          mimeType: asset.mimeType,
          sizeBytes: BigInt(asset.sizeBytes),
          uploadStatus: 'complete',
          deletedAt: null,
        },
      });
    } else {
      await prisma.knowledgeFile.create({
        data: {
          name: asset.name,
          path: asset.path,
          type: 'FILE',
          parentId: folder.id,
          mimeType: asset.mimeType,
          sizeBytes: BigInt(asset.sizeBytes),
          storageBackend: 'local',
          storageKey: asset.storageKey,
          uploadStatus: 'complete',
          language: 'nl',
          keywords: `onboarding,website,${asset.kind === 'logo' ? 'logo,branding' : asset.kind}`,
          tags: `onboarding,website-asset,${asset.kind}`,
        },
      });
      created++;
    }
  }
  return created;
}

export interface EnhancedScrapeResult {
  assets: AssetDiscoveryResult;
  multiStateContent: Record<string, string[]>;
  downloadedAssets: { name: string; path: string; src: string; storageKey: string }[];
}

export async function enhancedPageExtraction(
  page: Page,
  url: string,
  _userId: string,
): Promise<EnhancedScrapeResult> {
  // 1. Asset Discovery — find all visual assets with metadata
  const rawAssets = await page.evaluate(ASSET_DISCOVERY_SCRIPT) as string;
  const assets = parseAssetDiscoveryResult(rawAssets);

  // 2. Multi-State Discovery — find tabs, accordions, carousels
  const rawStates = await page.evaluate(MULTI_STATE_SCRIPT) as string;
  const stateInfo = parseMultiStateResult(rawStates);

  // 3. Multi-State Extraction — click each interactive element, capture content
  const multiStateContent: Record<string, string[]> = {};
  if (stateInfo.count > 0) {
    for (const el of stateInfo.elements.slice(0, 10)) {
      try {
        // Build a selector for this element
        const escapedText = el.text.slice(0, 30).replace(/['"\\]/g, '');
        let selector: string;

        if (el.role === 'tab') {
          selector = `[role="tab"]:has-text("${escapedText}")`;
        } else if (el.tag === 'SUMMARY') {
          selector = `summary:has-text("${escapedText}")`;
        } else {
          selector = `${el.tag.toLowerCase()}:has-text("${escapedText}")`;
        }

        await page.click(selector, { timeout: 2000 }).catch(() => {});
        await page.waitForTimeout(500);

        const content = await page.evaluate(() => {
          const panel =
            document.querySelector('[role="tabpanel"][aria-hidden="false"]') ??
            document.querySelector('[role="tabpanel"]:not([hidden])') ??
            document.querySelector('details[open]') ??
            document.querySelector('[class*="active"][class*="panel"]');
          return panel?.textContent?.trim().slice(0, 2000) || '';
        });

        if (content) {
          const key = `${el.type}:${el.text.slice(0, 50)}`;
          if (!multiStateContent[key]) multiStateContent[key] = [];
          multiStateContent[key].push(content);
        }
      } catch {
        /* skip failed interactions */
      }
    }
  }

  // 4. Download key assets to Knowledge storage
  const storage = getStorageBackend();
  const downloadedAssets: EnhancedScrapeResult['downloadedAssets'] = [];

  const toDownload = [
    ...assets.images.filter((i) => i.isLogo).slice(0, 1),
    ...assets.images.filter((i) => i.isHero).slice(0, 2),
    ...assets.ogImages
      .slice(0, 1)
      .map((og) => ({
        src: og.content,
        alt: 'og-image',
        isLogo: false,
        isHero: false,
        width: 0,
        height: 0,
        parentClasses: '',
        parentTag: '',
        sectionContext: 'og',
      })),
  ].slice(0, 5);

  for (const asset of toDownload) {
    try {
      if (!asset.src || asset.src.startsWith('data:')) continue;
      const absoluteUrl = new URL(asset.src, url).href;
      const response = await fetch(absoluteUrl, {
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) continue;

      const arrayBuf = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuf) as Buffer;
      const ext = absoluteUrl.split('.').pop()?.split('?')[0]?.slice(0, 5) || 'png';
      const name = asset.isLogo
        ? `logo.${ext}`
        : asset.isHero
          ? `hero-${downloadedAssets.length}.${ext}`
          : `og-image.${ext}`;
      const key = `onboarding/${Date.now()}-${name}`;

      await storage.putBuffer(buffer, key);
      downloadedAssets.push({ name, path: `/Onboarding/Website Assets/${name}`, src: absoluteUrl, storageKey: key });
    } catch {
      /* skip failed downloads */
    }
  }

  // 5. Create KnowledgeFile entries for downloaded assets
  if (downloadedAssets.length > 0) {
    let parentFolder = await prisma.knowledgeFile.findFirst({
      where: { path: '/Onboarding', type: 'FOLDER' },
    });
    if (!parentFolder) {
      parentFolder = await prisma.knowledgeFile.create({
        data: {
          name: 'Onboarding',
          path: '/Onboarding',
          type: 'FOLDER',
          language: 'nl',
          keywords: 'onboarding',
          tags: 'onboarding',
        },
      });
    }

    let folder = await prisma.knowledgeFile.findFirst({
      where: { path: '/Onboarding/Website Assets', type: 'FOLDER' },
    });
    if (!folder) {
      folder = await prisma.knowledgeFile.create({
        data: {
          name: 'Website Assets',
          path: '/Onboarding/Website Assets',
          type: 'FOLDER',
          parentId: parentFolder.id,
          language: 'nl',
          keywords: 'onboarding,website,assets',
          tags: 'onboarding',
        },
      });
    }

    for (const asset of downloadedAssets) {
      const ext = asset.name.split('.').pop() || 'png';
      await prisma.knowledgeFile.create({
        data: {
          name: asset.name,
          path: asset.path,
          type: 'FILE',
          parentId: folder.id,
          mimeType: `image/${ext === 'jpg' ? 'jpeg' : ext}`,
          storageBackend: 'local',
          storageKey: asset.storageKey,
          uploadStatus: 'complete',
          language: 'nl',
          keywords: `onboarding,website,${asset.name.includes('logo') ? 'logo,branding' : 'visual'}`,
          tags: 'onboarding,website-asset',
        },
      });
    }
  }

  return { assets, multiStateContent, downloadedAssets };
}
