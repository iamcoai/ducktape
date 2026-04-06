'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Package,
  Download,
  Trash2,
  RotateCcw,
  History,
  Loader2,
  AlertTriangle,
  Blocks,
  ArrowUpCircle,
  Sparkles,
  X,
} from 'lucide-react';

/* ---------- Types ---------- */

interface ModuleVersion {
  id: string;
  version: string;
  changelog: string;
  createdAt: string;
}

interface PlatformModule {
  id: string;
  name: string;
  displayName: string;
  version: string;
  description: string;
  category: string;
  state: string;
  entityType: string | null;
  entityIds: string;
  isTemplate: boolean;
  templateId: string | null;
  parentId: string | null;
  installedAt: string;
  updatedAt: string;
  versions?: ModuleVersion[];
}

/* ---------- Helpers ---------- */

const CATEGORY_CONFIG: Record<string, { label: string; color: 'default' | 'secondary' | 'outline' | 'success' | 'warning' }> = {
  agents: { label: 'Assistenten', color: 'default' },
  knowledge: { label: 'Kennisbank', color: 'success' },
  projects: { label: 'Projecten', color: 'warning' },
  workflows: { label: 'Workflows', color: 'secondary' },
  custom: { label: 'Aangepast', color: 'outline' },
};

const STATE_CONFIG: Record<string, { label: string; color: 'default' | 'secondary' | 'outline' | 'success' | 'warning' | 'destructive' }> = {
  installed: { label: 'Geinstalleerd', color: 'success' },
  uninstalled: { label: 'Verwijderd', color: 'outline' },
  to_install: { label: 'Installeren...', color: 'secondary' },
  to_upgrade: { label: 'Upgraden...', color: 'warning' },
  to_remove: { label: 'Verwijderen...', color: 'destructive' },
};

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString('nl-NL', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/* ---------- Module Card ---------- */

function ModuleCard({
  mod,
  onViewHistory,
  onUninstall,
  isUninstalling,
}: {
  mod: PlatformModule;
  onViewHistory: (mod: PlatformModule) => void;
  onUninstall: (id: string) => void;
  isUninstalling: boolean;
}) {
  const catCfg = CATEGORY_CONFIG[mod.category] ?? CATEGORY_CONFIG.custom;
  const stateCfg = STATE_CONFIG[mod.state] ?? STATE_CONFIG.installed;

  return (
    <Card className="hover:shadow-sm transition-shadow">
      <CardHeader className="p-[0.875rem] pb-[0.5rem]">
        <div className="flex items-start justify-between gap-[0.5rem]">
          <div className="flex items-center gap-[0.5rem] min-w-0">
            <div className="flex h-[2rem] w-[2rem] shrink-0 items-center justify-center rounded-[var(--radius)] bg-primary/10">
              <Package className="h-[1rem] w-[1rem] text-primary" />
            </div>
            <div className="min-w-0">
              <CardTitle className="text-[0.875rem] truncate">{mod.displayName}</CardTitle>
              <p className="text-[0.75rem] text-muted-foreground font-mono">{mod.name}</p>
            </div>
          </div>
          <Badge variant={stateCfg.color} className="text-[0.625rem] shrink-0">
            {stateCfg.label}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="p-[0.875rem] pt-0 space-y-[0.5rem]">
        {mod.description && (
          <p className="text-[0.75rem] text-muted-foreground line-clamp-2">
            {mod.description}
          </p>
        )}

        <div className="flex items-center gap-[0.5rem] flex-wrap">
          <Badge variant={catCfg.color} className="text-[0.625rem]">
            {catCfg.label}
          </Badge>
          <Badge variant="outline" className="text-[0.625rem] font-mono">
            v{mod.version}
          </Badge>
          {mod.isTemplate && (
            <Badge variant="secondary" className="text-[0.625rem]">
              Template
            </Badge>
          )}
        </div>

        <p className="text-[0.625rem] text-muted-foreground">
          Geinstalleerd: {formatDate(mod.installedAt)}
        </p>

        <div className="flex gap-[0.375rem] pt-[0.25rem]">
          <Button
            variant="outline"
            size="sm"
            className="text-[0.75rem] h-[1.75rem]"
            onClick={() => onViewHistory(mod)}
          >
            <History className="h-[0.75rem] w-[0.75rem] mr-[0.25rem]" />
            Versies
          </Button>
          {!mod.isTemplate && (
            <Button
              variant="outline"
              size="sm"
              className="text-[0.75rem] h-[1.75rem] text-destructive hover:text-destructive"
              onClick={() => onUninstall(mod.id)}
              disabled={isUninstalling}
            >
              {isUninstalling ? (
                <Loader2 className="h-[0.75rem] w-[0.75rem] mr-[0.25rem] animate-spin" />
              ) : (
                <Trash2 className="h-[0.75rem] w-[0.75rem] mr-[0.25rem]" />
              )}
              Verwijderen
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

/* ---------- Template Card ---------- */

function TemplateCard({
  template,
  onInstall,
  isInstalling,
}: {
  template: PlatformModule;
  onInstall: (id: string) => void;
  isInstalling: boolean;
}) {
  const catCfg = CATEGORY_CONFIG[template.category] ?? CATEGORY_CONFIG.custom;

  return (
    <Card className="hover:shadow-sm transition-shadow border-dashed">
      <CardContent className="p-[0.875rem] space-y-[0.5rem]">
        <div className="flex items-start justify-between gap-[0.5rem]">
          <div className="flex items-center gap-[0.5rem] min-w-0">
            <div className="flex h-[2rem] w-[2rem] shrink-0 items-center justify-center rounded-[var(--radius)] bg-primary/5">
              <Sparkles className="h-[1rem] w-[1rem] text-primary/60" />
            </div>
            <div className="min-w-0">
              <p className="text-[0.875rem] font-medium truncate">{template.displayName}</p>
              <p className="text-[0.75rem] text-muted-foreground font-mono">{template.name}</p>
            </div>
          </div>
        </div>

        {template.description && (
          <p className="text-[0.75rem] text-muted-foreground line-clamp-2">
            {template.description}
          </p>
        )}

        <div className="flex items-center gap-[0.5rem]">
          <Badge variant={catCfg.color} className="text-[0.625rem]">
            {catCfg.label}
          </Badge>
          <Badge variant="outline" className="text-[0.625rem] font-mono">
            v{template.version}
          </Badge>
        </div>

        <Button
          size="sm"
          className="w-full text-[0.75rem] h-[1.75rem] mt-[0.25rem]"
          onClick={() => onInstall(template.id)}
          disabled={isInstalling}
        >
          {isInstalling ? (
            <Loader2 className="h-[0.75rem] w-[0.75rem] mr-[0.25rem] animate-spin" />
          ) : (
            <Download className="h-[0.75rem] w-[0.75rem] mr-[0.25rem]" />
          )}
          Installeren
        </Button>
      </CardContent>
    </Card>
  );
}

/* ---------- Version History Dialog ---------- */

function VersionHistoryDialog({
  mod,
  open,
  onClose,
  onRollback,
  isRollingBack,
}: {
  mod: PlatformModule | null;
  open: boolean;
  onClose: () => void;
  onRollback: (moduleId: string, version: string) => void;
  isRollingBack: boolean;
}) {
  if (!mod) return null;

  const versions = mod.versions ?? [];

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-[28rem]">
        <DialogHeader>
          <DialogTitle className="text-[1rem]">
            Versie geschiedenis — {mod.displayName}
          </DialogTitle>
          <DialogDescription className="text-[0.8125rem]">
            Huidige versie: v{mod.version}. Kies een eerdere versie om terug te draaien.
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[20rem]">
          {versions.length === 0 ? (
            <p className="text-[0.8125rem] text-muted-foreground py-[2rem] text-center">
              Geen versie geschiedenis beschikbaar.
            </p>
          ) : (
            <div className="space-y-[0.5rem]">
              {versions
                .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                .map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between p-[0.625rem] rounded-[var(--radius)] border"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-[0.5rem]">
                        <Badge variant="outline" className="text-[0.625rem] font-mono">
                          v{v.version}
                        </Badge>
                        {v.version === mod.version && (
                          <Badge variant="success" className="text-[0.625rem]">
                            Huidig
                          </Badge>
                        )}
                      </div>
                      {v.changelog && (
                        <p className="text-[0.75rem] text-muted-foreground mt-[0.25rem] line-clamp-2">
                          {v.changelog}
                        </p>
                      )}
                      <p className="text-[0.625rem] text-muted-foreground mt-[0.125rem]">
                        {formatDate(v.createdAt)}
                      </p>
                    </div>

                    {v.version !== mod.version && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-[0.75rem] h-[1.75rem] ml-[0.5rem] shrink-0"
                        onClick={() => onRollback(mod.id, v.version)}
                        disabled={isRollingBack}
                      >
                        {isRollingBack ? (
                          <Loader2 className="h-[0.75rem] w-[0.75rem] mr-[0.25rem] animate-spin" />
                        ) : (
                          <RotateCcw className="h-[0.75rem] w-[0.75rem] mr-[0.25rem]" />
                        )}
                        Terugdraaien
                      </Button>
                    )}
                  </div>
                ))}
            </div>
          )}
        </ScrollArea>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Sluiten
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------- Main Page ---------- */

export default function ModulesPage() {
  const queryClient = useQueryClient();
  const [historyModule, setHistoryModule] = useState<PlatformModule | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [uninstallingId, setUninstallingId] = useState<string | null>(null);
  const [installingId, setInstallingId] = useState<string | null>(null);

  /* Fetch installed modules */
  const { data: modules = [], isLoading: modulesLoading, error: modulesError } = useQuery<PlatformModule[]>({
    queryKey: ['modules'],
    queryFn: async () => {
      const res = await fetch('/api/modules');
      if (!res.ok) throw new Error('Laden mislukt');
      return res.json();
    },
  });

  /* Fetch available templates */
  const { data: templates = [], isLoading: templatesLoading } = useQuery<PlatformModule[]>({
    queryKey: ['modules-templates'],
    queryFn: async () => {
      const res = await fetch('/api/modules/templates');
      if (!res.ok) throw new Error('Laden mislukt');
      return res.json();
    },
  });

  /* Install template */
  const installMutation = useMutation({
    mutationFn: async (templateId: string) => {
      const res = await fetch('/api/modules/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templateId }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? 'Installeren mislukt');
      }
      return res.json();
    },
    onMutate: (id) => setInstallingId(id),
    onSettled: () => {
      setInstallingId(null);
      queryClient.invalidateQueries({ queryKey: ['modules'] });
      queryClient.invalidateQueries({ queryKey: ['modules-templates'] });
    },
  });

  /* Uninstall module */
  const uninstallMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/modules/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? 'Verwijderen mislukt');
      }
      return res.json();
    },
    onMutate: (id) => setUninstallingId(id),
    onSettled: () => {
      setUninstallingId(null);
      queryClient.invalidateQueries({ queryKey: ['modules'] });
    },
  });

  /* Rollback */
  const rollbackMutation = useMutation({
    mutationFn: async ({ moduleId, version }: { moduleId: string; version: string }) => {
      const res = await fetch(`/api/modules/${moduleId}/rollback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetVersion: version }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? 'Rollback mislukt');
      }
      return res.json();
    },
    onSuccess: () => {
      setHistoryOpen(false);
      setHistoryModule(null);
      queryClient.invalidateQueries({ queryKey: ['modules'] });
    },
  });

  /* View version history — fetch full module with versions */
  const handleViewHistory = async (mod: PlatformModule) => {
    try {
      const res = await fetch(`/api/modules/${mod.id}`);
      if (!res.ok) throw new Error();
      const full = await res.json();
      setHistoryModule(full);
      setHistoryOpen(true);
    } catch {
      /* Fallback: show without versions */
      setHistoryModule(mod);
      setHistoryOpen(true);
    }
  };

  /* Split modules into user modules and templates */
  const userModules = modules.filter((m) => !m.isTemplate);
  const installedCount = userModules.filter((m) => m.state === 'installed').length;

  /* Loading state */
  if (modulesLoading) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-4rem)]">
        <Loader2 className="h-[2rem] w-[2rem] animate-spin text-muted-foreground" />
      </div>
    );
  }

  /* Error state */
  if (modulesError) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-4rem)] gap-[1rem] text-muted-foreground">
        <AlertTriangle className="h-[3rem] w-[3rem] opacity-40" />
        <p className="text-[0.875rem]">Modules konden niet worden geladen.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)]">
      {/* Header */}
      <div className="flex items-center justify-between p-[1rem] border-b">
        <div className="flex items-center gap-[0.75rem]">
          <Blocks className="h-[1.25rem] w-[1.25rem] text-primary" />
          <div>
            <h1 className="text-[1.125rem] font-semibold">Modules</h1>
            <p className="text-[0.75rem] text-muted-foreground">
              {installedCount} module{installedCount !== 1 ? 's' : ''} geinstalleerd
            </p>
          </div>
        </div>
      </div>

      {/* Content */}
      <Tabs defaultValue="installed" className="flex-1 flex flex-col">
        <div className="px-[1rem] pt-[0.75rem]">
          <TabsList>
            <TabsTrigger value="installed" className="text-[0.8125rem]">
              <Package className="h-[0.875rem] w-[0.875rem] mr-[0.375rem]" />
              Geinstalleerd ({userModules.length})
            </TabsTrigger>
            <TabsTrigger value="templates" className="text-[0.8125rem]">
              <Sparkles className="h-[0.875rem] w-[0.875rem] mr-[0.375rem]" />
              Templates ({templates.length})
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Installed Modules Tab */}
        <TabsContent value="installed" className="flex-1 m-0">
          <ScrollArea className="h-full">
            <div className="p-[1rem]">
              {userModules.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-[20rem] gap-[1rem] text-muted-foreground">
                  <Package className="h-[3rem] w-[3rem] opacity-30" />
                  <p className="text-[0.875rem]">
                    Nog geen modules geinstalleerd. Kijk bij Templates om te beginnen.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[0.75rem]">
                  {userModules.map((mod) => (
                    <ModuleCard
                      key={mod.id}
                      mod={mod}
                      onViewHistory={handleViewHistory}
                      onUninstall={(id) => uninstallMutation.mutate(id)}
                      isUninstalling={uninstallingId === mod.id}
                    />
                  ))}
                </div>
              )}
            </div>
          </ScrollArea>
        </TabsContent>

        {/* Templates Tab */}
        <TabsContent value="templates" className="flex-1 m-0">
          <ScrollArea className="h-full">
            <div className="p-[1rem]">
              {templatesLoading ? (
                <div className="flex items-center justify-center h-[20rem]">
                  <Loader2 className="h-[2rem] w-[2rem] animate-spin text-muted-foreground" />
                </div>
              ) : templates.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-[20rem] gap-[1rem] text-muted-foreground">
                  <Sparkles className="h-[3rem] w-[3rem] opacity-30" />
                  <p className="text-[0.875rem]">
                    Geen templates beschikbaar. Gebruik de seed functie om basis templates aan te maken.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[0.75rem]">
                  {templates.map((template) => (
                    <TemplateCard
                      key={template.id}
                      template={template}
                      onInstall={(id) => installMutation.mutate(id)}
                      isInstalling={installingId === template.id}
                    />
                  ))}
                </div>
              )}
            </div>
          </ScrollArea>
        </TabsContent>
      </Tabs>

      {/* Version History Dialog */}
      <VersionHistoryDialog
        mod={historyModule}
        open={historyOpen}
        onClose={() => {
          setHistoryOpen(false);
          setHistoryModule(null);
        }}
        onRollback={(moduleId, version) =>
          rollbackMutation.mutate({ moduleId, version })
        }
        isRollingBack={rollbackMutation.isPending}
      />
    </div>
  );
}
