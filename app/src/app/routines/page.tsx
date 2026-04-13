'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Clock,
  Plus,
  Play,
  Pause,
  Trash2,
  Bot,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Loader2,
} from 'lucide-react';
import { CRON_PRESETS } from '@/lib/cron';

/* ----- Types ----- */

interface Agent {
  id: string;
  name: string;
  title: string | null;
  icon: string | null;
}

interface RoutineTrigger {
  id: string;
  kind: string;
  label: string | null;
  enabled: boolean;
  cronExpression: string | null;
  nextRunAt: string | null;
  lastFiredAt: string | null;
  lastResult: string | null;
}

interface Routine {
  id: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  concurrencyPolicy: string;
  assigneeAgentId: string;
  assigneeAgent: Agent | null;
  triggers: RoutineTrigger[];
  lastTriggeredAt: string | null;
  lastEnqueuedAt: string | null;
  createdAt: string;
}

interface Run {
  id: string;
  task: string;
  status: string;
  output: string | null;
  error: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
}

/* ----- Helpers ----- */

function formatRelative(dateStr: string | null): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  const diff = Date.now() - d.getTime();
  if (diff < 60_000) return 'Zojuist';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m geleden`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}u geleden`;
  return d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' });
}

function formatNext(dateStr: string | null): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  const diff = d.getTime() - Date.now();
  if (diff < 0) return 'Over verloop';
  if (diff < 60_000) return 'Nu';
  if (diff < 3_600_000) return `Over ${Math.floor(diff / 60_000)}m`;
  if (diff < 86_400_000) return `Over ${Math.floor(diff / 3_600_000)}u`;
  return d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function statusBadge(status: string) {
  if (status === 'active') return <Badge className="bg-green-500/20 text-green-400 border-green-500/30">Actief</Badge>;
  if (status === 'paused') return <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30">Gepauzeerd</Badge>;
  return <Badge variant="secondary">Gearchiveerd</Badge>;
}

function runStatusIcon(status: string) {
  if (status === 'SUCCEEDED') return <CheckCircle2 className="w-4 h-4 text-green-400" />;
  if (status === 'FAILED') return <XCircle className="w-4 h-4 text-red-400" />;
  if (status === 'RUNNING') return <Loader2 className="w-4 h-4 text-blue-400 animate-spin" />;
  return <Clock className="w-4 h-4 text-muted-foreground" />;
}

/* ----- Main Page ----- */

export default function RoutinesPage() {
  const qc = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const { data: routines = [], isLoading } = useQuery<Routine[]>({
    queryKey: ['routines'],
    queryFn: () => fetch('/api/routines').then((r) => r.json()),
    refetchInterval: 30_000,
  });

  const { data: agents = [] } = useQuery<Agent[]>({
    queryKey: ['agents-list'],
    queryFn: () => fetch('/api/agents').then((r) => r.json()),
  });

  const toggleStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      fetch(`/api/routines/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      }).then((r) => r.json()),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['routines'] }),
  });

  const deleteRoutine = useMutation({
    mutationFn: (id: string) => fetch(`/api/routines/${id}`, { method: 'DELETE' }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['routines'] }); setDeleteConfirm(null); },
  });

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Clock className="w-6 h-6 text-primary" />
            Automatische Taken
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Automatische terugkerende taken voor jouw AI assistenten
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="w-4 h-4 mr-2" />
          Nieuwe routine
        </Button>
      </div>

      {/* Empty state */}
      {!isLoading && routines.length === 0 && (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center">
            <Clock className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-40" />
            <h3 className="font-semibold mb-1">Nog geen routines</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Maak een routine aan om een assistent automatisch taken te laten uitvoeren.
            </p>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Eerste routine aanmaken
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Loading */}
      {isLoading && (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <Card key={n} className="animate-pulse">
              <CardContent className="h-20" />
            </Card>
          ))}
        </div>
      )}

      {/* Routine list */}
      <div className="space-y-3">
        {routines.map((routine) => (
          <RoutineCard
            key={routine.id}
            routine={routine}
            expanded={expandedId === routine.id}
            onToggleExpand={() => setExpandedId(expandedId === routine.id ? null : routine.id)}
            onToggleStatus={() =>
              toggleStatus.mutate({ id: routine.id, status: routine.status === 'active' ? 'paused' : 'active' })
            }
            onDelete={() => setDeleteConfirm(routine.id)}
          />
        ))}
      </div>

      {/* Create dialog */}
      <CreateRoutineDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        agents={agents}
        onCreated={() => { qc.invalidateQueries({ queryKey: ['routines'] }); setCreateOpen(false); }}
      />

      {/* Delete confirm */}
      <Dialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Routine verwijderen?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Weet je het zeker? Dit kan niet ongedaan gemaakt worden. De uitvoeringsgeschiedenis blijft bewaard.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirm(null)}>Annuleren</Button>
            <Button
              variant="destructive"
              disabled={deleteRoutine.isPending}
              onClick={() => deleteConfirm && deleteRoutine.mutate(deleteConfirm)}
            >
              {deleteRoutine.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Verwijderen'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ----- Routine Card ----- */

function RoutineCard({
  routine,
  expanded,
  onToggleExpand,
  onToggleStatus,
  onDelete,
}: {
  routine: Routine;
  expanded: boolean;
  onToggleExpand: () => void;
  onToggleStatus: () => void;
  onDelete: () => void;
}) {
  const cronTrigger = routine.triggers.find((t) => t.kind === 'cron' && t.enabled);

  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="mt-0.5 p-2 rounded-lg bg-primary/10">
              <Clock className="w-4 h-4 text-primary" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <CardTitle className="text-base">{routine.title}</CardTitle>
                {statusBadge(routine.status)}
              </div>
              {routine.description && (
                <p className="text-sm text-muted-foreground mt-0.5 truncate">{routine.description}</p>
              )}
              <div className="flex items-center gap-4 mt-1.5 text-xs text-muted-foreground flex-wrap">
                {routine.assigneeAgent && (
                  <span className="flex items-center gap-1">
                    <Bot className="w-3 h-3" />
                    {routine.assigneeAgent.name}
                  </span>
                )}
                {cronTrigger?.cronExpression && (
                  <span className="flex items-center gap-1 font-mono">
                    <Clock className="w-3 h-3" />
                    {cronTrigger.cronExpression}
                  </span>
                )}
                {cronTrigger?.nextRunAt && (
                  <span className="flex items-center gap-1">
                    <RefreshCw className="w-3 h-3" />
                    Volgende: {formatNext(cronTrigger.nextRunAt)}
                  </span>
                )}
                {routine.lastTriggeredAt && (
                  <span>Laatste: {formatRelative(routine.lastTriggeredAt)}</span>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <Button
              variant="ghost"
              size="sm"
              onClick={onToggleStatus}
              title={routine.status === 'active' ? 'Pauzeren' : 'Activeren'}
            >
              {routine.status === 'active' ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </Button>
            <Button variant="ghost" size="sm" onClick={onDelete} className="text-destructive hover:text-destructive">
              <Trash2 className="w-4 h-4" />
            </Button>
            <Button variant="ghost" size="sm" onClick={onToggleExpand}>
              {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </Button>
          </div>
        </div>
      </CardHeader>

      {expanded && <RoutineDetail routineId={routine.id} />}
    </Card>
  );
}

/* ----- Routine Detail (runs history) ----- */

function RoutineDetail({ routineId }: { routineId: string }) {
  const { data: runs = [], isLoading } = useQuery<Run[]>({
    queryKey: ['routine-runs', routineId],
    queryFn: () => fetch(`/api/routines/${routineId}/runs`).then((r) => r.json()),
  });

  return (
    <CardContent className="pt-0 border-t">
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-3 mt-3">
        Uitvoeringshistorie
      </p>
      {isLoading && <p className="text-sm text-muted-foreground">Laden...</p>}
      {!isLoading && runs.length === 0 && (
        <p className="text-sm text-muted-foreground">Nog geen uitvoeringen.</p>
      )}
      <div className="space-y-2">
        {runs.map((run) => (
          <div key={run.id} className="flex items-center gap-3 text-sm py-1.5 border-b last:border-0">
            {runStatusIcon(run.status)}
            <div className="flex-1 min-w-0">
              <span className="text-muted-foreground text-xs">{formatRelative(run.createdAt)}</span>
              {run.output && (
                <p className="text-xs text-muted-foreground truncate mt-0.5">{run.output.slice(0, 100)}</p>
              )}
              {run.error && (
                <p className="text-xs text-red-400 truncate mt-0.5">{run.error.slice(0, 100)}</p>
              )}
            </div>
            <Badge variant="outline" className="text-xs shrink-0">
              {run.status === 'SUCCEEDED' ? 'Geslaagd' :
               run.status === 'FAILED' ? 'Mislukt' :
               run.status === 'RUNNING' ? 'Bezig' : 'Wacht'}
            </Badge>
          </div>
        ))}
      </div>
    </CardContent>
  );
}

/* ----- Create Routine Dialog ----- */

function CreateRoutineDialog({
  open,
  onClose,
  agents,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  agents: Agent[];
  onCreated: () => void;
}) {
  const [form, setForm] = useState({
    title: '',
    description: '',
    assigneeAgentId: '',
    cronPreset: '0 9 * * 1-5',
    cronCustom: '',
    useCustom: false,
    priority: 'medium',
  });
  const [error, setError] = useState('');

  const create = useMutation({
    mutationFn: (data: Record<string, unknown>) =>
      fetch('/api/routines', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }).then(async (r) => {
        if (!r.ok) {
          const err = await r.json();
          throw new Error(err.error ?? 'Onbekende fout');
        }
        return r.json();
      }),
    onSuccess: onCreated,
    onError: (err: Error) => setError(err.message),
  });

  const cronExpression = form.useCustom ? form.cronCustom : form.cronPreset;

  const handleSubmit = () => {
    setError('');
    if (!form.title.trim()) { setError('Naam is verplicht'); return; }
    if (!form.assigneeAgentId) { setError('Selecteer een assistent'); return; }
    if (!cronExpression.trim()) { setError('Stel een tijdschema in'); return; }

    create.mutate({
      title: form.title,
      description: form.description || undefined,
      assigneeAgentId: form.assigneeAgentId,
      priority: form.priority,
      cronExpression,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Nieuwe routine aanmaken</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {error && (
            <p className="text-sm text-red-400 bg-red-500/10 rounded-lg p-3">{error}</p>
          )}

          <div className="space-y-1.5">
            <label className="text-sm font-medium">Naam</label>
            <Input
              placeholder="Bijv. Weekelijkse nieuwsbrief schrijven"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium">Omschrijving <span className="text-muted-foreground">(optioneel)</span></label>
            <Textarea
              placeholder="Wat moet de assistent doen bij elke uitvoering?"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              rows={3}
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium">Assistent</label>
            <Select value={form.assigneeAgentId} onValueChange={(v) => setForm((f) => ({ ...f, assigneeAgentId: v }))}>
              <SelectTrigger>
                <SelectValue placeholder="Kies een assistent" />
              </SelectTrigger>
              <SelectContent>
                {agents.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    <span className="flex items-center gap-2">
                      <Bot className="w-3.5 h-3.5" />
                      {a.name}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium">Tijdschema</label>
            {!form.useCustom ? (
              <Select
                value={form.cronPreset}
                onValueChange={(v) => setForm((f) => ({ ...f, cronPreset: v }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CRON_PRESETS.map((p) => (
                    <SelectItem key={p.value} value={p.value}>
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input
                placeholder="Bijv. 0 9 * * 1-5 (werkdagen 9:00)"
                value={form.cronCustom}
                onChange={(e) => setForm((f) => ({ ...f, cronCustom: e.target.value }))}
                className="font-mono text-sm"
              />
            )}
            <button
              type="button"
              className="text-xs text-muted-foreground hover:text-foreground underline"
              onClick={() => setForm((f) => ({ ...f, useCustom: !f.useCustom, cronCustom: f.cronPreset }))}
            >
              {form.useCustom ? 'Terug naar keuzemenu' : 'Eigen cron patroon invoeren'}
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium">Prioriteit</label>
            <Select value={form.priority} onValueChange={(v) => setForm((f) => ({ ...f, priority: v }))}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="low">Laag</SelectItem>
                <SelectItem value="medium">Normaal</SelectItem>
                <SelectItem value="high">Hoog</SelectItem>
                <SelectItem value="critical">Kritiek</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Annuleren</Button>
          <Button onClick={handleSubmit} disabled={create.isPending}>
            {create.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
            Routine aanmaken
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
