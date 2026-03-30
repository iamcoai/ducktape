import { create } from 'zustand';
import type { CrawledPage, BrandingData, PageCategory } from '@/lib/crawl/types';

export type CrawlPhase = 'idle' | 'discovery' | 'scraping' | 'analysis' | 'structuring' | 'done' | 'error';

export interface PageProgress {
  url: string;
  title?: string;
  category?: PageCategory;
  status: 'pending' | 'scraping' | 'done' | 'error';
  error?: string;
}

interface OnboardingState {
  // Modal
  isOpen: boolean;
  step: 1 | 2 | 3 | 4 | 5;

  // URL input
  url: string;

  // Crawl progress (Step 2)
  crawlPhase: CrawlPhase;
  discoveryProgress: number;
  scrapingProgress: number;
  analysisProgress: number;
  structuringProgress: number;
  totalUrls: number;
  pagesScraped: number;
  pagesFailed: number;
  pageLog: PageProgress[];
  crawlStartTime: number | null;

  // Results
  pages: CrawledPage[];
  branding: BrandingData | null;

  // Creation (Step 5)
  creationStatus: 'idle' | 'creating' | 'done' | 'error';
  creationResult: { foldersCreated: number; filesCreated: number } | null;

  // Actions
  open: () => void;
  close: () => void;
  setStep: (step: 1 | 2 | 3 | 4 | 5) => void;
  setUrl: (url: string) => void;

  // Crawl actions
  startCrawl: () => void;
  setDiscoveryProgress: (p: number, totalUrls?: number) => void;
  addPageStart: (url: string, index: number, total: number) => void;
  addPageDone: (url: string, title: string, category: PageCategory, index: number, total: number) => void;
  addPageError: (url: string, error: string, index: number, total: number) => void;
  setAnalysisProgress: (p: number, branding?: BrandingData) => void;
  setStructuringProgress: (p: number) => void;
  setCrawlComplete: (pages: CrawledPage[], branding: BrandingData) => void;
  setCrawlError: () => void;

  // Review actions
  updateBranding: (partial: Partial<BrandingData>) => void;
  togglePageSelected: (id: string) => void;
  selectAllPages: () => void;
  deselectAllPages: () => void;

  // Creation actions
  setCreationStatus: (status: 'idle' | 'creating' | 'done' | 'error') => void;
  setCreationResult: (result: { foldersCreated: number; filesCreated: number }) => void;

  reset: () => void;
}

const initialState = {
  isOpen: false,
  step: 1 as const,
  url: '',
  crawlPhase: 'idle' as CrawlPhase,
  discoveryProgress: 0,
  scrapingProgress: 0,
  analysisProgress: 0,
  structuringProgress: 0,
  totalUrls: 0,
  pagesScraped: 0,
  pagesFailed: 0,
  pageLog: [] as PageProgress[],
  crawlStartTime: null as number | null,
  pages: [] as CrawledPage[],
  branding: null as BrandingData | null,
  creationStatus: 'idle' as const,
  creationResult: null as { foldersCreated: number; filesCreated: number } | null,
};

export const useOnboardingStore = create<OnboardingState>((set) => ({
  ...initialState,

  open: () => set({ isOpen: true }),
  close: () => set({ ...initialState }),
  setStep: (step) => set({ step }),
  setUrl: (url) => set({ url }),

  startCrawl: () =>
    set({
      crawlPhase: 'discovery',
      discoveryProgress: 0,
      scrapingProgress: 0,
      analysisProgress: 0,
      structuringProgress: 0,
      totalUrls: 0,
      pagesScraped: 0,
      pagesFailed: 0,
      pageLog: [],
      crawlStartTime: Date.now(),
      pages: [],
      branding: null,
    }),

  setDiscoveryProgress: (p, totalUrls) =>
    set((s) => ({
      crawlPhase: 'discovery',
      discoveryProgress: p,
      totalUrls: totalUrls ?? s.totalUrls,
    })),

  addPageStart: (url, _index, total) =>
    set((s) => ({
      crawlPhase: 'scraping',
      totalUrls: Math.max(s.totalUrls, total),
      pageLog: [...s.pageLog.filter((p) => p.url !== url), { url, status: 'scraping' }],
    })),

  addPageDone: (url, title, category, _index, total) =>
    set((s) => {
      const pagesScraped = s.pagesScraped + 1;
      const effectiveTotal = Math.max(s.totalUrls, total);
      return {
        crawlPhase: 'scraping',
        pagesScraped,
        totalUrls: effectiveTotal,
        scrapingProgress: effectiveTotal > 0 ? Math.round((pagesScraped / effectiveTotal) * 100) : 0,
        pageLog: s.pageLog.map((p) =>
          p.url === url ? { ...p, status: 'done' as const, title, category } : p
        ),
      };
    }),

  addPageError: (url, error, _index, total) =>
    set((s) => {
      const pagesFailed = s.pagesFailed + 1;
      const totalProcessed = s.pagesScraped + pagesFailed;
      const effectiveTotal = Math.max(s.totalUrls, total);
      return {
        crawlPhase: 'scraping',
        pagesFailed,
        totalUrls: effectiveTotal,
        scrapingProgress: effectiveTotal > 0 ? Math.round((totalProcessed / effectiveTotal) * 100) : 0,
        pageLog: s.pageLog.map((p) =>
          p.url === url ? { ...p, status: 'error' as const, error } : p
        ),
      };
    }),

  setAnalysisProgress: (p, branding) =>
    set((s) => ({
      crawlPhase: 'analysis',
      analysisProgress: p,
      branding: branding ?? s.branding,
    })),

  setStructuringProgress: (p) =>
    set({
      crawlPhase: 'structuring',
      structuringProgress: p,
    }),

  setCrawlComplete: (pages, branding) =>
    set({
      crawlPhase: 'done',
      pages,
      branding,
      structuringProgress: 100,
      step: 3,
    }),

  setCrawlError: () => set({ crawlPhase: 'error' }),

  updateBranding: (partial) =>
    set((s) => ({
      branding: s.branding ? { ...s.branding, ...partial } : null,
    })),

  togglePageSelected: (id) =>
    set((s) => ({
      pages: s.pages.map((p) => (p.id === id ? { ...p, selected: !p.selected } : p)),
    })),

  selectAllPages: () =>
    set((s) => ({
      pages: s.pages.map((p) => ({ ...p, selected: true })),
    })),

  deselectAllPages: () =>
    set((s) => ({
      pages: s.pages.map((p) => ({ ...p, selected: false })),
    })),

  setCreationStatus: (status) => set({ creationStatus: status }),
  setCreationResult: (result) => set({ creationResult: result }),

  reset: () => set({ ...initialState }),
}));
