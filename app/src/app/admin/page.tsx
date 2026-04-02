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
} from 'lucide-react';
import { AIProviderTab } from './ai-provider-tab';
import { useOnboardingStore } from '@/lib/stores/onboarding-store';
import { OnboardingWizard } from '@/components/onboarding/OnboardingWizard';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

type TabKey = 'client-setup' | 'branding' | 'users' | 'ai-provider' | 'audit';


interface UserRecord {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'USER';
  lastLogin: string;
}

/* ------------------------------------------------------------------ */
/*  Inline Tabs                                                        */
/* ------------------------------------------------------------------ */

const tabs: { key: TabKey; label: string; icon: typeof Globe }[] = [
  { key: 'client-setup', label: 'Client Setup', icon: Globe },
  { key: 'branding', label: 'Branding', icon: Palette },
  { key: 'users', label: 'Users', icon: Users },
  { key: 'ai-provider', label: 'AI Provider', icon: Cpu },
  { key: 'audit', label: 'Audit Trail', icon: ClipboardList },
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
        <h1 className="text-[1.75rem] font-bold tracking-tight">Admin Panel</h1>
        <p className="text-[0.875rem] text-muted-foreground">
          Configure your workspace, branding, and manage users.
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
      {activeTab === 'audit' && <AuditTrailTab />}
    </div>
  );
}

/* ================================================================== */
/*  Client Setup Tab                                                   */
/* ================================================================== */

function ClientSetupTab() {
  const openOnboardingWizard = useOnboardingStore((s) => s.open);
  const setOnboardingUrl = useOnboardingStore((s) => s.setUrl);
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
          if (n.type === 'FILE') {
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
    if (!knowledgeStats?.scrapedUrl) return;
    setRefreshing(true);

    // Delete old scraped files first
    try {
      const res = await fetch('/api/knowledge/files');
      if (res.ok) {
        const tree = await res.json();
        // Find and delete all scraped root folders
        const walk = (nodes: Array<Record<string, unknown>>) => {
          for (const n of nodes) {
            if ((n.tags as string || '').includes('scraped') && !n.parentId) {
              // Delete this root folder (cascades)
              fetch(`/api/knowledge/files?id=${n.id}`, { method: 'DELETE' }).catch(() => {});
            }
          }
        };
        walk(tree);
      }
    } catch { /* continue anyway */ }

    // Wait a moment for deletes to complete
    await new Promise(r => setTimeout(r, 1000));

    // Open the wizard with the URL pre-filled
    setOnboardingUrl(knowledgeStats.scrapedUrl);
    openOnboardingWizard();
    setRefreshing(false);
  };

  const handleNewScrape = () => {
    openOnboardingWizard();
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
    ? new Date(knowledgeStats.scrapedAt).toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' })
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
                Refresh Knowledge Base{knowledgeStats.scrapedUrl ? ` (${new URL(knowledgeStats.scrapedUrl).hostname})` : ''}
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

      <OnboardingWizard />
    </div>
  );
}

/* ================================================================== */
/*  Branding Tab                                                       */
/* ================================================================== */

function BrandingTab() {
  const [companyName, setCompanyName] = useState('SOLARIF');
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
                    Drag and drop your logo here, or click to browse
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
            <CardTitle className="text-[1.125rem]">Brand Settings</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-[1rem]">
            <div>
              <label className="mb-[0.375rem] block text-[0.875rem] font-medium">
                Company Name
              </label>
              <Input
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
              />
            </div>

            <div className="grid gap-[1rem] sm:grid-cols-2">
              <div>
                <label className="mb-[0.375rem] block text-[0.875rem] font-medium">
                  Primary Color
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
                  Secondary Color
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
                    ? 'Click to change favicon'
                    : 'Upload favicon (32x32 recommended)'}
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
                placeholder="Describe the desired communication style (e.g., professional, casual, friendly, authoritative)..."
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
          <CardTitle className="text-[1.125rem]">Live Preview</CardTitle>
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
          lastLogin: u.updatedAt ? new Date(u.updatedAt as string).toLocaleString('nl-NL') : 'Never',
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
          <CardTitle className="text-[1.125rem]">User Management</CardTitle>
          <Button size="sm" onClick={openAddDialog}>
            <Plus className="mr-[0.375rem] h-[1rem] w-[1rem]" />
            Add User
          </Button>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center h-[8rem]">
              <Loader2 className="h-[1.5rem] w-[1.5rem] animate-spin text-muted-foreground" />
            </div>
          ) : users.length === 0 ? (
            <p className="text-center text-[0.875rem] text-muted-foreground py-[2rem]">
              Nog geen gebruikers. Klik op &quot;Add User&quot; om er een aan te maken.
            </p>
          ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[0.875rem]">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="pb-[0.75rem] pr-[1rem] font-medium">Name</th>
                  <th className="pb-[0.75rem] pr-[1rem] font-medium">Email</th>
                  <th className="pb-[0.75rem] pr-[1rem] font-medium">Role</th>
                  <th className="pb-[0.75rem] pr-[1rem] font-medium">
                    Last Login
                  </th>
                  <th className="pb-[0.75rem] font-medium text-right">
                    Actions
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
              {editingUser ? 'Edit User' : 'Add New User'}
            </DialogTitle>
            <DialogDescription>
              {editingUser
                ? 'Update the user details below.'
                : 'Fill in the details to create a new user.'}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-[1rem]">
            <div>
              <label className="mb-[0.375rem] block text-[0.875rem] font-medium">
                Name
              </label>
              <Input
                placeholder="Full name"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-[0.375rem] block text-[0.875rem] font-medium">
                Email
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
                Password
              </label>
              <Input
                type="password"
                placeholder={
                  editingUser ? 'Leave blank to keep current' : 'Password'
                }
                value={formPassword}
                onChange={(e) => setFormPassword(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-[0.375rem] block text-[0.875rem] font-medium">
                Role
              </label>
              <Select
                value={formRole}
                onValueChange={(v) => setFormRole(v as 'ADMIN' | 'USER')}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="USER">User</SelectItem>
                  <SelectItem value="ADMIN">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={!formName.trim() || !formEmail.trim()}
            >
              {editingUser ? 'Update' : 'Create'}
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
    user: { id: string; name: string | null; email: string };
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
          <CardTitle className="text-[1.125rem]">Document Audit Trail</CardTitle>
          <CardDescription>Track who accessed, edited, and discussed documents — when and where.</CardDescription>
        </CardHeader>
        <CardContent>
          {/* Filters */}
          <div className="flex flex-wrap gap-[0.5rem] mb-[1rem]">
            <Select value={filterAction} onValueChange={(v) => { setFilterAction(v === 'all' ? '' : v); setPage(1); }}>
              <SelectTrigger className="w-[10rem] h-[2rem] text-[0.8125rem]">
                <SelectValue placeholder="All actions" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All actions</SelectItem>
                <SelectItem value="VIEW">View</SelectItem>
                <SelectItem value="EDIT">Edit</SelectItem>
                <SelectItem value="TAG_IN_CHAT">Tagged in Chat</SelectItem>
                <SelectItem value="DISCUSS">Discussed</SelectItem>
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
              {loading ? <Loader2 className="h-[0.75rem] w-[0.75rem] animate-spin" /> : 'Search'}
            </Button>
          </div>

          {/* Results count */}
          <p className="text-[0.75rem] text-muted-foreground mb-[0.5rem]">{total} audit entries found</p>

          {/* Table */}
          <div className="border rounded-[var(--radius)] overflow-hidden">
            <table className="w-full text-[0.8125rem]">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="text-left px-[0.75rem] py-[0.5rem] font-medium">Date/Time</th>
                  <th className="text-left px-[0.75rem] py-[0.5rem] font-medium">User</th>
                  <th className="text-left px-[0.75rem] py-[0.5rem] font-medium">Action</th>
                  <th className="text-left px-[0.75rem] py-[0.5rem] font-medium">Document</th>
                  <th className="text-left px-[0.75rem] py-[0.5rem] font-medium">Source</th>
                  <th className="text-left px-[0.75rem] py-[0.5rem] font-medium">Session</th>
                </tr>
              </thead>
              <tbody>
                {logs.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-center py-[2rem] text-muted-foreground">
                      {loading ? 'Loading...' : 'No audit entries found'}
                    </td>
                  </tr>
                )}
                {logs.map((log) => (
                  <tr key={log.id} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="px-[0.75rem] py-[0.5rem] text-muted-foreground whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="px-[0.75rem] py-[0.5rem]">
                      {log.user.name || log.user.email}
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
                          View chat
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
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
              <span className="text-[0.75rem] text-muted-foreground">Page {page} of {Math.ceil(total / 25)}</span>
              <Button variant="outline" size="sm" disabled={page >= Math.ceil(total / 25)} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
