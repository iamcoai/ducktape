'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardDescription,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Globe,
  Palette,
  Users,
  Upload,
  Trash2,
  Pencil,
  Plus,
  Loader2,
  Image as ImageIcon,
  Cpu,
  ClipboardList,
  Check,
  RefreshCw,
  Link2,
  Puzzle,
  LayoutGrid,
  Bot,
  BookOpen,
  FolderKanban,
  Clock,
  Handshake,
  BookUser,
  ShoppingCart,
  Receipt,
  Package,
  CalendarDays,
  Mail,
  Factory,
  Monitor,
  Car,
  Blocks,
  BarChart3,
  LayoutDashboard,
  MessageSquare,
  Shield,
  Settings,
  type LucideIcon,
} from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { AIProviderTab } from './ai-provider-tab';
import { useRouter } from 'next/navigation';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

type TabKey = 'client-setup' | 'branding' | 'users' | 'ai-provider' | 'apps' | 'mcp' | 'plugins' | 'audit';


interface UserRecord {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'USER';
  lastLogin: string;
  employee: {
    id: string;
    name: string;
    status: string;
    departmentId: string | null;
    jobTitle: string | null;
  } | null;
}

/* ------------------------------------------------------------------ */
/*  Inline Tabs                                                        */
/* ------------------------------------------------------------------ */

const tabs: { key: TabKey; label: string; icon: typeof Globe }[] = [
  { key: 'client-setup', label: 'Configuratie', icon: Globe },
  { key: 'branding', label: 'Huisstijl', icon: Palette },
  { key: 'users', label: 'Gebruikers', icon: Users },
  { key: 'ai-provider', label: 'AI Providers', icon: Cpu },
  { key: 'apps', label: 'Apps', icon: LayoutGrid },
  { key: 'mcp', label: 'Externe Koppelingen', icon: Link2 },
  { key: 'plugins', label: 'Uitbreidingen', icon: Puzzle },
  { key: 'audit', label: 'Logboek', icon: ClipboardList },
];

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState<TabKey>('client-setup');

  return (
    <div className="flex flex-col gap-[1.5rem] p-[1.5rem] md:p-[2rem]">
      {/* Header */}
      <div>
        <h1 className="text-[1.75rem] font-bold tracking-tight">Beheerpaneel</h1>
        <p className="text-[0.875rem] text-muted-foreground">
          Configureer je werkruimte, huisstijl en beheer gebruikers.
        </p>
      </div>

      {/* Tab triggers */}
      <div className="flex gap-[0.25rem] rounded-[var(--radius)] border bg-muted p-[0.25rem]">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-[0.5rem] rounded-[calc(var(--radius)-0.125rem)] px-[1rem] py-[0.5rem] text-[0.875rem] font-medium transition-colors cursor-pointer ${
                activeTab === tab.key
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon className="h-[1rem] w-[1rem]" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      {activeTab === 'client-setup' && <ClientSetupTab />}
      {activeTab === 'branding' && <BrandingTab />}
      {activeTab === 'users' && <UsersTab />}
      {activeTab === 'ai-provider' && <AIProviderTab />}
      {activeTab === 'apps' && <AppsTab />}
      {activeTab === 'mcp' && <McpTab />}
      {activeTab === 'plugins' && <PluginsTab />}
      {activeTab === 'audit' && <AuditTrailTab />}
    </div>
  );
}

/* ================================================================== */
/*  Client Setup Tab                                                   */
/* ================================================================== */

function ClientSetupTab() {
  const router = useRouter();
  const [knowledgeStats, setKnowledgeStats] = useState<{
    totalFiles: number;
    totalFolders: number;
    scrapedUrl: string | null;
    scrapedAt: string | null;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Load existing knowledge base stats
  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch('/api/knowledge/files');
      if (!res.ok) return;
      const tree = await res.json();

      // Count files and folders, find scraped URL
      let totalFiles = 0;
      let totalFolders = 0;
      let scrapedUrl: string | null = null;
      let scrapedAt: string | null = null;

      const walk = (nodes: Array<Record<string, unknown>>) => {
        for (const n of nodes) {
          if (n.type === 'document' || n.type === 'FILE') {
            totalFiles++;
            // Check metadata for source URL
            if (!scrapedUrl && n.metadata) {
              try {
                const meta = JSON.parse(n.metadata as string);
                if (meta.sourceUrl) {
                  const u = new URL(meta.sourceUrl);
                  scrapedUrl = u.origin;
                  scrapedAt = meta.scrapedAt || null;
                }
              } catch { /* skip */ }
            }
          } else {
            totalFolders++;
          }
          if (Array.isArray(n.children)) walk(n.children as Array<Record<string, unknown>>);
        }
      };
      walk(tree);

      setKnowledgeStats({ totalFiles, totalFolders, scrapedUrl, scrapedAt });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchStats(); }, [fetchStats]);

  const handleRefresh = async () => {
    setRefreshing(true);
    router.push('/setup?step=scrape');
    setRefreshing(false);
  };

  const handleNewScrape = () => {
    router.push('/setup');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[10rem]">
        <Loader2 className="h-[1.5rem] w-[1.5rem] animate-spin text-muted-foreground" />
      </div>
    );
  }

  const hasKnowledge = knowledgeStats && knowledgeStats.totalFiles > 0;
  const scrapedDate = knowledgeStats?.scrapedAt
    ? new Date(knowledgeStats.scrapedAt).toLocaleDateString('nl-NL', { day: '2-digit', month: '2-digit', year: 'numeric' })
    : null;

  return (
    <div className="flex flex-col gap-[1rem]">
      <Card>
        <CardHeader>
          <CardTitle className="text-[1.125rem]">Knowledge Base</CardTitle>
          <CardDescription>
            Website scraping en knowledge base beheer voor dit platform.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-[1rem]">
          {hasKnowledge ? (
            <>
              {/* Already scraped — show status */}
              <div className="rounded-[var(--radius)] border border-green-200 bg-green-50 dark:bg-green-950/20 dark:border-green-800 p-[1rem]">
                <div className="flex items-center gap-[0.75rem]">
                  <div className="h-[2.5rem] w-[2.5rem] rounded-full bg-green-100 dark:bg-green-900 flex items-center justify-center">
                    <Check className="h-[1.25rem] w-[1.25rem] text-green-600" />
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-[0.875rem]">Knowledge Base actief</p>
                    <p className="text-[0.75rem] text-muted-foreground">
                      {knowledgeStats.totalFiles} documenten in {knowledgeStats.totalFolders} folders
                      {scrapedDate && ` · Gescraped op ${scrapedDate}`}
                    </p>
                    {knowledgeStats.scrapedUrl && (
                      <p className="text-[0.75rem] text-muted-foreground">
                        Bron: {knowledgeStats.scrapedUrl}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Refresh button with URL pre-filled */}
              <Button
                onClick={handleRefresh}
                disabled={refreshing}
                variant="outline"
                className="self-start gap-[0.375rem]"
              >
                {refreshing ? (
                  <Loader2 className="h-[1rem] w-[1rem] animate-spin" />
                ) : (
                  <RefreshCw className="h-[1rem] w-[1rem]" />
                )}
                Kennisbank Vernieuwen{knowledgeStats.scrapedUrl ? ` (${new URL(knowledgeStats.scrapedUrl).hostname})` : ''}
              </Button>

              <p className="text-[0.75rem] text-muted-foreground">
                Dit verwijdert de huidige gescrapete documenten en scraped de website opnieuw.
                Handmatig toegevoegde documenten blijven behouden.
              </p>
            </>
          ) : (
            <>
              {/* No knowledge base yet */}
              <div className="rounded-[var(--radius)] border bg-muted/30 p-[1rem] text-center">
                <p className="text-[0.875rem] text-muted-foreground mb-[0.75rem]">
                  Nog geen knowledge base. Scrape een website om automatisch alle bedrijfsinformatie te importeren.
                </p>
                <Button onClick={handleNewScrape} className="gap-[0.375rem]">
                  <Cpu className="h-[1rem] w-[1rem]" />
                  Start Website Deep Analyse
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

    </div>
  );
}

/* ================================================================== */
/*  Apps Tab                                                           */
/* ================================================================== */

const APPS_ICON_MAP: Record<string, LucideIcon> = {
  LayoutDashboard,
  MessageSquare,
  Bot,
  BookOpen,
  FolderKanban,
  Clock,
  Handshake,
  BookUser,
  ShoppingCart,
  Receipt,
  Package,
  CalendarDays,
  Users,
  Mail,
  Globe,
  Factory,
  Monitor,
  Car,
  Blocks,
  BarChart3,
  Shield,
  Settings,
  Image: ImageIcon,
};

interface AppToggleRecord {
  id: string;
  appId: string;
  name: string;
  icon: string;
  href: string;
  category: string;
  enabled: boolean;
  sortOrder: number;
}

function AppsTab() {
  const [apps, setApps] = useState<AppToggleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState<string | null>(null);

  const fetchApps = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/apps');
      if (res.ok) {
        const data = await res.json();
        setApps(data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchApps(); }, [fetchApps]);

  const handleToggle = async (appId: string, enabled: boolean) => {
    setToggling(appId);
    try {
      const res = await fetch('/api/admin/apps', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appId, enabled }),
      });
      if (res.ok) {
        setApps((prev) =>
          prev.map((a) => (a.appId === appId ? { ...a, enabled } : a))
        );
        window.dispatchEvent(new Event('app-toggles-changed'));
      }
    } finally {
      setToggling(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[10rem]">
        <Loader2 className="h-[1.5rem] w-[1.5rem] animate-spin text-muted-foreground" />
      </div>
    );
  }

  const coreApps = apps.filter((a) => a.category === 'core');
  const toggleableApps = apps.filter((a) => a.category === 'apps');

  return (
    <div className="flex flex-col gap-[1.5rem]">
      {/* Core apps */}
      <Card>
        <CardHeader>
          <CardTitle className="text-[1.125rem]">Vaste Apps</CardTitle>
          <CardDescription>
            Deze apps zijn altijd beschikbaar en kunnen niet uitgeschakeld worden.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[0.75rem]">
            {coreApps.map((app) => {
              const Icon = APPS_ICON_MAP[app.icon] || LayoutGrid;
              return (
                <div
                  key={app.appId}
                  className="flex items-center gap-[0.75rem] rounded-[var(--radius)] border bg-muted/30 p-[0.75rem] opacity-60"
                >
                  <div className="flex h-[2.25rem] w-[2.25rem] shrink-0 items-center justify-center rounded-[var(--radius)] bg-muted">
                    <Icon className="h-[1.125rem] w-[1.125rem] text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[0.875rem] font-medium truncate">{app.name}</p>
                    <p className="text-[0.75rem] text-muted-foreground">Altijd actief</p>
                  </div>
                  <Switch checked disabled className="opacity-50" />
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Toggleable apps */}
      <Card>
        <CardHeader>
          <CardTitle className="text-[1.125rem]">Actieve Apps</CardTitle>
          <CardDescription>
            Klik om aan of uit te zetten. Alleen ingeschakelde apps verschijnen in het menu.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[0.75rem]">
            {toggleableApps.map((app) => {
              const Icon = APPS_ICON_MAP[app.icon] || LayoutGrid;
              return (
                <div
                  key={app.appId}
                  className={`flex items-center gap-[0.75rem] rounded-[var(--radius)] border p-[0.75rem] transition-colors ${
                    app.enabled
                      ? 'border-primary/30 bg-primary/5'
                      : 'bg-muted/10'
                  }`}
                >
                  <div className={`flex h-[2.25rem] w-[2.25rem] shrink-0 items-center justify-center rounded-[var(--radius)] ${
                    app.enabled ? 'bg-primary/10' : 'bg-muted'
                  }`}>
                    <Icon className={`h-[1.125rem] w-[1.125rem] ${
                      app.enabled ? 'text-primary' : 'text-muted-foreground'
                    }`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[0.875rem] font-medium truncate">{app.name}</p>
                    <p className="text-[0.75rem] text-muted-foreground">
                      {app.enabled ? 'Ingeschakeld' : 'Uitgeschakeld'}
                    </p>
                  </div>
                  <Switch
                    checked={app.enabled}
                    disabled={toggling === app.appId}
                    onCheckedChange={(checked) => handleToggle(app.appId, checked)}
                  />
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

/* ================================================================== */
/*  Branding Tab                                                       */
/* ================================================================== */

function BrandingTab() {
  const [companyName, setCompanyName] = useState('COCREATORS');
  const [primaryColor, setPrimaryColor] = useState('#0066FF');
  const [secondaryColor, setSecondaryColor] = useState('#1A1A2E');
  const [toneOfVoice, setToneOfVoice] = useState('');
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [faviconPreview, setFaviconPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const faviconInputRef = useRef<HTMLInputElement>(null);

  // Load branding from DB
  useEffect(() => {
    fetch('/api/admin/branding')
      .then((r) => r.ok ? r.json() : null)
      .then((brand) => {
        if (!brand) return;
        if (brand.companyName) setCompanyName(brand.companyName);
        if (brand.primaryColor) setPrimaryColor(brand.primaryColor);
        if (brand.secondaryColor) setSecondaryColor(brand.secondaryColor);
        if (brand.toneOfVoice) setToneOfVoice(brand.toneOfVoice);
        if (brand.logo) setLogoPreview(brand.logo);
        if (brand.favicon) setFaviconPreview(brand.favicon);
      })
      .catch(() => {});
  }, []);

  const handleSaveBranding = async () => {
    setSaving(true);
    try {
      await fetch('/api/admin/branding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName,
          primaryColor,
          secondaryColor,
          toneOfVoice,
          logo: logoPreview,
          favicon: faviconPreview,
        }),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleFilePreview = useCallback(
    (
      e: React.ChangeEvent<HTMLInputElement>,
      setter: (url: string | null) => void
    ) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => setter(reader.result as string);
      reader.readAsDataURL(file);
    },
    []
  );

  const handleDrop = useCallback(
    (
      e: React.DragEvent<HTMLDivElement>,
      setter: (url: string | null) => void
    ) => {
      e.preventDefault();
      const file = e.dataTransfer.files[0];
      if (!file || !file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = () => setter(reader.result as string);
      reader.readAsDataURL(file);
    },
    []
  );

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  return (
    <div className="grid gap-[1rem] lg:grid-cols-3">
      {/* Branding form */}
      <div className="flex flex-col gap-[1rem] lg:col-span-2">
        {/* Logo Upload */}
        <Card>
          <CardHeader>
            <CardTitle className="text-[1.125rem]">Logo</CardTitle>
          </CardHeader>
          <CardContent>
            <div
              onClick={() => logoInputRef.current?.click()}
              onDrop={(e) => handleDrop(e, setLogoPreview)}
              onDragOver={handleDragOver}
              className="flex cursor-pointer flex-col items-center justify-center gap-[0.75rem] rounded-[var(--radius)] border-2 border-dashed border-muted-foreground/25 p-[2rem] transition-colors hover:border-muted-foreground/50"
            >
              {logoPreview ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={logoPreview}
                  alt="Logo preview"
                  className="max-h-[4rem] object-contain"
                />
              ) : (
                <>
                  <Upload className="h-[2rem] w-[2rem] text-muted-foreground" />
                  <p className="text-[0.875rem] text-muted-foreground">
                    Sleep je logo hierheen, of klik om te bladeren
                  </p>
                </>
              )}
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFilePreview(e, setLogoPreview)}
              />
            </div>
          </CardContent>
        </Card>

        {/* Company Name + Colors */}
        <Card>
          <CardHeader>
            <CardTitle className="text-[1.125rem]">Huisstijl Instellingen</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-[1rem]">
            <div>
              <label className="mb-[0.375rem] block text-[0.875rem] font-medium">
                Bedrijfsnaam
              </label>
              <Input
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
              />
            </div>

            <div className="grid gap-[1rem] sm:grid-cols-2">
              <div>
                <label className="mb-[0.375rem] block text-[0.875rem] font-medium">
                  Hoofdkleur
                </label>
                <div className="flex gap-[0.5rem]">
                  <Input
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="h-[2.5rem] w-[3rem] cursor-pointer p-[0.125rem]"
                  />
                  <Input
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="flex-1 font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="mb-[0.375rem] block text-[0.875rem] font-medium">
                  Secundaire Kleur
                </label>
                <div className="flex gap-[0.5rem]">
                  <Input
                    type="color"
                    value={secondaryColor}
                    onChange={(e) => setSecondaryColor(e.target.value)}
                    className="h-[2.5rem] w-[3rem] cursor-pointer p-[0.125rem]"
                  />
                  <Input
                    value={secondaryColor}
                    onChange={(e) => setSecondaryColor(e.target.value)}
                    className="flex-1 font-mono"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="mb-[0.375rem] block text-[0.875rem] font-medium">
                Favicon
              </label>
              <div
                onClick={() => faviconInputRef.current?.click()}
                onDrop={(e) => handleDrop(e, setFaviconPreview)}
                onDragOver={handleDragOver}
                className="flex cursor-pointer items-center gap-[0.75rem] rounded-[var(--radius)] border-2 border-dashed border-muted-foreground/25 p-[1rem] transition-colors hover:border-muted-foreground/50"
              >
                {faviconPreview ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={faviconPreview}
                    alt="Favicon preview"
                    className="h-[2rem] w-[2rem] object-contain"
                  />
                ) : (
                  <ImageIcon className="h-[1.5rem] w-[1.5rem] text-muted-foreground" />
                )}
                <p className="text-[0.875rem] text-muted-foreground">
                  {faviconPreview
                    ? 'Klik om favicon te wijzigen'
                    : 'Upload favicon (32x32 aanbevolen)'}
                </p>
                <input
                  ref={faviconInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleFilePreview(e, setFaviconPreview)}
                />
              </div>
            </div>

            <div>
              <label className="mb-[0.375rem] block text-[0.875rem] font-medium">
                Tone of Voice
              </label>
              <Textarea
                placeholder="Beschrijf de gewenste communicatiestijl (bijv. professioneel, informeel, vriendelijk, zakelijk)..."
                value={toneOfVoice}
                onChange={(e) => setToneOfVoice(e.target.value)}
                rows={4}
              />
            </div>

            <Button className="self-start" onClick={handleSaveBranding} disabled={saving}>
              {saving ? <Loader2 className="mr-[0.375rem] h-[1rem] w-[1rem] animate-spin" /> : null}
              Opslaan
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Live Preview */}
      <Card className="self-start">
        <CardHeader>
          <CardTitle className="text-[1.125rem]">Live Voorbeeld</CardTitle>
        </CardHeader>
        <CardContent>
          <div
            className="rounded-[var(--radius)] border p-[1.5rem]"
            style={{ backgroundColor: secondaryColor }}
          >
            {/* Header bar preview */}
            <div
              className="mb-[1rem] flex items-center gap-[0.75rem] rounded-[var(--radius)] p-[0.75rem]"
              style={{ backgroundColor: primaryColor }}
            >
              {logoPreview ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={logoPreview}
                  alt="Preview logo"
                  className="h-[1.5rem] object-contain brightness-0 invert"
                />
              ) : (
                <span className="text-[0.875rem] font-bold text-white">
                  {companyName || 'Company'}
                </span>
              )}
            </div>

            {/* Content preview */}
            <div className="rounded-[var(--radius)] bg-background p-[1rem]">
              <p
                className="mb-[0.5rem] text-[0.875rem] font-semibold"
                style={{ color: primaryColor }}
              >
                {companyName || 'Company Name'}
              </p>
              <div className="flex gap-[0.5rem]">
                <span
                  className="inline-block h-[1.5rem] rounded-[var(--radius)] px-[0.75rem] text-[0.75rem] leading-[1.5rem] text-white"
                  style={{ backgroundColor: primaryColor }}
                >
                  Primary
                </span>
                <span
                  className="inline-block h-[1.5rem] rounded-[var(--radius)] px-[0.75rem] text-[0.75rem] leading-[1.5rem] text-white"
                  style={{ backgroundColor: secondaryColor }}
                >
                  Secondary
                </span>
              </div>
              {toneOfVoice && (
                <p className="mt-[0.75rem] text-[0.75rem] text-muted-foreground italic">
                  &ldquo;{toneOfVoice.slice(0, 120)}
                  {toneOfVoice.length > 120 ? '...' : ''}&rdquo;
                </p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

/* ================================================================== */
/*  Users Tab                                                          */
/* ================================================================== */

function UsersTab() {
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserRecord | null>(null);
  const [deleteConfirmUser, setDeleteConfirmUser] = useState<UserRecord | null>(null);

  // Form state
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formRole, setFormRole] = useState<'ADMIN' | 'USER'>('USER');

  const fetchUsers = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/users');
      if (res.ok) {
        const data = await res.json();
        setUsers(data.map((u: Record<string, unknown>) => ({
          id: u.id,
          name: u.name || '',
          email: u.email,
          role: u.role,
          lastLogin: u.updatedAt ? new Date(u.updatedAt as string).toLocaleString('nl-NL') : 'Nooit',
          employee: (u.employee as UserRecord['employee']) ?? null,
        })));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const openAddDialog = () => {
    setEditingUser(null);
    setFormName('');
    setFormEmail('');
    setFormPassword('');
    setFormRole('USER');
    setDialogOpen(true);
  };

  const openEditDialog = (user: UserRecord) => {
    setEditingUser(user);
    setFormName(user.name);
    setFormEmail(user.email);
    setFormPassword('');
    setFormRole(user.role);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (editingUser) {
      await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingUser.id,
          name: formName,
          email: formEmail,
          role: formRole,
          ...(formPassword ? { password: formPassword } : {}),
        }),
      });
    } else {
      await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formName,
          email: formEmail,
          password: formPassword,
          role: formRole,
        }),
      });
    }
    setDialogOpen(false);
    await fetchUsers();
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/admin/users?id=${id}`, { method: 'DELETE' });
    setDeleteConfirmUser(null);
    await fetchUsers();
  };

  return (
    <div className="flex flex-col gap-[1rem]">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-[1.125rem]">Gebruikersbeheer</CardTitle>
          <Button size="sm" onClick={openAddDialog}>
            <Plus className="mr-[0.375rem] h-[1rem] w-[1rem]" />
            Nieuwe Gebruiker
          </Button>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center h-[8rem]">
              <Loader2 className="h-[1.5rem] w-[1.5rem] animate-spin text-muted-foreground" />
            </div>
          ) : users.length === 0 ? (
            <p className="text-center text-[0.875rem] text-muted-foreground py-[2rem]">
              Nog geen gebruikers. Klik op &quot;Nieuwe Gebruiker&quot; om er een aan te maken.
            </p>
          ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[0.875rem]">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="pb-[0.75rem] pr-[1rem] font-medium">Naam</th>
                  <th className="pb-[0.75rem] pr-[1rem] font-medium">E-mail</th>
                  <th className="pb-[0.75rem] pr-[1rem] font-medium">Rol</th>
                  <th className="pb-[0.75rem] pr-[1rem] font-medium">Medewerker</th>
                  <th className="pb-[0.75rem] pr-[1rem] font-medium">
                    Laatste Login
                  </th>
                  <th className="pb-[0.75rem] font-medium text-right">
                    Acties
                  </th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr
                    key={user.id}
                    className="border-b last:border-0 hover:bg-muted/50 transition-colors"
                  >
                    <td className="py-[0.75rem] pr-[1rem] font-medium">
                      {user.name}
                    </td>
                    <td className="py-[0.75rem] pr-[1rem] text-muted-foreground">
                      {user.email}
                    </td>
                    <td className="py-[0.75rem] pr-[1rem]">
                      <Badge
                        variant={
                          user.role === 'ADMIN' ? 'default' : 'secondary'
                        }
                      >
                        {user.role}
                      </Badge>
                    </td>
                    <td className="py-[0.75rem] pr-[1rem]">
                      {user.employee ? (
                        <div className="flex flex-col gap-[0.125rem]">
                          <span className="font-medium">{user.employee.name}</span>
                          <span className="text-[0.75rem] text-muted-foreground">
                            {user.employee.jobTitle || 'Interne medewerker'} · {user.employee.status}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[0.75rem] text-amber-600">Nog niet gekoppeld</span>
                      )}
                    </td>
                    <td className="py-[0.75rem] pr-[1rem] text-muted-foreground tabular-nums">
                      {user.lastLogin}
                    </td>
                    <td className="py-[0.75rem] text-right">
                      <div className="flex justify-end gap-[0.375rem]">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditDialog(user)}
                        >
                          <Pencil className="h-[1rem] w-[1rem]" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteConfirmUser(user)}
                        >
                          <Trash2 className="h-[1rem] w-[1rem] text-destructive" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}
        </CardContent>
      </Card>

      {/* Delete confirmation */}
      <Dialog open={!!deleteConfirmUser} onOpenChange={(o) => { if (!o) setDeleteConfirmUser(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Gebruiker verwijderen?</DialogTitle>
            <DialogDescription>
              Weet je zeker dat je <strong>{deleteConfirmUser?.name || deleteConfirmUser?.email}</strong> wilt verwijderen?
              Dit kan niet ongedaan worden gemaakt.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirmUser(null)}>Annuleren</Button>
            <Button variant="destructive" onClick={() => deleteConfirmUser && handleDelete(deleteConfirmUser.id)}>
              Verwijderen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add / Edit User Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingUser ? 'Gebruiker Bewerken' : 'Nieuwe Gebruiker'}
            </DialogTitle>
            <DialogDescription>
              {editingUser
                ? 'Pas de gegevens van deze gebruiker aan.'
                : 'Vul de gegevens in om een nieuwe gebruiker aan te maken.'}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-[1rem]">
            <div>
              <label className="mb-[0.375rem] block text-[0.875rem] font-medium">
                Naam
              </label>
              <Input
                placeholder="Volledige naam"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-[0.375rem] block text-[0.875rem] font-medium">
                E-mail
              </label>
              <Input
                type="email"
                placeholder="user@example.com"
                value={formEmail}
                onChange={(e) => setFormEmail(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-[0.375rem] block text-[0.875rem] font-medium">
                Wachtwoord
              </label>
              <Input
                type="password"
                placeholder={
                  editingUser ? 'Laat leeg om huidig wachtwoord te behouden' : 'Wachtwoord'
                }
                value={formPassword}
                onChange={(e) => setFormPassword(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-[0.375rem] block text-[0.875rem] font-medium">
                Rol
              </label>
              <Select
                value={formRole}
                onValueChange={(v) => setFormRole(v as 'ADMIN' | 'USER')}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="USER">Gebruiker</SelectItem>
                  <SelectItem value="ADMIN">Beheerder</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Annuleren
            </Button>
            <Button
              onClick={handleSave}
              disabled={!formName.trim() || !formEmail.trim()}
            >
              {editingUser ? 'Opslaan' : 'Aanmaken'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ================================================================== */
/*  Externe Koppelingen Tab (MCP)                                      */
/* ================================================================== */

interface McpServerRecord {
  id: string;
  name: string;
  transport: string;
  command: string | null;
  args: string;
  env: string;
  url: string | null;
  headers: string;
  isEnabled: boolean;
  createdAt: string;
}

function McpTab() {
  const [servers, setServers] = useState<McpServerRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [editing, setEditing] = useState<McpServerRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: '',
    transport: 'stdio' as 'stdio' | 'sse' | 'http' | 'ws',
    command: '',
    args: '',
    env: '',
    url: '',
    isEnabled: true,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/mcp');
      if (res.ok) setServers(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  function openAdd() {
    setEditing(null);
    setForm({ name: '', transport: 'stdio', command: '', args: '', env: '', url: '', isEnabled: true });
    setShowDialog(true);
  }

  function openEdit(s: McpServerRecord) {
    setEditing(s);
    const args = JSON.parse(s.args || '[]') as string[];
    const env = JSON.parse(s.env || '{}') as Record<string, string>;
    setForm({
      name: s.name,
      transport: s.transport as 'stdio' | 'sse' | 'http' | 'ws',
      command: s.command ?? '',
      args: args.join(' '),
      env: Object.entries(env).map(([k, v]) => `${k}=${v}`).join('\n'),
      url: s.url ?? '',
      isEnabled: s.isEnabled,
    });
    setShowDialog(true);
  }

  async function handleSave() {
    setSaving(true);
    try {
      const args = form.args.trim() ? form.args.trim().split(/\s+/) : [];
      const envObj: Record<string, string> = {};
      for (const line of form.env.split('\n')) {
        const eq = line.indexOf('=');
        if (eq > 0) envObj[line.slice(0, eq)] = line.slice(eq + 1);
      }
      const body = {
        name: form.name,
        transport: form.transport,
        command: form.transport === 'stdio' ? form.command : undefined,
        args,
        env: envObj,
        url: form.transport !== 'stdio' ? form.url : undefined,
        isEnabled: form.isEnabled,
      };

      const url = editing ? `/api/admin/mcp/${editing.id}` : '/api/admin/mcp';
      const method = editing ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (res.ok) {
        setShowDialog(false);
        await load();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Weet je zeker dat je deze server wilt verwijderen?')) return;
    setDeleting(id);
    try {
      await fetch(`/api/admin/mcp/${id}`, { method: 'DELETE' });
      await load();
    } finally {
      setDeleting(null);
    }
  }

  async function handleToggle(server: McpServerRecord) {
    await fetch(`/api/admin/mcp/${server.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isEnabled: !server.isEnabled }),
    });
    await load();
  }

  return (
    <div className="flex flex-col gap-[1.5rem]">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-[0.5rem]">
                <Link2 className="h-[1.25rem] w-[1.25rem]" />
                Externe Koppelingen
              </CardTitle>
              <CardDescription>
                Koppel externe tools via MCP (Model Context Protocol). De AI assistent kan deze tools gebruiken.
              </CardDescription>
            </div>
            <Button onClick={openAdd} size="sm" className="gap-[0.375rem]">
              <Plus className="h-[1rem] w-[1rem]" />
              Toevoegen
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-[2rem]">
              <Loader2 className="h-[1.5rem] w-[1.5rem] animate-spin text-muted-foreground" />
            </div>
          ) : servers.length === 0 ? (
            <div className="rounded-[var(--radius)] border border-dashed p-[2rem] text-center text-muted-foreground text-[0.875rem]">
              Nog geen externe koppelingen. Klik op &ldquo;Toevoegen&rdquo; om er een aan te maken.
            </div>
          ) : (
            <div className="flex flex-col gap-[0.75rem]">
              {servers.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center gap-[1rem] rounded-[var(--radius)] border p-[1rem]"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-[0.5rem]">
                      <span className="font-medium text-[0.9375rem]">{s.name}</span>
                      <Badge variant={s.isEnabled ? 'default' : 'secondary'} className="text-[0.75rem]">
                        {s.isEnabled ? 'actief' : 'uitgeschakeld'}
                      </Badge>
                      <Badge variant="outline" className="text-[0.75rem]">
                        {s.transport}
                      </Badge>
                    </div>
                    <p className="text-[0.8125rem] text-muted-foreground mt-[0.125rem] font-mono truncate">
                      {s.transport === 'stdio' ? s.command : s.url}
                    </p>
                  </div>
                  <div className="flex items-center gap-[0.5rem] shrink-0">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleToggle(s)}
                      title={s.isEnabled ? 'Uitschakelen' : 'Inschakelen'}
                    >
                      <Check className={`h-[1rem] w-[1rem] ${s.isEnabled ? 'text-green-500' : 'text-muted-foreground'}`} />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => openEdit(s)}>
                      <Pencil className="h-[1rem] w-[1rem]" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(s.id)}
                      disabled={deleting === s.id}
                    >
                      {deleting === s.id
                        ? <Loader2 className="h-[1rem] w-[1rem] animate-spin" />
                        : <Trash2 className="h-[1rem] w-[1rem] text-destructive" />
                      }
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Server bewerken' : 'Nieuwe koppeling toevoegen'}</DialogTitle>
            <DialogDescription>
              Configureer een MCP server om externe tools beschikbaar te maken voor de AI assistent.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-[1rem] py-[0.5rem]">
            <div className="flex flex-col gap-[0.375rem]">
              <label className="text-[0.875rem] font-medium">Naam</label>
              <Input
                placeholder="bijv. playwright, database-tools"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="flex flex-col gap-[0.375rem]">
              <label className="text-[0.875rem] font-medium">Transport</label>
              <Select
                value={form.transport}
                onValueChange={(v) => setForm((f) => ({ ...f, transport: v as typeof f.transport }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="stdio">stdio (lokaal proces)</SelectItem>
                  <SelectItem value="sse">SSE (server-sent events)</SelectItem>
                  <SelectItem value="http">HTTP</SelectItem>
                  <SelectItem value="ws">WebSocket</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {form.transport === 'stdio' ? (
              <>
                <div className="flex flex-col gap-[0.375rem]">
                  <label className="text-[0.875rem] font-medium">Command</label>
                  <Input
                    placeholder="bijv. npx, uvx, python"
                    value={form.command}
                    onChange={(e) => setForm((f) => ({ ...f, command: e.target.value }))}
                  />
                </div>
                <div className="flex flex-col gap-[0.375rem]">
                  <label className="text-[0.875rem] font-medium">Argumenten (spatie-gescheiden)</label>
                  <Input
                    placeholder="bijv. @playwright/mcp@latest"
                    value={form.args}
                    onChange={(e) => setForm((f) => ({ ...f, args: e.target.value }))}
                  />
                </div>
                <div className="flex flex-col gap-[0.375rem]">
                  <label className="text-[0.875rem] font-medium">Omgevingsvariabelen (KEY=value per regel)</label>
                  <Textarea
                    placeholder={'API_KEY=geheim\nDEBUG=1'}
                    value={form.env}
                    onChange={(e) => setForm((f) => ({ ...f, env: e.target.value }))}
                    rows={3}
                  />
                </div>
              </>
            ) : (
              <div className="flex flex-col gap-[0.375rem]">
                <label className="text-[0.875rem] font-medium">URL</label>
                <Input
                  placeholder="https://mcp.example.com/sse"
                  value={form.url}
                  onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))}
                />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialog(false)}>Annuleren</Button>
            <Button onClick={handleSave} disabled={saving || !form.name}>
              {saving ? <Loader2 className="h-[1rem] w-[1rem] animate-spin mr-[0.5rem]" /> : null}
              {editing ? 'Opslaan' : 'Toevoegen'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ================================================================== */
/*  Audit Trail Tab                                                    */
/* ================================================================== */

function AuditTrailTab() {
  const [logs, setLogs] = useState<{
    id: string;
    action: string;
    source: string;
    sessionId: string | null;
    details: string | null;
    createdAt: string;
    user: {
      id: string;
      name: string | null;
      email: string;
      employee?: {
        id: string;
        name: string;
        jobTitle: string | null;
        status: string;
      } | null;
    };
    knowledgeFile: { id: string; name: string; path: string };
  }[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [filterAction, setFilterAction] = useState('');
  const [filterFrom, setFilterFrom] = useState('');
  const [filterTo, setFilterTo] = useState('');

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', '25');
      if (filterAction) params.set('action', filterAction);
      if (filterFrom) params.set('from', filterFrom);
      if (filterTo) params.set('to', filterTo);

      const res = await fetch(`/api/admin/audit-log?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setLogs(data.logs);
        setTotal(data.total);
      }
    } catch {
      // error
    } finally {
      setLoading(false);
    }
  }, [page, filterAction, filterFrom, filterTo]);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);

  const actionColors: Record<string, string> = {
    VIEW: 'bg-blue-500/15 text-blue-500',
    EDIT: 'bg-amber-500/15 text-amber-500',
    TAG_IN_CHAT: 'bg-purple-500/15 text-purple-500',
    DISCUSS: 'bg-green-500/15 text-green-500',
  };

  return (
    <div className="flex flex-col gap-[1rem]">
      <Card>
        <CardHeader>
          <CardTitle className="text-[1.125rem]">Document Logboek</CardTitle>
          <CardDescription>Bekijk wie documenten heeft geopend, bewerkt en besproken -- wanneer en waar.</CardDescription>
        </CardHeader>
        <CardContent>
          {/* Filters */}
          <div className="flex flex-wrap gap-[0.5rem] mb-[1rem]">
            <Select value={filterAction} onValueChange={(v) => { setFilterAction(v === 'all' ? '' : v); setPage(1); }}>
              <SelectTrigger className="w-[10rem] h-[2rem] text-[0.8125rem]">
                <SelectValue placeholder="Alle acties" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Alle acties</SelectItem>
                <SelectItem value="VIEW">Bekeken</SelectItem>
                <SelectItem value="EDIT">Bewerkt</SelectItem>
                <SelectItem value="TAG_IN_CHAT">Getagd in Chat</SelectItem>
                <SelectItem value="DISCUSS">Besproken</SelectItem>
              </SelectContent>
            </Select>
            <Input
              type="date"
              value={filterFrom}
              onChange={(e) => { setFilterFrom(e.target.value); setPage(1); }}
              className="w-[10rem] h-[2rem] text-[0.8125rem]"
              placeholder="From"
            />
            <Input
              type="date"
              value={filterTo}
              onChange={(e) => { setFilterTo(e.target.value); setPage(1); }}
              className="w-[10rem] h-[2rem] text-[0.8125rem]"
              placeholder="To"
            />
            <Button size="sm" variant="outline" onClick={fetchLogs} className="h-[2rem]">
              {loading ? <Loader2 className="h-[0.75rem] w-[0.75rem] animate-spin" /> : 'Zoeken'}
            </Button>
          </div>

          {/* Results count */}
          <p className="text-[0.75rem] text-muted-foreground mb-[0.5rem]">{total} logboek items gevonden</p>

          {/* Table */}
          <div className="border rounded-[var(--radius)] overflow-hidden">
            <table className="w-full text-[0.8125rem]">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="text-left px-[0.75rem] py-[0.5rem] font-medium">Datum/Tijd</th>
                  <th className="text-left px-[0.75rem] py-[0.5rem] font-medium">Gebruiker</th>
                  <th className="text-left px-[0.75rem] py-[0.5rem] font-medium">Actie</th>
                  <th className="text-left px-[0.75rem] py-[0.5rem] font-medium">Document</th>
                  <th className="text-left px-[0.75rem] py-[0.5rem] font-medium">Bron</th>
                  <th className="text-left px-[0.75rem] py-[0.5rem] font-medium">Sessie</th>
                </tr>
              </thead>
              <tbody>
                {logs.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-center py-[2rem] text-muted-foreground">
                      {loading ? 'Laden...' : 'Geen logboek items gevonden'}
                    </td>
                  </tr>
                )}
                {logs.map((log) => (
                  <tr key={log.id} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-[0.75rem] py-[0.5rem] text-muted-foreground whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="px-[0.75rem] py-[0.5rem]">
                      <div className="flex flex-col">
                        <span>{log.user.employee?.name || log.user.name || log.user.email}</span>
                        {log.user.employee?.jobTitle && (
                          <span className="text-[0.6875rem] text-muted-foreground">
                            {log.user.employee.jobTitle}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-[0.75rem] py-[0.5rem]">
                      <span className={`inline-flex px-[0.375rem] py-[0.0625rem] rounded text-[0.6875rem] font-medium ${actionColors[log.action] || ''}`}>
                        {log.action}
                      </span>
                    </td>
                    <td className="px-[0.75rem] py-[0.5rem] font-medium">
                      {log.knowledgeFile.name}
                    </td>
                    <td className="px-[0.75rem] py-[0.5rem]">
                      <Badge variant="outline" className="text-[0.625rem]">{log.source}</Badge>
                    </td>
                    <td className="px-[0.75rem] py-[0.5rem]">
                      {log.sessionId ? (
                        <a href={`/chat/${log.sessionId}`} className="text-primary hover:underline text-[0.75rem]">
                          Bekijk chat
                        </a>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {total > 25 && (
            <div className="flex items-center justify-between mt-[0.75rem]">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Vorige</Button>
              <span className="text-[0.75rem] text-muted-foreground">Pagina {page} van {Math.ceil(total / 25)}</span>
              <Button variant="outline" size="sm" disabled={page >= Math.ceil(total / 25)} onClick={() => setPage((p) => p + 1)}>Volgende</Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/* ================================================================== */
/*  Plugins Tab — Uitbreidingen                                        */
/*  Ported from claw-code-main plugin ecosystem (manifest/lifecycle)  */
/* ================================================================== */

interface PluginRecord {
  id: string;
  name: string;
  version: string;
  description: string;
  kind: string;
  source: string;
  manifest: string;
  enabled: boolean;
  createdAt: string;
}

function PluginsTab() {
  const [plugins, setPlugins] = useState<PluginRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [editing, setEditing] = useState<PluginRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: '',
    version: '1.0.0',
    description: '',
    kind: 'external' as 'builtin' | 'bundled' | 'external',
    source: '',
    manifest: '',
    enabled: false,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/plugins');
      if (res.ok) setPlugins(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  function openAdd() {
    setEditing(null);
    setForm({ name: '', version: '1.0.0', description: '', kind: 'external', source: '', manifest: '', enabled: false });
    setShowDialog(true);
  }

  function openEdit(p: PluginRecord) {
    setEditing(p);
    setForm({
      name: p.name,
      version: p.version,
      description: p.description,
      kind: p.kind as 'builtin' | 'bundled' | 'external',
      source: p.source,
      manifest: p.manifest,
      enabled: p.enabled,
    });
    setShowDialog(true);
  }

  async function handleSave() {
    setSaving(true);
    try {
      const body = {
        name: form.name,
        version: form.version,
        description: form.description,
        kind: form.kind,
        source: form.source,
        manifest: form.manifest || undefined,
        enabled: form.enabled,
      };

      const url = editing ? `/api/admin/plugins/${editing.id}` : '/api/admin/plugins';
      const method = editing ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (res.ok) {
        setShowDialog(false);
        await load();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Weet je zeker dat je deze plugin wilt verwijderen?')) return;
    setDeleting(id);
    try {
      await fetch(`/api/admin/plugins/${id}`, { method: 'DELETE' });
      await load();
    } finally {
      setDeleting(null);
    }
  }

  async function handleToggle(plugin: PluginRecord) {
    await fetch(`/api/admin/plugins/${plugin.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: !plugin.enabled }),
    });
    await load();
  }

  const kindLabel: Record<string, string> = {
    builtin: 'ingebouwd',
    bundled: 'meegeleverd',
    external: 'extern',
  };

  return (
    <div className="flex flex-col gap-[1.5rem]">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-[0.5rem]">
                <Puzzle className="h-[1.25rem] w-[1.25rem]" />
                Uitbreidingen
              </CardTitle>
              <CardDescription>
                Installeer plugins om extra tools, commands en hook-scripts toe te voegen aan de AI assistent.
              </CardDescription>
            </div>
            <Button onClick={openAdd} size="sm" className="gap-[0.375rem]">
              <Plus className="h-[1rem] w-[1rem]" />
              Installeren
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-[2rem]">
              <Loader2 className="h-[1.5rem] w-[1.5rem] animate-spin text-muted-foreground" />
            </div>
          ) : plugins.length === 0 ? (
            <div className="rounded-[var(--radius)] border border-dashed p-[2rem] text-center text-muted-foreground text-[0.875rem]">
              Nog geen plugins geïnstalleerd. Klik op &ldquo;Installeren&rdquo; om er een toe te voegen.
            </div>
          ) : (
            <div className="flex flex-col gap-[0.75rem]">
              {plugins.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center gap-[1rem] rounded-[var(--radius)] border p-[1rem]"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-[0.5rem]">
                      <span className="font-medium text-[0.9375rem]">{p.name}</span>
                      <Badge variant="outline" className="text-[0.75rem]">
                        v{p.version}
                      </Badge>
                      <Badge variant={p.enabled ? 'default' : 'secondary'} className="text-[0.75rem]">
                        {p.enabled ? 'actief' : 'uitgeschakeld'}
                      </Badge>
                      <Badge variant="outline" className="text-[0.75rem]">
                        {kindLabel[p.kind] ?? p.kind}
                      </Badge>
                    </div>
                    <p className="text-[0.8125rem] text-muted-foreground mt-[0.125rem] truncate">
                      {p.description}
                    </p>
                    {p.source && (
                      <p className="text-[0.75rem] text-muted-foreground font-mono mt-[0.125rem] truncate">
                        {p.source}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-[0.5rem] shrink-0">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleToggle(p)}
                      title={p.enabled ? 'Uitschakelen' : 'Inschakelen'}
                    >
                      <Check className={`h-[1rem] w-[1rem] ${p.enabled ? 'text-green-500' : 'text-muted-foreground'}`} />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => openEdit(p)}>
                      <Pencil className="h-[1rem] w-[1rem]" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(p.id)}
                      disabled={deleting === p.id}
                    >
                      {deleting === p.id
                        ? <Loader2 className="h-[1rem] w-[1rem] animate-spin" />
                        : <Trash2 className="h-[1rem] w-[1rem] text-destructive" />
                      }
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Install / Edit dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Plugin bewerken' : 'Plugin installeren'}</DialogTitle>
            <DialogDescription>
              {editing
                ? 'Pas de plugin instellingen aan.'
                : 'Voeg een nieuwe plugin toe aan de AI assistent. Plugins kunnen extra tools en hook-scripts bieden.'}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-[1rem] py-[0.5rem]">
            <div className="flex flex-col gap-[0.375rem]">
              <label className="text-[0.875rem] font-medium">Naam</label>
              <Input
                placeholder="bijv. mijn-plugin"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="flex gap-[0.75rem]">
              <div className="flex flex-col gap-[0.375rem] flex-1">
                <label className="text-[0.875rem] font-medium">Versie</label>
                <Input
                  placeholder="1.0.0"
                  value={form.version}
                  onChange={(e) => setForm((f) => ({ ...f, version: e.target.value }))}
                />
              </div>
              <div className="flex flex-col gap-[0.375rem] flex-1">
                <label className="text-[0.875rem] font-medium">Type</label>
                <Select
                  value={form.kind}
                  onValueChange={(v) => setForm((f) => ({ ...f, kind: v as typeof f.kind }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="external">Extern</SelectItem>
                    <SelectItem value="bundled">Meegeleverd</SelectItem>
                    <SelectItem value="builtin">Ingebouwd</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex flex-col gap-[0.375rem]">
              <label className="text-[0.875rem] font-medium">Beschrijving</label>
              <Input
                placeholder="Wat doet deze plugin?"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>
            <div className="flex flex-col gap-[0.375rem]">
              <label className="text-[0.875rem] font-medium">Bron (pad of URL)</label>
              <Input
                placeholder="bijv. /pad/naar/plugin of https://github.com/..."
                value={form.source}
                onChange={(e) => setForm((f) => ({ ...f, source: e.target.value }))}
              />
            </div>
            <div className="flex flex-col gap-[0.375rem]">
              <label className="text-[0.875rem] font-medium">Manifest JSON (optioneel)</label>
              <Textarea
                placeholder={'{\n  "name": "mijn-plugin",\n  "version": "1.0.0",\n  "description": "...",\n  "hooks": { "PreToolUse": ["./hooks/pre.sh"] }\n}'}
                value={form.manifest}
                onChange={(e) => setForm((f) => ({ ...f, manifest: e.target.value }))}
                className="font-mono text-[0.8125rem] min-h-[8rem]"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialog(false)}>
              Annuleren
            </Button>
            <Button
              onClick={handleSave}
              disabled={saving || !form.name || !form.version || !form.description}
            >
              {saving ? <Loader2 className="mr-[0.375rem] h-[1rem] w-[1rem] animate-spin" /> : null}
              {editing ? 'Opslaan' : 'Installeren'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
