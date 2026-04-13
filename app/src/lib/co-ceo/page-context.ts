/**
 * Builds a text description of what the user is currently looking at,
 * so Alex/Linn can answer questions about the current page.
 */
export function buildPageContext(pathname: string): string {
  const contexts: Record<string, string> = {
    '/': 'De gebruiker bekijkt het Dashboard (overzichtspagina). Hier zien ze KPIs, missie status, en recente activiteit.',
    '/chat': 'De gebruiker is in de AI Team Chat. Hier praten ze met het volledige AI team via @mentions.',
    '/agents': 'De gebruiker bekijkt de AI Assistenten pagina — het overzicht van alle 12 AI teamleden met hun status en rollen.',
    '/knowledge': 'De gebruiker is in de Kennisbank — de Google Drive-achtige documentenomgeving met mappen, bestanden en een markdown editor.',
    '/projects': 'De gebruiker bekijkt de Projecten pagina — alle projecten met kanban boards, team toewijzingen en uren registratie.',
    '/crm': 'De gebruiker is in het CRM — de klantrelatie pipeline met leads, deals, en de Attio-style companies spreadsheet.',
    '/contacts': 'De gebruiker bekijkt Contacten — alle klanten, leveranciers en contactpersonen.',
    '/employees': 'De gebruiker bekijkt Medewerkers — het HR overzicht met skills, projecten en uren per medewerker.',
    '/sales': 'De gebruiker is in Verkoop — offertes en verkooporders met het Odoo state machine process.',
    '/invoices': 'De gebruiker bekijkt Facturen — facturatie, betalingen en openstaande bedragen.',
    '/admin': 'De gebruiker is in het Beheerpaneel — configuratie, gebruikers, AI providers en koppelingen.',
    '/settings': 'De gebruiker bekijkt Instellingen — persoonlijk profiel, thema en API keys.',
    '/calendar': 'De gebruiker bekijkt de Agenda — afspraken en planning.',
    '/inventory': 'De gebruiker is in Voorraad — producten en voorraadmutaties.',
    '/website': 'De gebruiker bekijkt Website & Webshop — paginas, producten en bestellingen.',
    '/routines': 'De gebruiker bekijkt Automatische Taken — geplande routines en cron jobs.',
  };

  let best = '';
  let bestLen = 0;
  for (const [prefix, ctx] of Object.entries(contexts)) {
    if (pathname.startsWith(prefix) && prefix.length > bestLen) {
      best = ctx;
      bestLen = prefix.length;
    }
  }

  return best || `De gebruiker is op pagina: ${pathname}`;
}
