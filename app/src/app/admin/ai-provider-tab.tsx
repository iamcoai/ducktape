'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardDescription,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Wifi,
  WifiOff,
  Key,
  Loader2,
  Check,
  X,
  Search,
  Shield,
  BarChart3,
  Settings2,
  Users,
  Download,
  DollarSign,
  Zap,
  Clock,
  Activity,
  AlertTriangle,
  Eye,
  EyeOff,
  RefreshCw,
  Plus,
  ArrowLeft,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { getAllProviders, getProvidersByGroup, validateApiKey } from '@/lib/providers/registry';
import type { ProviderGroup } from '@/lib/providers/types';

/* ------------------------------------------------------------------ */
/*  Sub-tab types                                                      */
/* ------------------------------------------------------------------ */

type SubTab = 'direct-providers' | 'connection' | 'models' | 'routing' | 'usage' | 'guardrails' | 'user-access';

const subTabs: { key: SubTab; label: string; icon: typeof Wifi }[] = [
  { key: 'direct-providers', label: 'Direct Providers', icon: Shield },
  { key: 'connection', label: 'Connection', icon: Wifi },
  { key: 'models', label: 'Models', icon: Settings2 },
  { key: 'routing', label: 'Routing', icon: Zap },
  { key: 'usage', label: 'Usage', icon: BarChart3 },
  { key: 'guardrails', label: 'Guardrails', icon: Shield },
  { key: 'user-access', label: 'User Access', icon: Users },
];

/* ------------------------------------------------------------------ */
/*  Main AI Provider Tab                                               */
/* ------------------------------------------------------------------ */

export function AIProviderTab() {
  const [activeSubTab, setActiveSubTab] = useState<SubTab>('connection');

  return (
    <div className="flex flex-col gap-[1rem]">
      {/* Sub-tab navigation */}
      <div className="flex gap-[0.25rem] overflow-x-auto rounded-[var(--radius)] border bg-muted p-[0.25rem]">
        {subTabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveSubTab(tab.key)}
              className={`flex items-center gap-[0.375rem] whitespace-nowrap rounded-[calc(var(--radius)-0.125rem)] px-[0.75rem] py-[0.375rem] text-[0.8125rem] font-medium transition-colors cursor-pointer ${
                activeSubTab === tab.key
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon className="h-[0.875rem] w-[0.875rem]" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Sub-tab content */}
      {activeSubTab === 'direct-providers' && <DirectProvidersSection />}
      {activeSubTab === 'connection' && <ConnectionSection />}
      {activeSubTab === 'models' && <ModelsSection />}
      {activeSubTab === 'routing' && <RoutingSection />}
      {activeSubTab === 'usage' && <UsageSection />}
      {activeSubTab === 'guardrails' && <GuardrailsSection />}
      {activeSubTab === 'user-access' && <UserAccessSection />}
    </div>
  );
}

/* ================================================================== */
/*  Direct Providers Section                                           */
/* ================================================================== */

interface ProviderConnectionData {
  id: string;
  provider: string;
  authType: string;
  email: string | null;
  isActive: boolean;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

const PROVIDER_LABELS: Record<string, string> = {
  openai: 'OpenAI (ChatGPT)',
  anthropic: 'Anthropic (Claude)',
  google: 'Google (Gemini)',
};

const GROUP_LABELS: Record<string, string> = {
  recommended: 'Aanbevolen',
  popular: 'Populair',
  gateway: 'Gateway',
  more: 'Meer providers',
  custom: 'Custom endpoint',
};
const GROUP_ORDER: ProviderGroup[] = ['recommended', 'popular', 'gateway', 'more', 'custom'];

function DirectProvidersSection() {
  const [connections, setConnections] = useState<ProviderConnectionData[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Add provider state
  const [showPicker, setShowPicker] = useState(false);
  const [activeProvider, setActiveProvider] = useState<string | null>(null);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [testResult, setTestResult] = useState<'idle' | 'testing' | 'success' | 'fail'>('idle');
  const [saveLoading, setSaveLoading] = useState(false);

  const loadConnections = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/provider/connections');
      if (res.ok) {
        setConnections(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConnections();
  }, [loadConnections]);

  const handleDisconnect = async (id: string) => {
    setActionLoading(id);
    try {
      await fetch(`/api/auth/provider/connections/${id}`, { method: 'DELETE' });
      await loadConnections();
    } finally {
      setActionLoading(null);
    }
  };

  const handleRefresh = async (id: string) => {
    setActionLoading(id);
    try {
      const res = await fetch(`/api/auth/provider/connections/${id}/refresh`, {
        method: 'POST',
      });
      if (!res.ok) {
        const data = await res.json();
        alert(data.error || 'Refresh failed');
      }
      await loadConnections();
    } finally {
      setActionLoading(null);
    }
  };

  const handleTestKey = async () => {
    if (!activeProvider || !apiKeyInput.trim()) return;
    setTestResult('testing');
    try {
      const res = await fetch('/api/auth/provider/apikey', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: activeProvider, apiKey: apiKeyInput.trim(), testOnly: true }),
      });
      setTestResult(res.ok ? 'success' : 'fail');
    } catch {
      setTestResult('fail');
    }
  };

  const handleSaveKey = async () => {
    if (!activeProvider || !apiKeyInput.trim()) return;
    setSaveLoading(true);
    try {
      const res = await fetch('/api/auth/provider/apikey', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: activeProvider, apiKey: apiKeyInput.trim() }),
      });
      if (res.ok) {
        setActiveProvider(null);
        setApiKeyInput('');
        setTestResult('idle');
        setShowPicker(false);
        await loadConnections();
      } else {
        const data = await res.json();
        alert(data.error || 'Opslaan mislukt');
      }
    } finally {
      setSaveLoading(false);
    }
  };

  const connectedIds = new Set(connections.map((c) => c.provider));
  const activeProviderDef = activeProvider
    ? getAllProviders().find((p) => p.id === activeProvider)
    : null;

  return (
    <div className="flex flex-col gap-[1rem]">
      {/* Connected providers list */}
      <Card>
        <CardHeader>
          <CardTitle className="text-[1rem]">Verbonden Providers</CardTitle>
          <CardDescription>
            Directe API verbindingen. AI calls gaan via deze providers in plaats van OpenRouter.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-[0.75rem]">
          {loading && (
            <div className="flex items-center gap-[0.5rem] text-muted-foreground">
              <Loader2 className="h-[1rem] w-[1rem] animate-spin" />
              Laden...
            </div>
          )}

          {!loading && connections.length === 0 && (
            <p className="text-[0.875rem] text-muted-foreground">
              Geen providers verbonden. Voeg een provider toe om directe API calls te maken.
            </p>
          )}

          {connections.map((conn) => (
            <div
              key={conn.id}
              className="flex items-center gap-[0.75rem] rounded-[var(--radius)] border p-[0.875rem]"
            >
              <div
                className={`h-[0.625rem] w-[0.625rem] rounded-full ${
                  conn.isActive ? 'bg-green-500' : 'bg-red-500'
                }`}
              />
              <div className="flex-1">
                <p className="font-medium text-[0.875rem]">
                  {PROVIDER_LABELS[conn.provider] || conn.provider}
                </p>
                <p className="text-[0.6875rem] text-muted-foreground">
                  {conn.authType === 'oauth' ? 'OAuth' : 'API Key'}
                  {conn.email ? ` · ${conn.email}` : ''}
                </p>
                {!conn.isActive && (
                  <p className="text-[0.75rem] text-red-500">
                    Verbinding verlopen — vernieuw of verbind opnieuw
                  </p>
                )}
              </div>
              <div className="flex gap-[0.5rem]">
                <Button variant="outline" size="sm" onClick={() => handleRefresh(conn.id)} disabled={actionLoading === conn.id}>
                  {actionLoading === conn.id ? <Loader2 className="h-[0.875rem] w-[0.875rem] animate-spin" /> : <RefreshCw className="h-[0.875rem] w-[0.875rem]" />}
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleDisconnect(conn.id)} disabled={actionLoading === conn.id} className="text-red-500 hover:text-red-600">
                  <X className="h-[0.875rem] w-[0.875rem]" />
                </Button>
              </div>
            </div>
          ))}

          {!loading && (
            <Button variant="outline" size="sm" className="mt-[0.5rem] w-fit" onClick={() => { setShowPicker(true); setActiveProvider(null); setApiKeyInput(''); setTestResult('idle'); }}>
              <Plus className="h-[0.875rem] w-[0.875rem] mr-[0.375rem]" />
              Provider toevoegen
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Inline provider picker + API key input */}
      {showPicker && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-[1rem]">
                {activeProvider ? (
                  <button type="button" onClick={() => { setActiveProvider(null); setApiKeyInput(''); setTestResult('idle'); }} className="flex items-center gap-[0.375rem] text-muted-foreground hover:text-foreground transition">
                    <ArrowLeft className="h-[0.875rem] w-[0.875rem]" />
                    <span>Terug naar providers</span>
                  </button>
                ) : (
                  'Kies een provider'
                )}
              </CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setShowPicker(false)}>
                <X className="h-[0.875rem] w-[0.875rem]" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {!activeProvider ? (
              /* Provider grid — same layout as setup page */
              <div className="space-y-[1.25rem]">
                {GROUP_ORDER.map((group) => {
                  const providers = getProvidersByGroup(group).filter((p) => !connectedIds.has(p.id));
                  if (providers.length === 0) return null;
                  return (
                    <div key={group}>
                      <p className="text-[0.6875rem] uppercase tracking-[0.15em] text-muted-foreground mb-[0.5rem]">
                        {GROUP_LABELS[group] || group}
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-[0.5rem]">
                        {providers.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              setActiveProvider(p.id);
                              setApiKeyInput('');
                              setTestResult('idle');
                            }}
                            className="flex items-center gap-[0.5rem] rounded-[var(--radius)] border px-[0.75rem] py-[0.625rem] text-left text-[0.8125rem] transition hover:bg-accent hover:border-primary"
                          >
                            <Key className="h-[0.875rem] w-[0.875rem] text-muted-foreground shrink-0" />
                            <span className="truncate">{p.name}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* API key input for selected provider */
              <div className="space-y-[1rem] max-w-[28rem]">
                <div>
                  <p className="text-[0.9375rem] font-semibold">{activeProviderDef?.name || activeProvider}</p>
                  <p className="text-[0.75rem] text-muted-foreground mt-[0.125rem]">
                    Voer je API key in. Je key wordt versleuteld opgeslagen (AES-256-GCM).
                  </p>
                </div>

                <div className="flex gap-[0.5rem]">
                  <Input
                    type="password"
                    placeholder={activeProviderDef?.keyPrefix ? `${activeProviderDef.keyPrefix}...` : 'API key'}
                    value={apiKeyInput}
                    onChange={(e) => { setApiKeyInput(e.target.value); setTestResult('idle'); }}
                    className="flex-1"
                  />
                  <Button variant="outline" size="sm" onClick={handleTestKey} disabled={!apiKeyInput.trim() || testResult === 'testing'}>
                    {testResult === 'testing' ? <Loader2 className="h-[0.875rem] w-[0.875rem] animate-spin" /> :
                     testResult === 'success' ? <CheckCircle2 className="h-[0.875rem] w-[0.875rem] text-green-500" /> :
                     testResult === 'fail' ? <XCircle className="h-[0.875rem] w-[0.875rem] text-red-500" /> :
                     <Zap className="h-[0.875rem] w-[0.875rem]" />}
                    <span className="ml-[0.25rem]">Test</span>
                  </Button>
                </div>

                {testResult === 'success' && (
                  <p className="text-[0.75rem] text-green-500 flex items-center gap-[0.25rem]">
                    <CheckCircle2 className="h-[0.75rem] w-[0.75rem]" /> Verbinding werkt
                  </p>
                )}
                {testResult === 'fail' && (
                  <p className="text-[0.75rem] text-red-500 flex items-center gap-[0.25rem]">
                    <XCircle className="h-[0.75rem] w-[0.75rem]" /> Key is ongeldig of provider onbereikbaar
                  </p>
                )}

                <div className="flex gap-[0.5rem]">
                  <Button onClick={handleSaveKey} disabled={!apiKeyInput.trim() || saveLoading} className="flex-1">
                    {saveLoading ? <Loader2 className="h-[0.875rem] w-[0.875rem] animate-spin mr-[0.375rem]" /> : <Key className="h-[0.875rem] w-[0.875rem] mr-[0.375rem]" />}
                    Opslaan
                  </Button>
                  <Button variant="outline" onClick={() => { setActiveProvider(null); setApiKeyInput(''); setTestResult('idle'); }}>
                    Annuleer
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

/* ================================================================== */
/*  Connection Section                                                 */
/* ================================================================== */

function ConnectionSection() {
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{
    connected: boolean;
    data?: {
      label: string;
      usage: number;
      limit: number | null;
      isFreeTier: boolean;
      rateLimits: { requests: number; interval: string } | null;
    };
    error?: string;
  } | null>(null);

  const testConnection = useCallback(async () => {
    setTesting(true);
    try {
      const res = await fetch('/api/admin/openrouter/status');
      const data = await res.json();
      setStatus(data);
    } catch {
      setStatus({ connected: false, error: 'Network error' });
    } finally {
      setTesting(false);
    }
  }, []);

  useEffect(() => {
    testConnection();
  }, [testConnection]);

  const handleSaveKey = async () => {
    if (!apiKey.trim()) return;
    setSaving(true);
    try {
      const res = await fetch('/api/admin/openrouter/key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: apiKey.trim() }),
      });
      if (res.ok) {
        setApiKey('');
        await testConnection();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-[1rem]">
      {/* Status Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-[0.5rem] text-[1.125rem]">
            {status?.connected ? (
              <Wifi className="h-[1.25rem] w-[1.25rem] text-green-500" />
            ) : (
              <WifiOff className="h-[1.25rem] w-[1.25rem] text-destructive" />
            )}
            Connection Status
          </CardTitle>
          <CardDescription>OpenRouter API connectivity and account info</CardDescription>
        </CardHeader>
        <CardContent>
          {testing ? (
            <div className="flex items-center gap-[0.5rem] text-[0.875rem] text-muted-foreground">
              <Loader2 className="h-[1rem] w-[1rem] animate-spin" />
              Testing connection...
            </div>
          ) : status?.connected ? (
            <div className="flex flex-col gap-[0.75rem]">
              <div className="flex items-center gap-[0.5rem]">
                <Badge variant="default" className="bg-green-500/10 text-green-600 border-green-500/20">
                  <Check className="mr-[0.25rem] h-[0.75rem] w-[0.75rem]" />
                  Connected
                </Badge>
                {status.data?.isFreeTier && (
                  <Badge variant="secondary">Free Tier</Badge>
                )}
              </div>
              <div className="grid gap-[0.75rem] sm:grid-cols-3">
                <div className="rounded-[var(--radius)] border p-[0.75rem]">
                  <p className="text-[0.75rem] text-muted-foreground">Key Label</p>
                  <p className="text-[0.875rem] font-medium">{status.data?.label || 'Default'}</p>
                </div>
                <div className="rounded-[var(--radius)] border p-[0.75rem]">
                  <p className="text-[0.75rem] text-muted-foreground">Credits Used</p>
                  <p className="text-[0.875rem] font-medium">
                    ${(status.data?.usage ?? 0).toFixed(4)}
                    {status.data?.limit ? ` / $${status.data.limit.toFixed(2)}` : ''}
                  </p>
                </div>
                <div className="rounded-[var(--radius)] border p-[0.75rem]">
                  <p className="text-[0.75rem] text-muted-foreground">Rate Limit</p>
                  <p className="text-[0.875rem] font-medium">
                    {status.data?.rateLimits
                      ? `${status.data.rateLimits.requests} req/${status.data.rateLimits.interval}`
                      : 'Default'}
                  </p>
                </div>
              </div>
              <Button variant="outline" size="sm" onClick={testConnection} className="self-start">
                Refresh Status
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-[0.5rem]">
              <div className="flex items-center gap-[0.5rem]">
                <Badge variant="destructive">
                  <X className="mr-[0.25rem] h-[0.75rem] w-[0.75rem]" />
                  Not Connected
                </Badge>
              </div>
              <p className="text-[0.875rem] text-muted-foreground">
                {status?.error || 'Configure your API key below to connect.'}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* API Key Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-[0.5rem] text-[1.125rem]">
            <Key className="h-[1.125rem] w-[1.125rem]" />
            API Key
          </CardTitle>
          <CardDescription>
            Your OpenRouter API key is encrypted with AES-256-GCM before storage.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-[0.75rem]">
          <div className="flex gap-[0.5rem]">
            <div className="relative flex-1">
              <Input
                type={showKey ? 'text' : 'password'}
                placeholder="sk-or-v1-..."
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                className="pr-[2.5rem]"
              />
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="absolute right-[0.5rem] top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {showKey ? (
                  <EyeOff className="h-[1rem] w-[1rem]" />
                ) : (
                  <Eye className="h-[1rem] w-[1rem]" />
                )}
              </button>
            </div>
            <Button onClick={handleSaveKey} disabled={saving || !apiKey.trim()}>
              {saving ? (
                <Loader2 className="h-[1rem] w-[1rem] animate-spin" />
              ) : (
                'Save Key'
              )}
            </Button>
          </div>
          <p className="text-[0.75rem] text-muted-foreground">
            Get your key at{' '}
            <a
              href="https://openrouter.ai/keys"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline"
            >
              openrouter.ai/keys
            </a>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

/* ================================================================== */
/*  Models Section                                                     */
/* ================================================================== */

interface ModelEntry {
  id: string;
  name: string;
  description: string;
  contextLength: number;
  pricing: { prompt: string; completion: string };
  maxCompletionTokens: number | null;
  modality: string;
  tier: 'premium' | 'open-source';
  lab: string;
  labPriority: number;
  recommended: boolean;
  enabled: boolean;
  isDefault: boolean;
  displayName: string | null;
  maxTokensLimit: number | null;
  temperatureDefault: number | null;
}

function ModelsSection() {
  const [models, setModels] = useState<ModelEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'enabled' | 'disabled'>('all');
  const [saving, setSaving] = useState<string | null>(null);
  const [stats, setStats] = useState({ total: 0, enabled: 0 });

  const fetchModels = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/openrouter/models');
      const data = await res.json();
      setModels(data.models || []);
      setStats({ total: data.total || 0, enabled: data.enabled || 0 });
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchModels();
  }, [fetchModels]);

  const syncModels = async () => {
    setSyncing(true);
    setSyncResult(null);
    try {
      const res = await fetch('/api/admin/openrouter/models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (res.ok) {
        const data = await res.json();
        setSyncResult(`Synced! ${data.curated} best models selected from ${data.totalAvailable} available. ${data.newlyEnabled} newly enabled, ${data.totalEnabled} total enabled.`);
        await fetchModels(); // Refresh the list
      } else {
        const err = await res.json();
        setSyncResult(`Sync failed: ${err.error}`);
      }
    } catch {
      setSyncResult('Sync failed: network error');
    } finally {
      setSyncing(false);
      setTimeout(() => setSyncResult(null), 5000);
    }
  };

  const toggleModel = async (modelId: string, enabled: boolean) => {
    setSaving(modelId);
    try {
      await fetch('/api/admin/openrouter/models/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ modelId, enabled }),
      });
      setModels((prev) =>
        prev.map((m) => (m.id === modelId ? { ...m, enabled } : m))
      );
      setStats((prev) => ({
        ...prev,
        enabled: enabled ? prev.enabled + 1 : prev.enabled - 1,
      }));
    } finally {
      setSaving(null);
    }
  };

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const setDefault = async (modelId: string) => {
    setSaving(modelId);
    try {
      await fetch('/api/admin/openrouter/models/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ modelId, enabled: true, isDefault: true }),
      });
      setModels((prev) =>
        prev.map((m) => ({
          ...m,
          isDefault: m.id === modelId,
          enabled: m.id === modelId ? true : m.enabled,
        }))
      );
    } finally {
      setSaving(null);
    }
  };

  const filtered = models.filter((m) => {
    const matchesSearch =
      !search ||
      m.id.toLowerCase().includes(search.toLowerCase()) ||
      m.name.toLowerCase().includes(search.toLowerCase());
    const matchesFilter =
      filter === 'all' ||
      (filter === 'enabled' && m.enabled) ||
      (filter === 'disabled' && !m.enabled);
    return matchesSearch && matchesFilter;
  });

  const formatPrice = (priceStr: string) => {
    const price = parseFloat(priceStr);
    if (isNaN(price) || price === 0) return 'Free';
    // Price is per token, convert to per 1M tokens
    return `$${(price * 1_000_000).toFixed(2)}`;
  };

  return (
    <div className="flex flex-col gap-[1rem]">
      {/* Stats */}
      <div className="grid gap-[0.75rem] sm:grid-cols-3">
        <Card>
          <CardContent className="p-[1rem]">
            <p className="text-[0.75rem] text-muted-foreground">Total Models</p>
            <p className="text-[1.5rem] font-bold">{stats.total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-[1rem]">
            <p className="text-[0.75rem] text-muted-foreground">Enabled</p>
            <p className="text-[1.5rem] font-bold text-green-600">{stats.enabled}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-[1rem]">
            <p className="text-[0.75rem] text-muted-foreground">Disabled</p>
            <p className="text-[1.5rem] font-bold text-muted-foreground">{stats.total - stats.enabled}</p>
          </CardContent>
        </Card>
      </div>

      {/* Search & Filter */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-[1.125rem]">Model Catalog</CardTitle>
              <CardDescription>
                Only the latest flagship models from Anthropic, OpenAI, xAI/Grok, Google &amp; Mistral. Old versions are automatically filtered out. Click Sync to refresh.
              </CardDescription>
            </div>
            <Button
              onClick={syncModels}
              disabled={syncing}
              className="gap-[0.375rem] shrink-0"
              size="sm"
            >
              {syncing ? <Loader2 className="h-[0.75rem] w-[0.75rem] animate-spin" /> : <RefreshCw className="h-[0.75rem] w-[0.75rem]" />}
              {syncing ? 'Syncing...' : 'Sync Models'}
            </Button>
          </div>
          {syncResult && (
            <p className={`text-[0.75rem] mt-[0.375rem] ${syncResult.startsWith('Sync failed') ? 'text-destructive' : 'text-green-500'}`}>
              {syncResult}
            </p>
          )}
        </CardHeader>
        <CardContent className="flex flex-col gap-[0.75rem]">
          <div className="flex gap-[0.5rem]">
            <div className="relative flex-1">
              <Search className="absolute left-[0.75rem] top-1/2 h-[1rem] w-[1rem] -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search models..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-[2.25rem]"
              />
            </div>
            <Select value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
              <SelectTrigger className="w-[10rem]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Models</SelectItem>
                <SelectItem value="enabled">Enabled</SelectItem>
                <SelectItem value="disabled">Disabled</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-[2rem]">
              <Loader2 className="h-[1.5rem] w-[1.5rem] animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[0.8125rem]">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="pb-[0.5rem] pr-[0.75rem] font-medium">Model</th>
                    <th className="pb-[0.5rem] pr-[0.75rem] font-medium">Provider</th>
                    <th className="pb-[0.5rem] pr-[0.75rem] font-medium">Context</th>
                    <th className="pb-[0.5rem] pr-[0.75rem] font-medium">Input / 1M</th>
                    <th className="pb-[0.5rem] pr-[0.75rem] font-medium">Output / 1M</th>
                    <th className="pb-[0.5rem] pr-[0.75rem] font-medium">Status</th>
                    <th className="pb-[0.5rem] font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.slice(0, 100).map((model) => (
                    <tr
                      key={model.id}
                      className="border-b last:border-0 hover:bg-muted/50 transition-colors"
                    >
                      <td className="py-[0.5rem] pr-[0.75rem]">
                        <div className="flex items-center gap-[0.375rem]">
                          <div>
                            <div className="flex items-center gap-[0.375rem]">
                              <p className="font-medium">{model.name}</p>
                              {model.recommended && (
                                <Badge className="bg-emerald-500/15 text-emerald-500 border-0 text-[0.5625rem] px-[0.375rem] py-0">
                                  Recommended
                                </Badge>
                              )}
                            </div>
                            <p className="text-[0.75rem] text-muted-foreground">{model.id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-[0.5rem] pr-[0.75rem]">
                        <Badge variant={model.tier === 'premium' ? 'default' : 'outline'} className="text-[0.625rem]">
                          {model.lab}
                        </Badge>
                      </td>
                      <td className="py-[0.5rem] pr-[0.75rem] tabular-nums text-muted-foreground">
                        {model.contextLength ? `${(model.contextLength / 1000).toFixed(0)}k` : '-'}
                      </td>
                      <td className="py-[0.5rem] pr-[0.75rem] tabular-nums">
                        {formatPrice(model.pricing.prompt)}
                      </td>
                      <td className="py-[0.5rem] pr-[0.75rem] tabular-nums">
                        {formatPrice(model.pricing.completion)}
                      </td>
                      <td className="py-[0.5rem] pr-[0.75rem]">
                        <Badge variant={model.enabled ? 'default' : 'secondary'}>
                          {model.enabled ? 'Enabled' : 'Disabled'}
                        </Badge>
                      </td>
                      <td className="py-[0.5rem] text-right">
                        <div className="flex justify-end gap-[0.25rem]">
                          <Button
                            variant={model.enabled ? 'outline' : 'default'}
                            size="sm"
                            onClick={() => toggleModel(model.id, !model.enabled)}
                            disabled={saving === model.id}
                          >
                            {saving === model.id ? (
                              <Loader2 className="h-[0.75rem] w-[0.75rem] animate-spin" />
                            ) : model.enabled ? (
                              'Disable'
                            ) : (
                              'Enable'
                            )}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filtered.length > 100 && (
                <p className="mt-[0.5rem] text-[0.75rem] text-muted-foreground text-center">
                  Showing 100 of {filtered.length} models. Use search to narrow down.
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/* ================================================================== */
/*  Routing Section                                                    */
/* ================================================================== */

interface RoutingConfig {
  sort: string;
  providerOrder: string[];
  providerAllow: string[];
  providerIgnore: string[];
  fallbackModels: string[];
  dataCollection: string;
  maxPrice: number | null;
}

function RoutingSection() {
  const [config, setConfig] = useState<RoutingConfig>({
    sort: 'price',
    providerOrder: [],
    providerAllow: [],
    providerIgnore: [],
    fallbackModels: [],
    dataCollection: 'deny',
    maxPrice: null,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [newFallback, setNewFallback] = useState('');
  const [newProvider, setNewProvider] = useState('');
  const [newIgnore, setNewIgnore] = useState('');

  useEffect(() => {
    fetch('/api/admin/openrouter/routing')
      .then((res) => res.json())
      .then((data) => setConfig(data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    try {
      await fetch('/api/admin/openrouter/routing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  const addFallback = () => {
    if (newFallback.trim() && !config.fallbackModels.includes(newFallback.trim())) {
      setConfig((prev) => ({
        ...prev,
        fallbackModels: [...prev.fallbackModels, newFallback.trim()],
      }));
      setNewFallback('');
    }
  };

  const removeFallback = (model: string) => {
    setConfig((prev) => ({
      ...prev,
      fallbackModels: prev.fallbackModels.filter((m) => m !== model),
    }));
  };

  const addProvider = () => {
    if (newProvider.trim() && !config.providerAllow.includes(newProvider.trim())) {
      setConfig((prev) => ({
        ...prev,
        providerAllow: [...prev.providerAllow, newProvider.trim()],
      }));
      setNewProvider('');
    }
  };

  const removeProvider = (p: string) => {
    setConfig((prev) => ({
      ...prev,
      providerAllow: prev.providerAllow.filter((x) => x !== p),
    }));
  };

  const addIgnore = () => {
    if (newIgnore.trim() && !config.providerIgnore.includes(newIgnore.trim())) {
      setConfig((prev) => ({
        ...prev,
        providerIgnore: [...prev.providerIgnore, newIgnore.trim()],
      }));
      setNewIgnore('');
    }
  };

  const removeIgnore = (p: string) => {
    setConfig((prev) => ({
      ...prev,
      providerIgnore: prev.providerIgnore.filter((x) => x !== p),
    }));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-[3rem]">
        <Loader2 className="h-[1.5rem] w-[1.5rem] animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-[1rem]">
      {/* Routing Strategy */}
      <Card>
        <CardHeader>
          <CardTitle className="text-[1.125rem]">Routing Strategy</CardTitle>
          <CardDescription>
            How OpenRouter selects providers for your requests.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-[1rem]">
          <div className="grid gap-[1rem] sm:grid-cols-2">
            <div>
              <label className="mb-[0.375rem] block text-[0.875rem] font-medium">
                Sort By
              </label>
              <Select
                value={config.sort}
                onValueChange={(v) => setConfig((prev) => ({ ...prev, sort: v }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="price">
                    <span className="flex items-center gap-[0.375rem]">
                      <DollarSign className="h-[0.875rem] w-[0.875rem]" /> Cheapest Price
                    </span>
                  </SelectItem>
                  <SelectItem value="throughput">
                    <span className="flex items-center gap-[0.375rem]">
                      <Zap className="h-[0.875rem] w-[0.875rem]" /> Highest Throughput
                    </span>
                  </SelectItem>
                  <SelectItem value="latency">
                    <span className="flex items-center gap-[0.375rem]">
                      <Clock className="h-[0.875rem] w-[0.875rem]" /> Lowest Latency
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="mb-[0.375rem] block text-[0.875rem] font-medium">
                Data Collection
              </label>
              <Select
                value={config.dataCollection}
                onValueChange={(v) => setConfig((prev) => ({ ...prev, dataCollection: v }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="deny">Deny (Privacy)</SelectItem>
                  <SelectItem value="allow">Allow</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <label className="mb-[0.375rem] block text-[0.875rem] font-medium">
              Max Price per Token ($)
            </label>
            <Input
              type="number"
              step="0.0001"
              placeholder="No limit"
              value={config.maxPrice ?? ''}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  maxPrice: e.target.value ? parseFloat(e.target.value) : null,
                }))
              }
              className="max-w-[15rem]"
            />
          </div>
        </CardContent>
      </Card>

      {/* Provider Allow/Ignore */}
      <div className="grid gap-[1rem] lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-[1.125rem]">Preferred Providers</CardTitle>
            <CardDescription>Only route to these providers (leave empty for all).</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-[0.5rem]">
            <div className="flex gap-[0.5rem]">
              <Input
                placeholder="e.g. anthropic, openai"
                value={newProvider}
                onChange={(e) => setNewProvider(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addProvider()}
              />
              <Button variant="outline" size="sm" onClick={addProvider}>Add</Button>
            </div>
            <div className="flex flex-wrap gap-[0.375rem]">
              {config.providerAllow.map((p) => (
                <Badge key={p} variant="secondary" className="gap-[0.25rem]">
                  {p}
                  <button onClick={() => removeProvider(p)}>
                    <X className="h-[0.625rem] w-[0.625rem]" />
                  </button>
                </Badge>
              ))}
              {config.providerAllow.length === 0 && (
                <p className="text-[0.75rem] text-muted-foreground">All providers allowed</p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-[1.125rem]">Ignored Providers</CardTitle>
            <CardDescription>Never route to these providers.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-[0.5rem]">
            <div className="flex gap-[0.5rem]">
              <Input
                placeholder="e.g. together, aws"
                value={newIgnore}
                onChange={(e) => setNewIgnore(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addIgnore()}
              />
              <Button variant="outline" size="sm" onClick={addIgnore}>Add</Button>
            </div>
            <div className="flex flex-wrap gap-[0.375rem]">
              {config.providerIgnore.map((p) => (
                <Badge key={p} variant="destructive" className="gap-[0.25rem]">
                  {p}
                  <button onClick={() => removeIgnore(p)}>
                    <X className="h-[0.625rem] w-[0.625rem]" />
                  </button>
                </Badge>
              ))}
              {config.providerIgnore.length === 0 && (
                <p className="text-[0.75rem] text-muted-foreground">No providers ignored</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Fallback Models */}
      <Card>
        <CardHeader>
          <CardTitle className="text-[1.125rem]">Fallback Models</CardTitle>
          <CardDescription>
            If the primary model fails, these models are tried in order.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-[0.5rem]">
          <div className="flex gap-[0.5rem]">
            <Input
              placeholder="e.g. openai/gpt-4o-mini"
              value={newFallback}
              onChange={(e) => setNewFallback(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addFallback()}
            />
            <Button variant="outline" size="sm" onClick={addFallback}>Add</Button>
          </div>
          {config.fallbackModels.length > 0 ? (
            <div className="flex flex-col gap-[0.375rem]">
              {config.fallbackModels.map((model, i) => (
                <div
                  key={model}
                  className="flex items-center justify-between rounded-[var(--radius)] border px-[0.75rem] py-[0.5rem]"
                >
                  <span className="text-[0.875rem]">
                    <span className="text-muted-foreground mr-[0.5rem]">#{i + 1}</span>
                    {model}
                  </span>
                  <button onClick={() => removeFallback(model)} className="text-muted-foreground hover:text-destructive">
                    <X className="h-[0.875rem] w-[0.875rem]" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[0.75rem] text-muted-foreground">No fallback models configured</p>
          )}
        </CardContent>
      </Card>

      {/* Save */}
      <div className="flex items-center gap-[0.5rem]">
        <Button onClick={handleSave} disabled={saving}>
          {saving ? (
            <Loader2 className="mr-[0.375rem] h-[1rem] w-[1rem] animate-spin" />
          ) : null}
          Save Routing Config
        </Button>
        {saved && (
          <span className="flex items-center gap-[0.25rem] text-[0.875rem] text-green-600">
            <Check className="h-[1rem] w-[1rem]" /> Saved
          </span>
        )}
      </div>
    </div>
  );
}

/* ================================================================== */
/*  Usage Section                                                      */
/* ================================================================== */

interface UsageData {
  summary: {
    totalTokens: number;
    totalCost: number;
    totalRequests: number;
    activeUsers: number;
    avgLatencyMs: number;
  };
  today: { tokens: number; cost: number; requests: number };
  currentMonth: { cost: number; requests: number };
  byDate: { date: string; tokens: number; cost: number; requests: number }[];
  byModel: { model: string; tokens: number; cost: number; requests: number; avgLatencyMs: number }[];
  byUser: { userId: string; userName: string; userEmail: string; requests: number; tokens: number; cost: number }[];
}

function UsageSection() {
  const [data, setData] = useState<UsageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState('30');

  const fetchUsage = useCallback(async () => {
    setLoading(true);
    try {
      const from = new Date();
      from.setDate(from.getDate() - parseInt(dateRange));
      const res = await fetch(
        `/api/admin/openrouter/usage?from=${from.toISOString()}`
      );
      const json = await res.json();
      setData(json);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [dateRange]);

  useEffect(() => {
    fetchUsage();
  }, [fetchUsage]);

  const handleExport = () => {
    const from = new Date();
    from.setDate(from.getDate() - parseInt(dateRange));
    window.open(
      `/api/admin/openrouter/usage/export?from=${from.toISOString()}`,
      '_blank'
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-[3rem]">
        <Loader2 className="h-[1.5rem] w-[1.5rem] animate-spin" />
      </div>
    );
  }

  if (!data) {
    return <p className="text-muted-foreground">Failed to load usage data.</p>;
  }

  return (
    <div className="flex flex-col gap-[1rem]">
      {/* Controls */}
      <div className="flex items-center justify-between">
        <Select value={dateRange} onValueChange={setDateRange}>
          <SelectTrigger className="w-[12rem]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7">Last 7 days</SelectItem>
            <SelectItem value="14">Last 14 days</SelectItem>
            <SelectItem value="30">Last 30 days</SelectItem>
            <SelectItem value="90">Last 90 days</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" size="sm" onClick={handleExport}>
          <Download className="mr-[0.375rem] h-[0.875rem] w-[0.875rem]" />
          Export CSV
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-[0.75rem] sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-[1rem]">
            <div className="flex items-center gap-[0.5rem]">
              <DollarSign className="h-[1rem] w-[1rem] text-muted-foreground" />
              <p className="text-[0.75rem] text-muted-foreground">Total Spend</p>
            </div>
            <p className="text-[1.5rem] font-bold">${data.summary.totalCost.toFixed(4)}</p>
            <p className="text-[0.75rem] text-muted-foreground">
              Today: ${data.today.cost.toFixed(4)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-[1rem]">
            <div className="flex items-center gap-[0.5rem]">
              <Activity className="h-[1rem] w-[1rem] text-muted-foreground" />
              <p className="text-[0.75rem] text-muted-foreground">Total Tokens</p>
            </div>
            <p className="text-[1.5rem] font-bold">
              {data.summary.totalTokens.toLocaleString()}
            </p>
            <p className="text-[0.75rem] text-muted-foreground">
              Today: {data.today.tokens.toLocaleString()}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-[1rem]">
            <div className="flex items-center gap-[0.5rem]">
              <Zap className="h-[1rem] w-[1rem] text-muted-foreground" />
              <p className="text-[0.75rem] text-muted-foreground">Total Requests</p>
            </div>
            <p className="text-[1.5rem] font-bold">
              {data.summary.totalRequests.toLocaleString()}
            </p>
            <p className="text-[0.75rem] text-muted-foreground">
              Today: {data.today.requests}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-[1rem]">
            <div className="flex items-center gap-[0.5rem]">
              <Users className="h-[1rem] w-[1rem] text-muted-foreground" />
              <p className="text-[0.75rem] text-muted-foreground">Active Users</p>
            </div>
            <p className="text-[1.5rem] font-bold">{data.summary.activeUsers}</p>
            <p className="text-[0.75rem] text-muted-foreground">
              Avg latency: {data.summary.avgLatencyMs}ms
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Usage by Date */}
      {data.byDate.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-[1.125rem]">Daily Usage</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-[0.8125rem]">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="pb-[0.5rem] pr-[0.75rem] font-medium">Date</th>
                    <th className="pb-[0.5rem] pr-[0.75rem] font-medium text-right">Requests</th>
                    <th className="pb-[0.5rem] pr-[0.75rem] font-medium text-right">Tokens</th>
                    <th className="pb-[0.5rem] font-medium text-right">Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {data.byDate.slice(-14).reverse().map((row) => (
                    <tr key={row.date} className="border-b last:border-0">
                      <td className="py-[0.375rem] pr-[0.75rem] font-medium">{row.date}</td>
                      <td className="py-[0.375rem] pr-[0.75rem] text-right tabular-nums">{row.requests}</td>
                      <td className="py-[0.375rem] pr-[0.75rem] text-right tabular-nums">{row.tokens.toLocaleString()}</td>
                      <td className="py-[0.375rem] text-right tabular-nums">${row.cost.toFixed(4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Cost by Model */}
      {data.byModel.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-[1.125rem]">Cost by Model</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-[0.8125rem]">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="pb-[0.5rem] pr-[0.75rem] font-medium">Model</th>
                    <th className="pb-[0.5rem] pr-[0.75rem] font-medium text-right">Requests</th>
                    <th className="pb-[0.5rem] pr-[0.75rem] font-medium text-right">Tokens</th>
                    <th className="pb-[0.5rem] pr-[0.75rem] font-medium text-right">Avg Latency</th>
                    <th className="pb-[0.5rem] font-medium text-right">Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {data.byModel.map((row) => (
                    <tr key={row.model} className="border-b last:border-0">
                      <td className="py-[0.375rem] pr-[0.75rem] font-medium">{row.model}</td>
                      <td className="py-[0.375rem] pr-[0.75rem] text-right tabular-nums">{row.requests}</td>
                      <td className="py-[0.375rem] pr-[0.75rem] text-right tabular-nums">{row.tokens.toLocaleString()}</td>
                      <td className="py-[0.375rem] pr-[0.75rem] text-right tabular-nums">{row.avgLatencyMs}ms</td>
                      <td className="py-[0.375rem] text-right tabular-nums">${row.cost.toFixed(4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Usage by User */}
      {data.byUser.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-[1.125rem]">Usage by User</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-[0.8125rem]">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="pb-[0.5rem] pr-[0.75rem] font-medium">User</th>
                    <th className="pb-[0.5rem] pr-[0.75rem] font-medium">Email</th>
                    <th className="pb-[0.5rem] pr-[0.75rem] font-medium text-right">Requests</th>
                    <th className="pb-[0.5rem] pr-[0.75rem] font-medium text-right">Tokens</th>
                    <th className="pb-[0.5rem] font-medium text-right">Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {data.byUser.map((row) => (
                    <tr key={row.userId} className="border-b last:border-0">
                      <td className="py-[0.375rem] pr-[0.75rem] font-medium">{row.userName}</td>
                      <td className="py-[0.375rem] pr-[0.75rem] text-muted-foreground">{row.userEmail}</td>
                      <td className="py-[0.375rem] pr-[0.75rem] text-right tabular-nums">{row.requests}</td>
                      <td className="py-[0.375rem] pr-[0.75rem] text-right tabular-nums">{row.tokens.toLocaleString()}</td>
                      <td className="py-[0.375rem] text-right tabular-nums">${row.cost.toFixed(4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Empty state */}
      {data.summary.totalRequests === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-[3rem]">
            <BarChart3 className="h-[2rem] w-[2rem] text-muted-foreground mb-[0.5rem]" />
            <p className="text-[0.875rem] text-muted-foreground">No usage data yet.</p>
            <p className="text-[0.75rem] text-muted-foreground">
              Start chatting or executing agents to see analytics here.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

/* ================================================================== */
/*  Guardrails Section                                                 */
/* ================================================================== */

function GuardrailsSection() {
  const [config, setConfig] = useState({
    globalMonthlyBudget: null as number | null,
    perUserMonthlyBudget: null as number | null,
    perUserDailyRequests: null as number | null,
    alertThresholds: [50, 75, 90, 100],
    modelAllowlistUser: [] as string[],
    modelAllowlistAdmin: [] as string[],
  });
  const [currentMonthSpend, setCurrentMonthSpend] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [newUserModel, setNewUserModel] = useState('');
  const [newAdminModel, setNewAdminModel] = useState('');

  useEffect(() => {
    fetch('/api/admin/openrouter/guardrails')
      .then((res) => res.json())
      .then((data) => {
        setConfig(data.config);
        setCurrentMonthSpend(data.currentMonthSpend);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    try {
      await fetch('/api/admin/openrouter/guardrails', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  const budgetPercent = config.globalMonthlyBudget
    ? Math.min(100, (currentMonthSpend / config.globalMonthlyBudget) * 100)
    : 0;

  const activeAlert = config.alertThresholds
    .sort((a, b) => b - a)
    .find((t) => budgetPercent >= t);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-[3rem]">
        <Loader2 className="h-[1.5rem] w-[1.5rem] animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-[1rem]">
      {/* Budget Alert Banner */}
      {activeAlert && activeAlert >= 75 && (
        <div className="flex items-center gap-[0.5rem] rounded-[var(--radius)] border border-yellow-500/30 bg-yellow-500/10 p-[0.75rem]">
          <AlertTriangle className="h-[1rem] w-[1rem] text-yellow-600" />
          <p className="text-[0.875rem] text-yellow-700">
            Budget alert: {budgetPercent.toFixed(1)}% of monthly budget used
            (${currentMonthSpend.toFixed(2)} / ${config.globalMonthlyBudget?.toFixed(2)})
          </p>
        </div>
      )}

      {/* Budget Limits */}
      <Card>
        <CardHeader>
          <CardTitle className="text-[1.125rem]">Budget Limits</CardTitle>
          <CardDescription>Set spending limits to control costs.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-[1rem]">
          <div className="grid gap-[1rem] sm:grid-cols-3">
            <div>
              <label className="mb-[0.375rem] block text-[0.875rem] font-medium">
                Global Monthly Budget ($)
              </label>
              <Input
                type="number"
                step="1"
                placeholder="No limit"
                value={config.globalMonthlyBudget ?? ''}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    globalMonthlyBudget: e.target.value ? parseFloat(e.target.value) : null,
                  }))
                }
              />
              {config.globalMonthlyBudget && (
                <div className="mt-[0.5rem]">
                  <div className="flex justify-between text-[0.75rem] text-muted-foreground mb-[0.25rem]">
                    <span>${currentMonthSpend.toFixed(2)} used</span>
                    <span>{budgetPercent.toFixed(1)}%</span>
                  </div>
                  <div className="w-full rounded-full bg-muted h-[0.375rem] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        budgetPercent >= 90
                          ? 'bg-destructive'
                          : budgetPercent >= 75
                            ? 'bg-yellow-500'
                            : 'bg-green-500'
                      }`}
                      style={{ width: `${budgetPercent}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
            <div>
              <label className="mb-[0.375rem] block text-[0.875rem] font-medium">
                Per-User Monthly Budget ($)
              </label>
              <Input
                type="number"
                step="1"
                placeholder="No limit"
                value={config.perUserMonthlyBudget ?? ''}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    perUserMonthlyBudget: e.target.value ? parseFloat(e.target.value) : null,
                  }))
                }
              />
            </div>
            <div>
              <label className="mb-[0.375rem] block text-[0.875rem] font-medium">
                Per-User Daily Requests
              </label>
              <Input
                type="number"
                step="1"
                placeholder="No limit"
                value={config.perUserDailyRequests ?? ''}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    perUserDailyRequests: e.target.value ? parseInt(e.target.value) : null,
                  }))
                }
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Model Allowlists */}
      <div className="grid gap-[1rem] lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-[1.125rem]">User Role — Allowed Models</CardTitle>
            <CardDescription>
              Restrict which models USER role accounts can access. Empty = all enabled models.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-[0.5rem]">
            <div className="flex gap-[0.5rem]">
              <Input
                placeholder="e.g. openai/gpt-4o-mini"
                value={newUserModel}
                onChange={(e) => setNewUserModel(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newUserModel.trim()) {
                    setConfig((prev) => ({
                      ...prev,
                      modelAllowlistUser: [...prev.modelAllowlistUser, newUserModel.trim()],
                    }));
                    setNewUserModel('');
                  }
                }}
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  if (newUserModel.trim()) {
                    setConfig((prev) => ({
                      ...prev,
                      modelAllowlistUser: [...prev.modelAllowlistUser, newUserModel.trim()],
                    }));
                    setNewUserModel('');
                  }
                }}
              >
                Add
              </Button>
            </div>
            <div className="flex flex-wrap gap-[0.375rem]">
              {config.modelAllowlistUser.map((m) => (
                <Badge key={m} variant="secondary" className="gap-[0.25rem]">
                  {m}
                  <button
                    onClick={() =>
                      setConfig((prev) => ({
                        ...prev,
                        modelAllowlistUser: prev.modelAllowlistUser.filter((x) => x !== m),
                      }))
                    }
                  >
                    <X className="h-[0.625rem] w-[0.625rem]" />
                  </button>
                </Badge>
              ))}
              {config.modelAllowlistUser.length === 0 && (
                <p className="text-[0.75rem] text-muted-foreground">All enabled models available</p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-[1.125rem]">Admin Role — Allowed Models</CardTitle>
            <CardDescription>
              Restrict which models ADMIN role accounts can access. Empty = all.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-[0.5rem]">
            <div className="flex gap-[0.5rem]">
              <Input
                placeholder="e.g. * (all models)"
                value={newAdminModel}
                onChange={(e) => setNewAdminModel(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newAdminModel.trim()) {
                    setConfig((prev) => ({
                      ...prev,
                      modelAllowlistAdmin: [...prev.modelAllowlistAdmin, newAdminModel.trim()],
                    }));
                    setNewAdminModel('');
                  }
                }}
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  if (newAdminModel.trim()) {
                    setConfig((prev) => ({
                      ...prev,
                      modelAllowlistAdmin: [...prev.modelAllowlistAdmin, newAdminModel.trim()],
                    }));
                    setNewAdminModel('');
                  }
                }}
              >
                Add
              </Button>
            </div>
            <div className="flex flex-wrap gap-[0.375rem]">
              {config.modelAllowlistAdmin.map((m) => (
                <Badge key={m} variant="secondary" className="gap-[0.25rem]">
                  {m}
                  <button
                    onClick={() =>
                      setConfig((prev) => ({
                        ...prev,
                        modelAllowlistAdmin: prev.modelAllowlistAdmin.filter((x) => x !== m),
                      }))
                    }
                  >
                    <X className="h-[0.625rem] w-[0.625rem]" />
                  </button>
                </Badge>
              ))}
              {config.modelAllowlistAdmin.length === 0 && (
                <p className="text-[0.75rem] text-muted-foreground">All models available</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Save */}
      <div className="flex items-center gap-[0.5rem]">
        <Button onClick={handleSave} disabled={saving}>
          {saving ? (
            <Loader2 className="mr-[0.375rem] h-[1rem] w-[1rem] animate-spin" />
          ) : null}
          Save Guardrails
        </Button>
        {saved && (
          <span className="flex items-center gap-[0.25rem] text-[0.875rem] text-green-600">
            <Check className="h-[1rem] w-[1rem]" /> Saved
          </span>
        )}
      </div>
    </div>
  );
}

/* ================================================================== */
/*  User Access Section                                                */
/* ================================================================== */

interface AIUser {
  id: string;
  name: string | null;
  email: string;
  role: string;
  aiEnabled: boolean;
  aiModelAllowlist: string[];
  aiBudgetOverride: number | null;
  usage: {
    monthlyTokens: number;
    monthlyCost: number;
    monthlyRequests: number;
    todayRequests: number;
  };
}

function UserAccessSection() {
  const [users, setUsers] = useState<AIUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [editDialog, setEditDialog] = useState<AIUser | null>(null);
  const [editBudget, setEditBudget] = useState('');
  const [editModels, setEditModels] = useState('');

  useEffect(() => {
    fetch('/api/admin/openrouter/users')
      .then((res) => res.json())
      .then((data) => setUsers(data.users || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const toggleAI = async (userId: string, aiEnabled: boolean) => {
    setSaving(userId);
    try {
      await fetch('/api/admin/openrouter/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, aiEnabled }),
      });
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, aiEnabled } : u))
      );
    } finally {
      setSaving(null);
    }
  };

  const openEdit = (user: AIUser) => {
    setEditDialog(user);
    setEditBudget(user.aiBudgetOverride?.toString() ?? '');
    setEditModels(user.aiModelAllowlist.join(', '));
  };

  const saveEdit = async () => {
    if (!editDialog) return;
    setSaving(editDialog.id);
    try {
      const allowlist = editModels
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      await fetch('/api/admin/openrouter/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: editDialog.id,
          aiModelAllowlist: allowlist,
          aiBudgetOverride: editBudget ? parseFloat(editBudget) : null,
        }),
      });

      setUsers((prev) =>
        prev.map((u) =>
          u.id === editDialog.id
            ? {
                ...u,
                aiModelAllowlist: allowlist,
                aiBudgetOverride: editBudget ? parseFloat(editBudget) : null,
              }
            : u
        )
      );
      setEditDialog(null);
    } finally {
      setSaving(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-[3rem]">
        <Loader2 className="h-[1.5rem] w-[1.5rem] animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-[1rem]">
      <Card>
        <CardHeader>
          <CardTitle className="text-[1.125rem]">User AI Access Management</CardTitle>
          <CardDescription>
            Control AI access, model permissions, and budget limits per user.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-[0.8125rem]">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="pb-[0.5rem] pr-[0.75rem] font-medium">User</th>
                  <th className="pb-[0.5rem] pr-[0.75rem] font-medium">Role</th>
                  <th className="pb-[0.5rem] pr-[0.75rem] font-medium">AI Access</th>
                  <th className="pb-[0.5rem] pr-[0.75rem] font-medium text-right">Month Requests</th>
                  <th className="pb-[0.5rem] pr-[0.75rem] font-medium text-right">Month Tokens</th>
                  <th className="pb-[0.5rem] pr-[0.75rem] font-medium text-right">Month Cost</th>
                  <th className="pb-[0.5rem] pr-[0.75rem] font-medium">Budget Override</th>
                  <th className="pb-[0.5rem] font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr
                    key={user.id}
                    className="border-b last:border-0 hover:bg-muted/50 transition-colors"
                  >
                    <td className="py-[0.5rem] pr-[0.75rem]">
                      <div>
                        <p className="font-medium">{user.name || 'Unnamed'}</p>
                        <p className="text-[0.75rem] text-muted-foreground">{user.email}</p>
                      </div>
                    </td>
                    <td className="py-[0.5rem] pr-[0.75rem]">
                      <Badge variant={user.role === 'ADMIN' ? 'default' : 'secondary'}>
                        {user.role}
                      </Badge>
                    </td>
                    <td className="py-[0.5rem] pr-[0.75rem]">
                      <Button
                        variant={user.aiEnabled ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => toggleAI(user.id, !user.aiEnabled)}
                        disabled={saving === user.id}
                        className={user.aiEnabled ? 'bg-green-600 hover:bg-green-700' : ''}
                      >
                        {saving === user.id ? (
                          <Loader2 className="h-[0.75rem] w-[0.75rem] animate-spin" />
                        ) : user.aiEnabled ? (
                          'Enabled'
                        ) : (
                          'Disabled'
                        )}
                      </Button>
                    </td>
                    <td className="py-[0.5rem] pr-[0.75rem] text-right tabular-nums">
                      {user.usage.monthlyRequests}
                    </td>
                    <td className="py-[0.5rem] pr-[0.75rem] text-right tabular-nums">
                      {user.usage.monthlyTokens.toLocaleString()}
                    </td>
                    <td className="py-[0.5rem] pr-[0.75rem] text-right tabular-nums">
                      ${user.usage.monthlyCost.toFixed(4)}
                    </td>
                    <td className="py-[0.5rem] pr-[0.75rem]">
                      {user.aiBudgetOverride ? (
                        <span className="tabular-nums">${user.aiBudgetOverride.toFixed(2)}/mo</span>
                      ) : (
                        <span className="text-muted-foreground">Default</span>
                      )}
                    </td>
                    <td className="py-[0.5rem] text-right">
                      <Button variant="ghost" size="sm" onClick={() => openEdit(user)}>
                        <Settings2 className="h-[0.875rem] w-[0.875rem]" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog open={!!editDialog} onOpenChange={() => setEditDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>AI Access — {editDialog?.name || editDialog?.email}</DialogTitle>
            <DialogDescription>
              Configure model access and budget limits for this user.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-[1rem]">
            <div>
              <label className="mb-[0.375rem] block text-[0.875rem] font-medium">
                Monthly Budget Override ($)
              </label>
              <Input
                type="number"
                step="1"
                placeholder="Use global default"
                value={editBudget}
                onChange={(e) => setEditBudget(e.target.value)}
              />
              <p className="mt-[0.25rem] text-[0.75rem] text-muted-foreground">
                Leave empty to use the global per-user budget limit.
              </p>
            </div>
            <div>
              <label className="mb-[0.375rem] block text-[0.875rem] font-medium">
                Allowed Models
              </label>
              <Input
                placeholder="e.g. openai/gpt-4o-mini, google/gemini-2.0-flash-001"
                value={editModels}
                onChange={(e) => setEditModels(e.target.value)}
              />
              <p className="mt-[0.25rem] text-[0.75rem] text-muted-foreground">
                Comma-separated model IDs. Leave empty to use role defaults.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialog(null)}>
              Cancel
            </Button>
            <Button onClick={saveEdit} disabled={saving === editDialog?.id}>
              {saving === editDialog?.id ? (
                <Loader2 className="h-[0.875rem] w-[0.875rem] animate-spin" />
              ) : (
                'Save'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
