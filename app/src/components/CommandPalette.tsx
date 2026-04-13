'use client';

/**
 * Cmd+K Search Palette — global search across the entire platform.
 *
 * Pattern: Multica search-command.tsx.
 * Three tiers: Pages (static nav), Entities (API search), Actions (quick actions).
 *
 * Opens via Cmd+K (Mac) or Ctrl+K (Windows). Closes on Escape or selection.
 */
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  LayoutDashboard, MessageSquare, Inbox, Bot, BookOpen, FolderKanban,
  ClipboardList, Users, Contact, ShoppingCart, FileText, BarChart3,
  Settings, Shield, Search, Zap, Calendar, Truck, Factory, Store,
} from 'lucide-react';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@/components/ui/command';

// ── Static page navigation ──
const PAGES = [
  { name: 'Overzicht', path: '/', icon: LayoutDashboard, keywords: 'dashboard home' },
  { name: 'AI Chat', path: '/chat', icon: MessageSquare, keywords: 'chat gesprek team' },
  { name: 'Inbox', path: '/inbox', icon: Inbox, keywords: 'inbox goedkeuringen approvals' },
  { name: 'AI Assistenten', path: '/agents', icon: Bot, keywords: 'agents assistenten ai medewerkers' },
  { name: 'Kennisbank', path: '/knowledge', icon: BookOpen, keywords: 'kennis documenten wiki bestanden' },
  { name: 'Projecten', path: '/projects', icon: FolderKanban, keywords: 'projecten boards kanban taken' },
  { name: 'Automatische Taken', path: '/tasks', icon: ClipboardList, keywords: 'taken tasks automatisch agent' },
  { name: 'CRM', path: '/crm', icon: Users, keywords: 'crm leads deals pipeline sales' },
  { name: 'Contacten', path: '/contacts', icon: Contact, keywords: 'contacten klanten leveranciers bedrijven' },
  { name: 'Verkoop', path: '/sales', icon: ShoppingCart, keywords: 'verkoop orders sales offertes' },
  { name: 'Facturen', path: '/invoices', icon: FileText, keywords: 'facturen invoices betalingen' },
  { name: 'Medewerkers', path: '/employees', icon: Users, keywords: 'medewerkers personeel hr team' },
  { name: 'Kalender', path: '/calendar', icon: Calendar, keywords: 'kalender afspraken events' },
  { name: 'Voorraad', path: '/inventory', icon: Truck, keywords: 'voorraad inventaris magazijn' },
  { name: 'Analytics', path: '/analytics', icon: BarChart3, keywords: 'analytics statistieken gebruik' },
  { name: 'Instellingen', path: '/settings', icon: Settings, keywords: 'instellingen profiel account' },
  { name: 'Beheer', path: '/admin', icon: Shield, keywords: 'admin beheer gebruikers branding providers' },
];

// ── Search result types ──
interface SearchResult {
  id: string;
  type: 'project' | 'contact' | 'lead' | 'task' | 'document' | 'agent';
  title: string;
  subtitle?: string;
  path: string;
}

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const router = useRouter();

  // Cmd+K / Ctrl+K listener
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setOpen(prev => !prev);
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, []);

  // Debounced API search
  useEffect(() => {
    if (query.length < 2) { setResults([]); return; }

    const timeout = setTimeout(async () => {
      setSearching(true);
      try {
        const [projects, contacts, leads, docs] = await Promise.all([
          fetch(`/api/projects?search=${encodeURIComponent(query)}&limit=3`).then(r => r.ok ? r.json() : []).catch(() => []),
          fetch(`/api/contacts?search=${encodeURIComponent(query)}&limit=3`).then(r => r.ok ? r.json() : []).catch(() => []),
          fetch(`/api/crm?search=${encodeURIComponent(query)}&limit=3`).then(r => r.ok ? r.json() : []).catch(() => []),
          fetch(`/api/knowledge/search?q=${encodeURIComponent(query)}&limit=3`).then(r => r.ok ? r.json() : []).catch(() => []),
        ]);

        const merged: SearchResult[] = [
          ...(Array.isArray(projects) ? projects : projects?.projects || []).map((p: any) => ({
            id: p.id, type: 'project' as const, title: p.name, subtitle: p.status, path: `/projects/${p.id}`,
          })),
          ...(Array.isArray(contacts) ? contacts : contacts?.contacts || []).map((c: any) => ({
            id: c.id, type: 'contact' as const, title: c.name, subtitle: c.email, path: `/contacts/${c.id}`,
          })),
          ...(Array.isArray(leads) ? leads : leads?.leads || []).map((l: any) => ({
            id: l.id, type: 'lead' as const, title: l.name, subtitle: l.partnerName, path: `/crm/${l.id}`,
          })),
          ...(Array.isArray(docs) ? docs : []).map((d: any) => ({
            id: d.id, type: 'document' as const, title: d.name, subtitle: d.category, path: `/knowledge`,
          })),
        ];
        setResults(merged.slice(0, 8));
      } catch { setResults([]); }
      setSearching(false);
    }, 200);

    return () => clearTimeout(timeout);
  }, [query]);

  const navigate = useCallback((path: string) => {
    setOpen(false);
    setQuery('');
    router.push(path);
  }, [router]);

  const typeIcons: Record<string, typeof Search> = {
    project: FolderKanban,
    contact: Contact,
    lead: Users,
    task: ClipboardList,
    document: BookOpen,
    agent: Bot,
  };

  const typeLabels: Record<string, string> = {
    project: 'Project',
    contact: 'Contact',
    lead: 'Lead',
    task: 'Taak',
    document: 'Document',
    agent: 'Agent',
  };

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput
        placeholder="Zoek pagina's, projecten, contacten, documenten..."
        value={query}
        onValueChange={setQuery}
      />
      <CommandList>
        <CommandEmpty>
          {searching ? 'Zoeken...' : query.length < 2 ? 'Typ om te zoeken...' : 'Geen resultaten gevonden.'}
        </CommandEmpty>

        {/* Entity search results */}
        {results.length > 0 && (
          <CommandGroup heading="Resultaten">
            {results.map((r) => {
              const Icon = typeIcons[r.type] || Search;
              return (
                <CommandItem
                  key={r.id}
                  value={`${r.type}-${r.title}`}
                  onSelect={() => navigate(r.path)}
                  className="flex items-center gap-[0.5rem]"
                >
                  <Icon className="h-[0.875rem] w-[0.875rem] text-[#94A3B8] shrink-0" />
                  <div className="min-w-0">
                    <span className="text-[0.8125rem]">{r.title}</span>
                    {r.subtitle && <span className="text-[0.6875rem] text-[#94A3B8] ml-[0.375rem]">{r.subtitle}</span>}
                  </div>
                  <span className="ml-auto text-[0.5625rem] text-[#CBD5E1] uppercase tracking-[0.05em]">{typeLabels[r.type]}</span>
                </CommandItem>
              );
            })}
          </CommandGroup>
        )}

        {/* Static page navigation — always visible */}
        {results.length > 0 && <CommandSeparator />}
        <CommandGroup heading="Pagina's">
          {PAGES.map((page) => (
            <CommandItem
              key={page.path}
              value={`${page.name} ${page.keywords}`}
              onSelect={() => navigate(page.path)}
              className="flex items-center gap-[0.5rem]"
            >
              <page.icon className="h-[0.875rem] w-[0.875rem] text-[#94A3B8] shrink-0" />
              <span className="text-[0.8125rem]">{page.name}</span>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
