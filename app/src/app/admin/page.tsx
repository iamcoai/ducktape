'use client';

import { useState, useRef, useCallback } from 'react';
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
  ExternalLink,
  Image as ImageIcon,
  Cpu,
  ClipboardList,
} from 'lucide-react';
import { AIProviderTab } from './ai-provider-tab';
import { useOnboardingStore } from '@/lib/stores/onboarding-store';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

type TabKey = 'client-setup' | 'branding' | 'users' | 'ai-provider' | 'audit';

interface ScrapedResult {
  companyName: string;
  logo: string;
  primaryColor: string;
  secondaryColor: string;
  articles: { title: string; url: string }[];
  services: string[];
  toneOfVoice: string;
}

interface UserRecord {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'USER';
  lastLogin: string;
}

/* ------------------------------------------------------------------ */
/*  Mock data                                                          */
/* ------------------------------------------------------------------ */

const mockUsers: UserRecord[] = [
  {
    id: '1',
    name: 'Alice Johnson',
    email: 'alice@solarif.io',
    role: 'ADMIN',
    lastLogin: '2026-03-30 09:14',
  },
  {
    id: '2',
    name: 'Bob Chen',
    email: 'bob@solarif.io',
    role: 'USER',
    lastLogin: '2026-03-29 17:22',
  },
  {
    id: '3',
    name: 'Carol Davis',
    email: 'carol@solarif.io',
    role: 'USER',
    lastLogin: '2026-03-28 11:45',
  },
  {
    id: '4',
    name: 'Dan Erikson',
    email: 'dan@solarif.io',
    role: 'USER',
    lastLogin: '2026-03-27 08:30',
  },
];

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
  const [url, setUrl] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<ScrapedResult | null>(null);

  const handleAnalyze = async () => {
    if (!url.trim()) return;
    setIsAnalyzing(true);
    setProgress(0);
    setResult(null);

    // Simulate progress
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 90) {
          clearInterval(interval);
          return 90;
        }
        return prev + 10;
      });
    }, 300);

    try {
      const res = await fetch('/api/admin/scrape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });

      if (res.ok) {
        const data = await res.json();
        setResult(data);
      } else {
        // Fallback mock data on failure
        setResult({
          companyName: 'Example Corp',
          logo: 'https://via.placeholder.com/120x40?text=Logo',
          primaryColor: '#0066FF',
          secondaryColor: '#1A1A2E',
          articles: [
            { title: 'Getting Started with AI', url: `${url}/blog/ai-intro` },
            { title: 'Our 2026 Roadmap', url: `${url}/blog/roadmap-2026` },
          ],
          services: [
            'AI Consulting',
            'Data Analytics',
            'Cloud Migration',
            'Custom Development',
          ],
          toneOfVoice:
            'Professional yet approachable. Uses clear, concise language with a focus on innovation and reliability.',
        });
      }
    } catch {
      // Use mock on network error
      setResult({
        companyName: 'Example Corp',
        logo: 'https://via.placeholder.com/120x40?text=Logo',
        primaryColor: '#0066FF',
        secondaryColor: '#1A1A2E',
        articles: [
          { title: 'Getting Started with AI', url: `${url}/blog/ai-intro` },
          { title: 'Our 2026 Roadmap', url: `${url}/blog/roadmap-2026` },
        ],
        services: [
          'AI Consulting',
          'Data Analytics',
          'Cloud Migration',
          'Custom Development',
        ],
        toneOfVoice:
          'Professional yet approachable. Uses clear, concise language with a focus on innovation and reliability.',
      });
    } finally {
      clearInterval(interval);
      setProgress(100);
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="flex flex-col gap-[1rem]">
      {/* URL Input */}
      <Card>
        <CardHeader>
          <CardTitle className="text-[1.125rem]">Website Analysis</CardTitle>
          <CardDescription>
            Enter a client website URL to automatically extract branding,
            content, and services.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-[1rem]">
          <div className="flex gap-[0.75rem]">
            <Input
              placeholder="https://example.com"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="flex-1"
            />
            <Button onClick={handleAnalyze} disabled={isAnalyzing || !url.trim()} variant="outline">
              {isAnalyzing ? (
                <>
                  <Loader2 className="mr-[0.5rem] h-[1rem] w-[1rem] animate-spin" />
                  Analyzing...
                </>
              ) : (
                'Quick Scan'
              )}
            </Button>
            <Button onClick={openOnboardingWizard} className="gap-[0.375rem]">
              <Cpu className="h-[1rem] w-[1rem]" />
              Deep Analyse
            </Button>
          </div>

          {/* Progress bar */}
          {isAnalyzing && (
            <div className="w-full rounded-full bg-muted h-[0.5rem] overflow-hidden">
              <div
                className="h-full rounded-full bg-primary transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          )}

          <p className="text-[0.75rem] text-muted-foreground">
            <strong>Quick Scan</strong>: Analyseer alleen de homepage. <strong>Deep Analyse</strong>: Crawl de hele website en importeer alles als knowledge base.
          </p>
        </CardContent>
      </Card>

      {/* Results */}
      {result && (
        <Card>
          <CardHeader>
            <CardTitle className="text-[1.125rem]">Extracted Data</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-[1.5rem]">
            {/* Logo + Name */}
            <div className="flex items-center gap-[1rem]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={result.logo}
                alt="Extracted logo"
                className="h-[2.5rem] rounded-[var(--radius)] border object-contain"
              />
              <div>
                <p className="text-[0.75rem] text-muted-foreground">
                  Company Name
                </p>
                <p className="text-[1rem] font-semibold">{result.companyName}</p>
              </div>
            </div>

            {/* Colors */}
            <div>
              <p className="mb-[0.5rem] text-[0.875rem] font-medium">
                Brand Colors
              </p>
              <div className="flex gap-[1rem]">
                <div className="flex items-center gap-[0.5rem]">
                  <span
                    className="inline-block h-[2rem] w-[2rem] rounded-[var(--radius)] border"
                    style={{ backgroundColor: result.primaryColor }}
                  />
                  <div>
                    <p className="text-[0.75rem] text-muted-foreground">
                      Primary
                    </p>
                    <p className="text-[0.8125rem] font-mono">
                      {result.primaryColor}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-[0.5rem]">
                  <span
                    className="inline-block h-[2rem] w-[2rem] rounded-[var(--radius)] border"
                    style={{ backgroundColor: result.secondaryColor }}
                  />
                  <div>
                    <p className="text-[0.75rem] text-muted-foreground">
                      Secondary
                    </p>
                    <p className="text-[0.8125rem] font-mono">
                      {result.secondaryColor}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Blog Articles */}
            <div>
              <p className="mb-[0.5rem] text-[0.875rem] font-medium">
                Blog Articles ({result.articles.length})
              </p>
              <div className="flex flex-col gap-[0.375rem]">
                {result.articles.map((article, i) => (
                  <a
                    key={i}
                    href={article.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-[0.5rem] text-[0.875rem] text-primary hover:underline"
                  >
                    <ExternalLink className="h-[0.75rem] w-[0.75rem] shrink-0" />
                    {article.title}
                  </a>
                ))}
              </div>
            </div>

            {/* Services */}
            <div>
              <p className="mb-[0.5rem] text-[0.875rem] font-medium">
                Services
              </p>
              <div className="flex flex-wrap gap-[0.5rem]">
                {result.services.map((service) => (
                  <Badge key={service} variant="secondary">
                    {service}
                  </Badge>
                ))}
              </div>
            </div>

            {/* Tone of Voice */}
            <div>
              <p className="mb-[0.5rem] text-[0.875rem] font-medium">
                Tone of Voice
              </p>
              <p className="text-[0.875rem] text-muted-foreground leading-relaxed">
                {result.toneOfVoice}
              </p>
            </div>

            {/* Apply button */}
            <Button className="self-start">Apply to Branding</Button>
          </CardContent>
        </Card>
      )}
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
  const logoInputRef = useRef<HTMLInputElement>(null);
  const faviconInputRef = useRef<HTMLInputElement>(null);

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

            <Button className="self-start">Save Branding</Button>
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
  const [users, setUsers] = useState<UserRecord[]>(mockUsers);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserRecord | null>(null);

  // Form state
  const [formName, setFormName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formRole, setFormRole] = useState<'ADMIN' | 'USER'>('USER');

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

  const handleSave = () => {
    if (editingUser) {
      setUsers((prev) =>
        prev.map((u) =>
          u.id === editingUser.id
            ? { ...u, name: formName, email: formEmail, role: formRole }
            : u
        )
      );
    } else {
      const newUser: UserRecord = {
        id: crypto.randomUUID(),
        name: formName,
        email: formEmail,
        role: formRole,
        lastLogin: 'Never',
      };
      setUsers((prev) => [...prev, newUser]);
    }
    setDialogOpen(false);
  };

  const handleDelete = (id: string) => {
    setUsers((prev) => prev.filter((u) => u.id !== id));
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
                          onClick={() => handleDelete(user.id)}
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
        </CardContent>
      </Card>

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

  useState(() => { fetchLogs(); });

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
