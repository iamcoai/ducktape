import type { PageCategory } from './types';

/**
 * Categorise a page based on its URL path and title.
 * Uses both Dutch and English keywords.
 */

const CATEGORY_PATTERNS: Array<{ category: PageCategory; patterns: RegExp }> = [
  {
    category: 'About',
    patterns:
      /\/(about|over-ons|over|team|who-we-are|wie-zijn-wij|ons-team|our-team|mission|missie|visie|vision|history|geschiedenis|vacatures?|jobs?|careers?|werken-bij|work-with-us|join-us|locaties?|vestigingen?|kantoor|offices?|partners?|certificeringen?|certifications?|awards?|onderscheidingen|accreditaties?)(\/|$|\?)/i,
  },
  {
    category: 'Services',
    patterns:
      /\/(services|diensten|dienstverlening|solutions|oplossingen|products|producten|aanbod|offerings?|what-we-do|capabilities|inspecties?|inspections?|keuring|keuringen|onderhoud|maintenance|reparatie|repairs?|installatie|installations?|werkzaamheden|beglazing|gevelonderhoud|dakbedekking|dakwerk|schilderwerk|isolatie|lekkage|coating|reiniging|cleaning|controle|inspectie|audit|advies|consultancy|training)(\/|$|\?)/i,
  },
  {
    category: 'Blog',
    patterns:
      /\/(blog|news|nieuws|insights|articles?|artikelen?|posts?|berichten|updates|magazine|kennisbank|tips|guides?|resources?|downloads?|whitepapers?|ebooks?|videos?|webinars?)(\/|$|\?)/i,
  },
  {
    category: 'Contact',
    patterns:
      /\/(contact|contacten|get-in-touch|neem-contact-op|bereik-ons|reach-us|offerte|quote|appointment|afspraak|aanvraag|request)(\/|$|\?)/i,
  },
  {
    category: 'FAQ',
    patterns:
      /\/(faq|veelgestelde-vragen|help|support|helpdesk|knowledge-?base|hulp|vragen|questions?|antwoorden?|answers?)(\/|$|\?)/i,
  },
  {
    category: 'Legal',
    patterns:
      /\/(terms|voorwaarden|algemene-voorwaarden|privacy|privacybeleid|privacy-?policy|legal|disclaimer|cookies?|cookie-?beleid|gdpr|avg|sitemap|accessibility|toegankelijkheid|klachten|complaints?)(\/|$|\?)/i,
  },
  {
    category: 'Pricing',
    patterns:
      /\/(pricing|prijzen|tarieven|plans?|pakketten|packages|kosten|costs|rates?|abonnementen?|subscriptions?)(\/|$|\?)/i,
  },
  {
    category: 'Portfolio',
    patterns:
      /\/(portfolio|cases|case-?studies?|work|projecten|projects|referenties|references|klanten|clients|succesverhalen|realisaties?|gallery|gallerij|fotos?|photos?)(\/|$|\?)/i,
  },
];

export function categorisePage(url: string, title: string): PageCategory {
  try {
    const u = new URL(url);
    const pathname = u.pathname;

    // Homepage → Company
    if (pathname === '/' || pathname === '') {
      return 'Company';
    }

    // Match URL patterns
    for (const { category, patterns } of CATEGORY_PATTERNS) {
      if (patterns.test(pathname)) {
        return category;
      }
    }

    // Fallback: check title keywords
    const lowerTitle = title.toLowerCase();
    if (/about|over ons|team|wie zijn|vacature|job|carri|locatie|vestiging|partner|certificer/i.test(lowerTitle)) return 'About';
    if (/service|dienst|solution|oplossing|product|inspectie|keuring|onderhoud|reparatie|installatie|advies/i.test(lowerTitle)) return 'Services';
    if (/blog|news|nieuws|artikel|article|tip|guide|download|resource/i.test(lowerTitle)) return 'Blog';
    if (/contact|bereik|offerte|quote|afspraak|aanvraag/i.test(lowerTitle)) return 'Contact';
    if (/faq|veelgestelde|help|vragen/i.test(lowerTitle)) return 'FAQ';
    if (/terms|voorwaarden|privacy|disclaimer|sitemap|klacht/i.test(lowerTitle)) return 'Legal';
    if (/pricing|prijzen|tariev|pakket|abonnement/i.test(lowerTitle)) return 'Pricing';
    if (/portfolio|case|project|referent|gallerij|realisatie/i.test(lowerTitle)) return 'Portfolio';

    return 'Other';
  } catch {
    return 'Other';
  }
}
