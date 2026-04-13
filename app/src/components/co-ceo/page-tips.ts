/**
 * Co-CEO Advisor — per-page contextual tips.
 *
 * Each page has an intro message (shown on first visit) and optional
 * spotlight targets that highlight specific UI elements with explanations.
 */

export interface SpotlightTarget {
  /** CSS selector or data-guide attribute to find the element */
  selector: string;
  /** What the Co-CEO says about this element */
  message: string;
  /** Position of the tip relative to the element */
  position?: 'top' | 'bottom' | 'left' | 'right';
}

export interface PageTip {
  /** Page pathname prefix (matched with startsWith) */
  page: string;
  /** Alex's intro message when you visit this page */
  intro: string;
  /** Optional spotlight walk-through targets */
  spotlights?: SpotlightTarget[];
  /** Quick action suggestions */
  actions?: { label: string; href: string }[];
}

export const PAGE_TIPS: PageTip[] = [
  {
    page: '/',
    intro: 'Dit is je command center. Hier zie je in 1 oogopslag hoe je AI workspace ervoor staat — actieve taken, teamstatus en budgetten.',
    spotlights: [
      { selector: '[data-guide="mission-status"]', message: 'Je missie status — hoeveel agents klaar staan, actieve taken, en budget gebruik.', position: 'bottom' },
      { selector: '[data-guide="hero-chat"]', message: 'Spring direct in een gesprek met je AI team. Ze kennen je bedrijf en staan klaar.', position: 'bottom' },
    ],
    actions: [
      { label: 'Chat starten', href: '/chat' },
      { label: 'Team bekijken', href: '/agents' },
    ],
  },
  {
    page: '/agents',
    intro: 'Dit is je AI team — 12 specialisten die elk hun eigen expertise hebben. Van sales tot support, van marketing tot automatisering.',
    spotlights: [
      { selector: '[data-guide="new-agent"]', message: 'Hier kun je een nieuw teamlid configureren met specifieke kennis en tools.', position: 'bottom' },
    ],
    actions: [
      { label: 'Nieuw teamlid', href: '/agents?tab=new' },
    ],
  },
  {
    page: '/chat',
    intro: 'Je team chat — praat met je AI medewerkers alsof ze echte collega\'s zijn. Gebruik @naam om iemand specifiek aan te spreken, of stel een vraag aan het hele team.',
    actions: [
      { label: 'Nieuw gesprek', href: '/chat' },
    ],
  },
  {
    page: '/knowledge',
    intro: 'De kennisbank is het geheugen van je bedrijf. Upload documenten, handleidingen en notities — je AI team raadpleegt deze automatisch bij elke vraag.',
    spotlights: [
      { selector: '[data-guide="knowledge-new"]', message: 'Upload bestanden of maak nieuwe documenten. Alles wordt automatisch geindexeerd voor je AI team.', position: 'right' },
    ],
    actions: [
      { label: 'Document uploaden', href: '/knowledge' },
    ],
  },
  {
    page: '/crm',
    intro: 'Je CRM beheert al je klantrelaties. Voeg bedrijven toe, track deals door de pipeline, en laat Max je helpen met de opvolging.',
    spotlights: [
      { selector: '[data-guide="crm-new"]', message: 'Voeg je eerste bedrijf of deal toe. Max houdt de opvolging bij.', position: 'right' },
    ],
    actions: [
      { label: 'Bedrijf toevoegen', href: '/crm' },
    ],
  },
  {
    page: '/projects',
    intro: 'Projecten zijn waar het werk samenkomt — kanban boards, teamleden, documenten en uren. Elk project heeft zijn eigen AI-context.',
    spotlights: [
      { selector: '[data-guide="project-new"]', message: 'Start een nieuw project. Mark houdt het op koers.', position: 'right' },
    ],
    actions: [
      { label: 'Nieuw project', href: '/projects' },
    ],
  },
  {
    page: '/contacts',
    intro: 'Al je klanten, leveranciers en contactpersonen op 1 plek. Elk contact linkt automatisch naar hun projecten, facturen en deals.',
    actions: [
      { label: 'Contact toevoegen', href: '/contacts' },
    ],
  },
  {
    page: '/employees',
    intro: 'Je medewerkers met hun skills, projecten en uren. Koppel ze aan projecten voor capaciteitsplanning.',
    actions: [
      { label: 'Medewerker toevoegen', href: '/employees' },
    ],
  },
  {
    page: '/sales',
    intro: 'Offertes en verkooporders. Van concept tot bevestiging — het complete Odoo sales process.',
    actions: [
      { label: 'Nieuwe order', href: '/sales' },
    ],
  },
  {
    page: '/invoices',
    intro: 'Facturatie en betalingen. Houd je cashflow bij en zie in 1 oogopslag wat er openstaat.',
    actions: [
      { label: 'Nieuwe factuur', href: '/invoices' },
    ],
  },
  {
    page: '/admin',
    intro: 'Het beheerpaneel — hier configureer je je workspace, AI providers, gebruikers en koppelingen.',
  },
  {
    page: '/settings',
    intro: 'Je persoonlijke instellingen — profiel, thema en API keys.',
  },
];

/** Find the best matching tip for a given pathname */
export function getTipForPage(pathname: string): PageTip | null {
  // Exact match first, then prefix match (longest prefix wins)
  const exact = PAGE_TIPS.find((t) => t.page === pathname);
  if (exact) return exact;

  let best: PageTip | null = null;
  for (const tip of PAGE_TIPS) {
    if (tip.page !== '/' && pathname.startsWith(tip.page)) {
      if (!best || tip.page.length > best.page.length) {
        best = tip;
      }
    }
  }
  return best;
}
