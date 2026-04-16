import { prisma } from './prisma';

export interface AppDefinition {
  appId: string;
  name: string;
  icon: string;
  href: string;
  category: 'core' | 'apps';
  enabled: boolean;
  sortOrder: number;
}

/**
 * All apps in the platform. Core apps are always visible.
 * Toggleable apps default to disabled — admin turns on what they need.
 */
const APP_DEFINITIONS: AppDefinition[] = [
  // Core (always visible, not toggleable)
  { appId: 'dashboard', name: 'Overzicht', icon: 'LayoutDashboard', href: '/', category: 'core', enabled: true, sortOrder: 0 },
  { appId: 'chat', name: 'AI Chat', icon: 'MessageSquare', href: '/chat', category: 'core', enabled: true, sortOrder: 1 },
  { appId: 'inbox', name: 'Inbox', icon: 'Inbox', href: '/inbox', category: 'core', enabled: true, sortOrder: 2 },
  { appId: 'admin', name: 'Beheer', icon: 'Shield', href: '/admin', category: 'core', enabled: true, sortOrder: 3 },
  { appId: 'settings', name: 'Instellingen', icon: 'Settings', href: '/settings', category: 'core', enabled: true, sortOrder: 4 },

  // Toggleable apps (disabled by default)
  { appId: 'agents', name: 'AI Assistenten', icon: 'Bot', href: '/agents', category: 'apps', enabled: false, sortOrder: 10 },
  { appId: 'knowledge', name: 'Kennisbank', icon: 'BookOpen', href: '/knowledge', category: 'apps', enabled: false, sortOrder: 11 },
  { appId: 'projects', name: 'Projecten', icon: 'FolderKanban', href: '/projects', category: 'apps', enabled: false, sortOrder: 12 },
  { appId: 'routines', name: 'Automatische Taken', icon: 'Clock', href: '/routines', category: 'apps', enabled: false, sortOrder: 13 },
  { appId: 'crm', name: 'CRM', icon: 'Handshake', href: '/crm', category: 'apps', enabled: false, sortOrder: 14 },
  { appId: 'contacts', name: 'Contacten', icon: 'BookUser', href: '/contacts', category: 'apps', enabled: false, sortOrder: 15 },
  { appId: 'sales', name: 'Verkoop', icon: 'ShoppingCart', href: '/sales', category: 'apps', enabled: false, sortOrder: 16 },
  { appId: 'invoices', name: 'Facturen', icon: 'Receipt', href: '/invoices', category: 'apps', enabled: false, sortOrder: 17 },
  { appId: 'inventory', name: 'Voorraad', icon: 'Package', href: '/inventory', category: 'apps', enabled: false, sortOrder: 18 },
  { appId: 'calendar', name: 'Agenda', icon: 'CalendarDays', href: '/calendar', category: 'apps', enabled: false, sortOrder: 19 },
  { appId: 'employees', name: 'Medewerkers', icon: 'Users', href: '/employees', category: 'apps', enabled: false, sortOrder: 20 },
  { appId: 'email-marketing', name: 'E-mail Marketing', icon: 'Mail', href: '/email-marketing', category: 'apps', enabled: false, sortOrder: 21 },
  { appId: 'website', name: 'Website', icon: 'Globe', href: '/website', category: 'apps', enabled: false, sortOrder: 22 },
  { appId: 'manufacturing', name: 'Productie', icon: 'Factory', href: '/manufacturing', category: 'apps', enabled: false, sortOrder: 23 },
  { appId: 'pos', name: 'Kassa', icon: 'Monitor', href: '/pos', category: 'apps', enabled: false, sortOrder: 24 },
  { appId: 'fleet', name: 'Wagenpark', icon: 'Car', href: '/fleet', category: 'apps', enabled: false, sortOrder: 25 },
  { appId: 'modules', name: 'Modules', icon: 'Blocks', href: '/modules', category: 'apps', enabled: false, sortOrder: 26 },
  { appId: 'analytics', name: 'Analytics', icon: 'BarChart3', href: '/analytics', category: 'apps', enabled: false, sortOrder: 27 },
  { appId: 'issues', name: 'Issues', icon: 'List', href: '/issues', category: 'apps', enabled: false, sortOrder: 28 },
  { appId: 'activity', name: 'Activity', icon: 'Activity', href: '/activity', category: 'apps', enabled: false, sortOrder: 29 },
  { appId: 'costs', name: 'Costs', icon: 'Coins', href: '/costs', category: 'apps', enabled: false, sortOrder: 30 },
  { appId: 'org', name: 'Org Chart', icon: 'GitBranch', href: '/org', category: 'apps', enabled: false, sortOrder: 31 },
  { appId: 'skills', name: 'Skills', icon: 'BookOpen', href: '/skills', category: 'apps', enabled: false, sortOrder: 32 },
  { appId: 'execution-workspaces', name: 'Workspaces', icon: 'Terminal', href: '/execution-workspaces', category: 'apps', enabled: false, sortOrder: 33 },
  { appId: 'torus', name: 'Torus', icon: 'Sparkles', href: '/torus', category: 'apps', enabled: false, sortOrder: 34 },
  { appId: 'portrait-studio', name: 'Portret Studio', icon: 'Image', href: '/portrait-studio', category: 'apps', enabled: false, sortOrder: 35 },
];

/**
 * Ensures all app toggles exist in the database.
 * Idempotent: creates missing records, does NOT overwrite existing enabled/disabled state.
 */
export async function ensureAppToggles(): Promise<void> {
  for (const app of APP_DEFINITIONS) {
    await prisma.appToggle.upsert({
      where: { appId: app.appId },
      update: {
        // Only update metadata, never override enabled state
        name: app.name,
        icon: app.icon,
        href: app.href,
        category: app.category,
        sortOrder: app.sortOrder,
      },
      create: {
        appId: app.appId,
        name: app.name,
        icon: app.icon,
        href: app.href,
        category: app.category,
        enabled: app.enabled,
        sortOrder: app.sortOrder,
      },
    });
  }
}

export { APP_DEFINITIONS };
