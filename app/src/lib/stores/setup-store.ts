import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/* ================================================================
   Types
   ================================================================ */

export type SetupPhase = 1 | 2 | 3 | 4 | 5;

export type SetupStep =
  | 'account'
  | 'provider'
  | 'url'
  | 'choose-ceo'
  | 'team-intro'
  | 'scrape'
  | 'review'                                // NEW: read-only overview (replaces per-specialist form steps)
  | `specialist:${SpecialistId}`            // legacy, kept for backwards compat with persisted state
  | 'validate'
  | 'team-select'
  | 'generate'
  | 'first-action';

export type ScrapeStatus = 'idle' | 'running' | 'done' | 'error' | 'skipped';

export interface SpecialistResult {
  characterId: string;
  data: Record<string, unknown>;
  completeness: number;
  validatedFields: string[];
  analyzedAt: string;
}

export const SPECIALIST_ORDER = [
  'alex', 'lisa', 'sanne', 'sophie', 'max', 'tom', 'mark', 'victor',
] as const;

export type SpecialistId = (typeof SPECIALIST_ORDER)[number];

/** Maps each specialist to the CompanyIntelligence JSON field they populate. */
export const SPECIALIST_SECTION: Record<SpecialistId, string> = {
  alex: 'identity',
  lisa: 'brand',
  sanne: 'customers',
  sophie: 'customerSuccess',
  max: 'sales',
  tom: 'product',
  mark: 'operations',
  victor: 'growth',
};

/** Weighted importance per section for overall completeness calculation. */
const SECTION_WEIGHTS: Record<SpecialistId, number> = {
  alex: 1.5,   // identity — breder, meer impact
  lisa: 1.0,
  sanne: 1.2,  // ICP is critical
  sophie: 1.0,
  max: 1.2,    // pipeline is critical
  tom: 1.0,
  mark: 0.8,   // minder urgent voor eerste gebruik
  victor: 1.0,
};

export interface DiscoveredAssetSummary {
  name: string;
  path: string;
  src: string;
}

/* ================================================================
   State interface
   ================================================================ */

interface SetupState {
  // Flow position
  phase: SetupPhase;
  step: SetupStep;

  // Phase 1 — technical setup
  accountCreated: boolean;
  providerConnected: boolean;
  websiteUrl: string | null;
  inputMethod: 'website' | 'manual';

  // Phase 2 — cinematic
  selectedCoCeo: 'alex' | 'linn' | null;
  teamIntroCompleted: boolean;

  // Phase 3 — specialist analysis
  scrapeStatus: ScrapeStatus;
  scrapeData: unknown[];
  scrapeAssets: Record<string, unknown> | null;
  downloadedAssets: DiscoveredAssetSummary[];
  currentSpecialist: SpecialistId | null;
  specialistCompleted: SpecialistId[];
  specialistSkipped: SpecialistId[];
  specialistResults: Partial<Record<SpecialistId, SpecialistResult>>;
  companyIntelligence: Record<string, unknown>;

  // Phase 4 — validation
  validationVisited: boolean;

  // Phase 5 — workspace generation
  selectedAgents: string[];
  generationStatus: 'idle' | 'running' | 'done' | 'error';
  generationProgress: number;

  // Actions — Phase 1
  setPhase: (phase: SetupPhase) => void;
  setStep: (step: SetupStep) => void;
  setAccountCreated: () => void;
  setProviderConnected: () => void;
  setWebsiteUrl: (url: string | null) => void;
  setInputMethod: (method: 'website' | 'manual') => void;

  // Actions — Phase 2
  setSelectedCoCeo: (id: 'alex' | 'linn') => void;
  setTeamIntroCompleted: () => void;

  // Actions — Phase 3
  setScrapeStatus: (status: ScrapeStatus) => void;
  setScrapeData: (data: unknown[]) => void;
  setScrapeAssets: (assets: Record<string, unknown>) => void;
  setDownloadedAssets: (assets: DiscoveredAssetSummary[]) => void;
  setCurrentSpecialist: (id: SpecialistId | null) => void;
  completeSpecialist: (id: SpecialistId, result: SpecialistResult) => void;
  skipSpecialist: (id: SpecialistId) => void;
  updateSection: (section: string, data: Record<string, unknown>) => void;

  // Actions — Phase 4
  setValidationVisited: () => void;

  // Actions — Phase 5
  setSelectedAgents: (agents: string[]) => void;
  setGenerationStatus: (status: 'idle' | 'running' | 'done' | 'error') => void;
  setGenerationProgress: (progress: number) => void;

  // Derived helpers
  getNextSpecialist: () => SpecialistId | null;
  getOverallCompleteness: () => number;

  // Reset
  reset: () => void;
}

/* ================================================================
   Initial state
   ================================================================ */

const initialState = {
  phase: 1 as SetupPhase,
  step: 'account' as SetupStep,
  accountCreated: false,
  providerConnected: false,
  websiteUrl: null as string | null,
  inputMethod: 'website' as const,
  selectedCoCeo: null as 'alex' | 'linn' | null,
  teamIntroCompleted: false,
  scrapeStatus: 'idle' as ScrapeStatus,
  scrapeData: [] as unknown[],
  scrapeAssets: null as Record<string, unknown> | null,
  downloadedAssets: [] as DiscoveredAssetSummary[],
  currentSpecialist: null as SpecialistId | null,
  specialistCompleted: [] as SpecialistId[],
  specialistSkipped: [] as SpecialistId[],
  specialistResults: {} as Partial<Record<SpecialistId, SpecialistResult>>,
  companyIntelligence: {} as Record<string, unknown>,
  validationVisited: false,
  selectedAgents: [] as string[],
  generationStatus: 'idle' as const,
  generationProgress: 0,
};

/* ================================================================
   Store
   ================================================================ */

export const useSetupStore = create<SetupState>()(
  persist(
    (set, get) => ({
      ...initialState,

      // Phase 1
      setPhase: (phase) => set({ phase }),
      setStep: (step) => set({ step }),
      setAccountCreated: () => set({ accountCreated: true }),
      setProviderConnected: () => set({ providerConnected: true }),
      setWebsiteUrl: (url) => set({ websiteUrl: url }),
      setInputMethod: (method) => set({ inputMethod: method }),

      // Phase 2
      setSelectedCoCeo: (id) => set({ selectedCoCeo: id }),
      setTeamIntroCompleted: () => set({ teamIntroCompleted: true }),

      // Phase 3
      setScrapeStatus: (status) => set({ scrapeStatus: status }),
      setScrapeData: (data) => set({ scrapeData: data }),
      setScrapeAssets: (assets) => set({ scrapeAssets: assets }),
      setDownloadedAssets: (assets) => set({ downloadedAssets: assets }),
      setCurrentSpecialist: (id) => set({ currentSpecialist: id }),

      completeSpecialist: (id, result) => {
        const section = SPECIALIST_SECTION[id];
        set((s) => ({
          specialistCompleted: [...s.specialistCompleted.filter((x) => x !== id), id],
          specialistResults: { ...s.specialistResults, [id]: result },
          companyIntelligence: { ...s.companyIntelligence, [section]: result.data },
          currentSpecialist: null,
        }));
      },

      skipSpecialist: (id) =>
        set((s) => ({
          specialistSkipped: [...s.specialistSkipped.filter((x) => x !== id), id],
          currentSpecialist: null,
        })),

      updateSection: (section, data) =>
        set((s) => ({
          companyIntelligence: { ...s.companyIntelligence, [section]: data },
        })),

      // Phase 4
      setValidationVisited: () => set({ validationVisited: true }),

      // Phase 5
      setSelectedAgents: (agents) => set({ selectedAgents: agents }),
      setGenerationStatus: (status) => set({ generationStatus: status }),
      setGenerationProgress: (progress) => set({ generationProgress: progress }),

      // Derived
      getNextSpecialist: () => {
        const { specialistCompleted, specialistSkipped } = get();
        const done = new Set([...specialistCompleted, ...specialistSkipped]);
        return SPECIALIST_ORDER.find((id) => !done.has(id)) ?? null;
      },

      getOverallCompleteness: () => {
        const { specialistResults } = get();
        let totalWeight = 0;
        let totalScore = 0;
        for (const [id, weight] of Object.entries(SECTION_WEIGHTS)) {
          totalWeight += weight;
          const result = specialistResults[id as SpecialistId];
          if (result) totalScore += result.completeness * weight;
        }
        return totalWeight > 0 ? totalScore / totalWeight : 0;
      },

      reset: () => set(initialState),
    }),
    {
      name: 'cocreators-setup',
      version: 1,
    },
  ),
);
