import { create } from 'zustand';
import type { CrawledPage, BrandingData, PageCategory } from '@/lib/crawl/types';
import type { Branch } from '@/lib/branch-templates';

export type CrawlPhase = 'idle' | 'discovery' | 'scraping' | 'analysis' | 'structuring' | 'done' | 'error';

export interface ManualInputData {
  companyName: string;
  branch: Branch | string;
  services: string;
  region: string;
  employeeCount: '1-5' | '5-10' | '10-25' | '25-50' | '50+';
  communicationStyle: 'Formeel' | 'Informeel' | 'Speels' | 'Zakelijk';
  uniqueness: string;
}

export interface GenerationStep {
  id: string;
  label: string;
  status: 'pending' | 'running' | 'done' | 'error';
  detail?: string;
}

export interface GenerationResult {
  projectsCreated: number;
  agentsCreated: number;
}

export interface OnboardingAgentSelection {
  templateName: string;
  enabled: boolean;
}

export interface BusinessProfile {
  naam: string;
  branche: Branch | string;
  diensten: string[];
  regio: string;
  doelgroep: string;
  communicatiestijl: string;
  kernwaarden: string[];
  aantalMedewerkers?: number;
}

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
  // Steps: 1=Invoer, 2=Scannen, 3=Analyseren, 4=Bedrijfsprofiel, 5=Branding, 6=Genereren, 7=Documenten, 8=Klaar, 9=Aan de slag
  step: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

  // Input method
  inputMethod: 'website' | 'manual' | null;
  manualInput: ManualInputData | null;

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

  // Business profile (Step 3/4)
  businessProfile: BusinessProfile | null;
  analysisStatus: 'idle' | 'analyzing' | 'done' | 'error';

  // Generation (Step 6)
  generationProgress: number;
  generationSteps: GenerationStep[];
  generationResult: GenerationResult | null;
  selectedOnboardingAgents: OnboardingAgentSelection[];

  // Creation (Step 8)
  creationStatus: 'idle' | 'creating' | 'done' | 'error';
  creationResult: { foldersCreated: number; filesCreated: number } | null;

  // Actions
  open: () => void;
  close: () => void;
  setStep: (step: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9) => void;
  setUrl: (url: string) => void;
  setInputMethod: (method: 'website' | 'manual') => void;
  setManualInput: (data: ManualInputData) => void;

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

  // Business profile actions
  setBusinessProfile: (profile: BusinessProfile) => void;
  updateBusinessProfileField: (field: keyof BusinessProfile, value: unknown) => void;
  setAnalysisStatus: (status: 'idle' | 'analyzing' | 'done' | 'error') => void;

  // Generation actions
  setGenerationProgress: (p: number) => void;
  setGenerationStep: (id: string, status: GenerationStep['status'], detail?: string) => void;
  initGenerationSteps: (steps: GenerationStep[]) => void;
  setGenerationResult: (result: GenerationResult) => void;
  setSelectedOnboardingAgents: (agents: OnboardingAgentSelection[]) => void;
  toggleOnboardingAgent: (templateName: string, enabled: boolean) => void;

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
  inputMethod: null as 'website' | 'manual' | null,
  manualInput: null as ManualInputData | null,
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
  businessProfile: null as BusinessProfile | null,
  analysisStatus: 'idle' as 'idle' | 'analyzing' | 'done' | 'error',
  generationProgress: 0,
  generationSteps: [] as GenerationStep[],
  generationResult: null as GenerationResult | null,
  selectedOnboardingAgents: [] as OnboardingAgentSelection[],
  creationStatus: 'idle' as const,
  creationResult: null as { foldersCreated: number; filesCreated: number } | null,
};

export const useOnboardingStore = create<OnboardingState>((set) => ({
  ...initialState,

  open: () => set({ isOpen: true }),
  close: () => set({ ...initialState }),
  setStep: (step) => set({ step }),
  setUrl: (url) => set({ url }),
  setInputMethod: (method) => set({ inputMethod: method }),
  setManualInput: (data) => set({ manualInput: data }),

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
      step: 3, // Step 3 = StepAnalysis
    }),

  setCrawlError: () => set({ crawlPhase: 'error' }),

  setBusinessProfile: (profile) => set({ businessProfile: profile }),
  updateBusinessProfileField: (field, value) =>
    set((s) => ({
      businessProfile: s.businessProfile ? { ...s.businessProfile, [field]: value } : null,
    })),
  setAnalysisStatus: (status) => set({ analysisStatus: status }),

  setGenerationProgress: (p) => set({ generationProgress: p }),
  setGenerationStep: (id, status, detail) =>
    set((s) => ({
      generationSteps: s.generationSteps.map((step) =>
        step.id === id ? { ...step, status, detail: detail ?? step.detail } : step
      ),
    })),
  initGenerationSteps: (steps) => set({ generationSteps: steps, generationProgress: 0, generationResult: null }),
  setGenerationResult: (result) => set({ generationResult: result }),
  setSelectedOnboardingAgents: (agents) => set({ selectedOnboardingAgents: agents }),
  toggleOnboardingAgent: (templateName, enabled) =>
    set((s) => ({
      selectedOnboardingAgents: s.selectedOnboardingAgents.map((agent) =>
        agent.templateName === templateName ? { ...agent, enabled } : agent
      ),
    })),

  updateBranding: (partial) =>
    set((s) => ({
      branding: s.branding
        ? { ...s.branding, ...partial }
        : {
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
            ...partial,
          },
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
