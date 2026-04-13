/* ------------------------------------------------------------------ */
/*  Shared types for the deep website crawl engine                     */
/* ------------------------------------------------------------------ */

export interface CrawledPage {
  id: string;
  url: string;
  title: string;
  description: string;
  category: PageCategory;
  content: string; // Markdown
  status: 'pending' | 'scraping' | 'done' | 'error';
  error?: string;
  selected: boolean;
}

export type PageCategory =
  | 'Company'
  | 'About'
  | 'Services'
  | 'Blog'
  | 'Contact'
  | 'FAQ'
  | 'Legal'
  | 'Pricing'
  | 'Portfolio'
  | 'Other';

export interface BrandingData {
  companyName: string;
  description: string;
  logo: string | null;
  logos: string[];
  primaryColor: string;
  secondaryColor: string;
  allColors: string[];
  toneOfVoice: string;
}

/* ------------------------------------------------------------------ */
/*  SSE event types streamed from /api/admin/crawl                     */
/* ------------------------------------------------------------------ */

export type CrawlEvent =
  | { type: 'phase'; phase: 'discovery'; progress: number; totalUrls?: number }
  | { type: 'page-start'; url: string; index: number; total: number }
  | {
      type: 'page-done';
      url: string;
      title: string;
      category: PageCategory;
      index: number;
      total: number;
    }
  | { type: 'page-error'; url: string; error: string; index: number; total: number }
  | { type: 'phase'; phase: 'analysis'; progress: number; branding?: BrandingData }
  | { type: 'phase'; phase: 'structuring'; progress: number }
  | { type: 'complete'; pages: CrawledPage[]; branding: BrandingData }
  | { type: 'error'; message: string };

/* ------------------------------------------------------------------ */
/*  Knowledge creation request / response                              */
/* ------------------------------------------------------------------ */

export interface CreateKnowledgeRequest {
  pages: CrawledPage[];
  branding: BrandingData;
}

export interface CreateKnowledgeResponse {
  foldersCreated: number;
  filesCreated: number;
  brandConfigUpdated: boolean;
}
