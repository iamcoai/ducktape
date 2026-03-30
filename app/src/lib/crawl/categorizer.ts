import type { PageCategory } from './types';

/**
 * Categorise a page based on its URL path and title.
 * Uses both Dutch and English keywords.
 */

const CATEGORY_PATTERNS: Array<{ category: PageCategory; patterns: RegExp }> = [
  {
    category: 'About',
    patterns:
      /\/(about|over-ons|over|team|who-we-are|wie-zijn-wij|ons-team|our-team|mission|missie|visie|vision|history|geschiedenis)(\/|$|\?)/i,
  },
  {
    category: 'Services',
    patterns:
      /\/(services|diensten|dienstverlening|solutions|oplossingen|products|producten|aanbod|offerings?|what-we-do|capabilities)(\/|$|\?)/i,
  },
  {
    category: 'Blog',
    patterns:
      /\/(blog|news|nieuws|insights|articles?|artikelen?|posts?|berichten|updates|magazine|kennisbank)(\/|$|\?)/i,
  },
  {
    category: 'Contact',
    patterns:
      /\/(contact|contacten|get-in-touch|neem-contact-op|bereik-ons|reach-us)(\/|$|\?)/i,
  },
  {
    category: 'FAQ',
    patterns:
      /\/(faq|veelgestelde-vragen|help|support|helpdesk|knowledge-?base|hulp)(\/|$|\?)/i,
  },
  {
    category: 'Legal',
    patterns:
      /\/(terms|voorwaarden|algemene-voorwaarden|privacy|privacybeleid|privacy-?policy|legal|disclaimer|cookies?|cookie-?beleid|gdpr|avg)(\/|$|\?)/i,
  },
  {
    category: 'Pricing',
    patterns:
      /\/(pricing|prijzen|tarieven|plans?|pakketten|packages|kosten|costs)(\/|$|\?)/i,
  },
  {
    category: 'Portfolio',
    patterns:
      /\/(portfolio|cases|case-?studies?|work|projecten|projects|referenties|references|klanten|clients|succesverhalen)(\/|$|\?)/i,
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
    if (/about|over ons|team|wie zijn/i.test(lowerTitle)) return 'About';
    if (/service|dienst|solution|oplossing|product/i.test(lowerTitle)) return 'Services';
    if (/blog|news|nieuws|artikel|article/i.test(lowerTitle)) return 'Blog';
    if (/contact|bereik/i.test(lowerTitle)) return 'Contact';
    if (/faq|veelgestelde|help/i.test(lowerTitle)) return 'FAQ';
    if (/terms|voorwaarden|privacy|disclaimer/i.test(lowerTitle)) return 'Legal';
    if (/pricing|prijzen|tariev|pakket/i.test(lowerTitle)) return 'Pricing';
    if (/portfolio|case|project|referent/i.test(lowerTitle)) return 'Portfolio';

    return 'Other';
  } catch {
    return 'Other';
  }
}
