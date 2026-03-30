# PRD 10 — Onboarding Wizard: Deep Website Analysis to Knowledge Base

## Status: Implemented

## Problem
De bestaande "Website Analysis" feature in het admin panel scraped slechts 1 pagina, slaat niks op (de "Apply to Branding" knop had geen handler), en valt terug op mock data bij errors. Er is geen manier om de volledige bedrijfsinformatie van een klantwebsite te importeren als knowledge base.

## Solution
Een multi-step onboarding wizard (modal dialog) die een klantwebsite diep crawlt, alle bedrijfsinformatie extraheert, en automatisch een georganiseerde knowledge base opbouwt met folders en Markdown documenten.

## User Flow

### Trigger Points
- **Admin page** (`/admin` → Client Setup tab): "Deep Analyse" knop
- **Setup page** (`/setup` → stap 3): "Launch Deep Website Analyse" knop

### Wizard Stappen

#### Stap 1: URL Input
- Invoerveld voor website URL
- "Start Deep Analyse" knop
- Uitleg: sitemap, robots.txt en alle interne links worden automatisch gevolgd

#### Stap 2: Crawl Progress (live, 4 fases)
Elke fase heeft een eigen progress bar met percentage:

| Fase | Gewicht | Wat er gebeurt |
|------|---------|----------------|
| Discovery | 10% | Fetch sitemap.xml, robots.txt, homepage. Ontdek alle interne URLs |
| Scraping | 50% | BFS crawl door alle URLs. Live teller + scrollende URL-lijst met status icons |
| Analyse | 30% | Categoriseer pagina's, extraheer branding, converteer HTML naar Markdown |
| Structurering | 10% | Bouw de knowledge tree, deduplicate content |

- Totale progress bar bovenaan (gewogen gemiddelde)
- Geschatte resterende tijd
- Cancel knop: stopt crawl, gaat door met partial results

#### Stap 3: Brand Review
- Bedrijfsnaam (bewerkbaar)
- Logo preview + alternatieve logo's (klikbaar om te wisselen)
- Primary & secondary color (color picker + hex input)
- Tone of voice (bewerkbaar textarea)

#### Stap 4: Knowledge Review
- Boomstructuur preview met folders per categorie
- Checkboxes per document om in/uit te sluiten
- Eye icon: content preview in side panel
- "Selecteer alles" / "Deselecteer alles"

#### Stap 5: Bevestigen & Creeren
- Samenvatting: X folders, Y documenten
- Badge overview per categorie
- "Creeer Knowledge Base" knop
- Na success: links naar `/knowledge` en `/`

## Technical Architecture

### Crawl Engine (server-side)

**Strategie:**
1. Fetch `/robots.txt` → parse Disallow regels
2. Fetch `/sitemap.xml` → extract alle `<loc>` URLs (zelfde domein)
3. Fetch homepage → extract interne links
4. BFS crawl met queue, 3 concurrent fetches, 10s timeout per pagina
5. Geen paginalimiet, max 5 minuten totale timeout
6. Respecteer robots.txt regels
7. Ontdek nieuwe links uit elke gescrapete pagina

**Content extractie per pagina:**
- Strip `<nav>`, `<footer>`, `<header>`, `<aside>`, `<script>`, `<style>`, `<noscript>`
- Zoek content in `<main>` of `<article>`, fallback naar `<body>`
- Converteer naar Markdown via Turndown (behoud headings, lijsten, links, bold/italic)

**Pagina categorisatie** (URL path + title keywords, NL + EN):

| URL patterns | Categorie |
|---|---|
| `/about`, `/over-ons`, `/team`, `/who-we-are` | About |
| `/services`, `/diensten`, `/solutions`, `/products` | Services |
| `/blog`, `/news`, `/insights`, `/articles` | Blog |
| `/contact`, `/get-in-touch` | Contact |
| `/faq`, `/help`, `/support` | FAQ |
| `/terms`, `/privacy`, `/legal`, `/disclaimer` | Legal |
| `/pricing`, `/prijzen`, `/tarieven` | Pricing |
| `/portfolio`, `/cases`, `/work`, `/projecten` | Portfolio |
| `/` (homepage) | Company |
| Overig | Other |

### API Routes

#### `POST /api/admin/crawl`
- Input: `{ url: string }`
- Output: SSE stream (text/event-stream)
- Events:
  - `phase` — discovery/analysis/structuring progress updates
  - `page-start` — page fetch started
  - `page-done` — page successfully scraped (with title + category)
  - `page-error` — page fetch failed
  - `complete` — all data (pages[] + branding)

#### `POST /api/admin/crawl/create-knowledge`
- Input: `{ pages: CrawledPage[], branding: BrandingData }`
- Output: `{ foldersCreated, filesCreated, brandConfigUpdated }`
- Creates:
  - Root folder (bedrijfsnaam)
  - Category sub-folders
  - KnowledgeFile per pagina (type FILE, Markdown content)
  - Upsert BrandConfig

### Knowledge Tree Output
```
/{Bedrijfsnaam}/
  About/
    Company Overview.md
    About Us.md
    Our Team.md
  Services/
    Services Overview.md
    {Dienst Naam}.md
  Blog/
    {Artikel Titel}.md
  Legal/
    Terms of Service.md
    Privacy Policy.md
  Contact/
    Contact Information.md
  FAQ/
    Frequently Asked Questions.md
  Pricing/
    Pricing Plans.md
  Portfolio/
    {Case Study}.md
  Other/
    {Pagina Titel}.md
```

Elk bestand krijgt:
- `tags`: `"scraped,{categorie},auto-imported"`
- `metadata`: JSON met `{ sourceUrl, scrapedAt, category }`

### State Management
Zustand store (`onboarding-store.ts`) — niet persistent, transient session data:
- Modal state (open/close, current step)
- Crawl progress per fase (discovery/scraping/analysis/structuring percentages)
- Page log (URL + status per pagina)
- Branding data (bewerkbaar)
- Pages array met selected toggle
- Creation status

## File Structure
```
src/
  lib/
    crawl/
      types.ts              # CrawledPage, BrandingData, CrawlEvent
      crawler.ts            # BFS crawl engine
      categorizer.ts        # URL/content → categorie
      content-extractor.ts  # HTML → Markdown (Turndown), branding extractie
      sitemap-parser.ts     # sitemap.xml parser
      robots-parser.ts      # robots.txt parser
    stores/
      onboarding-store.ts   # Zustand store
  components/
    onboarding/
      OnboardingWizard.tsx    # Modal wrapper + step router
      StepUrlInput.tsx        # Stap 1
      StepCrawlProgress.tsx   # Stap 2
      StepBrandReview.tsx     # Stap 3
      StepKnowledgeReview.tsx # Stap 4
      StepConfirmCreate.tsx   # Stap 5
      WizardProgress.tsx      # Step indicator dots
      WizardNavigation.tsx    # Vorige/Volgende buttons
    ui/
      progress.tsx            # ShadCN Progress (Radix)
  app/
    api/admin/
      crawl/
        route.ts                    # SSE streaming crawl
        create-knowledge/route.ts   # Knowledge tree creation
```

## Dependencies
- `turndown` — HTML to Markdown conversie
- `@types/turndown` — TypeScript types
- `cheerio` (bestaand) — HTML parsing
- `@radix-ui/react-progress` (bestaand) — Progress component

## Modified Files
- `components/layout/client-layout.tsx` — OnboardingWizard gemount
- `app/setup/page.tsx` — Stap 3 opent wizard
- `app/admin/page.tsx` — "Deep Analyse" knop toegevoegd

## Limitations
- Geen multi-tenant support (1 BrandConfig record)
- Geen rate limiting/caching op crawl requests
- Content extractie is heuristisch (geen AI-gebaseerde analyse)
- Tone of voice is meta description + headings (geen NLP)
- Kleurextractie is regex-gebaseerd (kan UI-kleuren pakken i.p.v. brand colors)
- Geen PDF/document download support (alleen HTML pagina's)
