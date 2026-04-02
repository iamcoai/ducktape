'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  ChevronRight,
  Target,
  Plus,
  Loader2,
  AlertCircle,
  Pencil,
  Trash2,
} from 'lucide-react';
import { cn } from '@/lib/utils';

/* ---------- Types ---------- */

type GoalLevel = 'company' | 'team' | 'agent' | 'task';
type GoalStatus = 'planned' | 'active' | 'achieved' | 'cancelled';

interface Goal {
  id: string;
  title: string;
  description: string | null;
  level: GoalLevel;
  status: GoalStatus;
  parentId: string | null;
  ownerAgentId: string | null;
  createdAt: string;
  updatedAt: string;
}

/* ---------- Helpers ---------- */

const LEVEL_LABELS: Record<GoalLevel, string> = {
  company: 'Bedrijf',
  team: 'Team',
  agent: 'Agent',
  task: 'Taak',
};

const LEVEL_COLORS: Record<GoalLevel, string> = {
  company: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  team: 'bg-blue-500/15 text-blue-700 dark:text-blue-300',
  agent: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  task: 'bg-orange-500/15 text-orange-700 dark:text-orange-300',
};

const STATUS_CONFIG: Record<GoalStatus, { label: string; variant: 'default' | 'secondary' | 'outline' | 'success' | 'destructive' }> = {
  planned: { label: 'Gepland', variant: 'outline' },
  active: { label: 'Actief', variant: 'default' },
  achieved: { label: 'Behaald', variant: 'success' },
  cancelled: { label: 'Geannuleerd', variant: 'destructive' },
};

/* ---------- GoalNode (tree item) ---------- */

function GoalNode({
  goal,
  allGoals,
  depth,
  onEdit,
  onDelete,
}: {
  goal: Goal;
  allGoals: Goal[];
  depth: number;
  onEdit: (g: Goal) => void;
  onDelete: (id: string) => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const children = allGoals.filter((g) => g.parentId === goal.id);
  const hasChildren = children.length > 0;
  const statusCfg = STATUS_CONFIG[goal.status];

  return (
    <div>
      <div
        className="flex items-center gap-[0.5rem] px-[0.75rem] py-[0.5rem] hover:bg-accent/50 group cursor-default"
        style={{ paddingLeft: `${depth * 1.25 + 0.75}rem` }}
      >
        {/* Expand toggle */}
        {hasChildren ? (
          <button
            className="p-[0.125rem] rounded hover:bg-accent"
            onClick={() => setExpanded(!expanded)}
          >
            <ChevronRight
              className={cn('h-[0.875rem] w-[0.875rem] transition-transform text-muted-foreground', expanded && 'rotate-90')}
            />
          </button>
        ) : (
          <span className="w-[1rem]" />
        )}

        {/* Level badge */}
        <span className={cn('text-[0.625rem] font-semibold px-[0.375rem] py-[0.0625rem] rounded uppercase tracking-wider', LEVEL_COLORS[goal.level])}>
          {LEVEL_LABELS[goal.level]}
        </span>

        {/* Title */}
        <span className="flex-1 text-[0.875rem] truncate">{goal.title}</span>

        {/* Status badge */}
        <Badge variant={statusCfg.variant} className="text-[0.625rem] shrink-0">
          {statusCfg.label}
        </Badge>

        {/* Actions (on hover) */}
        <div className="flex gap-[0.25rem] opacity-0 group-hover:opacity-100 transition-opacity">
          <Button
            variant="ghost"
            size="icon"
            className="h-[1.5rem] w-[1.5rem]"
            onClick={() => onEdit(goal)}
          >
            <Pencil className="h-[0.75rem] w-[0.75rem]" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-[1.5rem] w-[1.5rem] text-destructive hover:text-destructive"
            onClick={() => onDelete(goal.id)}
          >
            <Trash2 className="h-[0.75rem] w-[0.75rem]" />
          </Button>
        </div>
      </div>

      {hasChildren && expanded && (
        <div className="border-l ml-[2rem]">
          {children.map((child) => (
            <GoalNode
              key={child.id}
              goal={child}
              allGoals={allGoals}
              depth={depth + 1}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- GoalTree ---------- */

function GoalTree({
  goals,
  onEdit,
  onDelete,
}: {
  goals: Goal[];
  onEdit: (g: Goal) => void;
  onDelete: (id: string) => void;
}) {
  const goalIds = new Set(goals.map((g) => g.id));
  const roots = goals.filter((g) => !g.parentId || !goalIds.has(g.parentId));

  if (roots.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-[6rem] text-muted-foreground gap-[1rem]">
        <Target className="h-[3rem] w-[3rem] opacity-30" />
        <p className="text-[0.875rem]">Nog geen doelen. Klik op &quot;Nieuw doel&quot; om er een aan te maken.</p>
      </div>
    );
  }

  return (
    <div className="border border-border rounded-[var(--radius)] py-[0.25rem]">
      {roots.map((root) => (
        <GoalNode
          key={root.id}
          goal={root}
          allGoals={goals}
          depth={0}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}

/* ---------- Goal Form Dialog ---------- */

interface GoalFormData {
  title: string;
  description: string;
  level: GoalLevel;
  status: GoalStatus;
  parentId: string;
}

const DEFAULT_FORM: GoalFormData = {
  title: '',
  description: '',
  level: 'task',
  status: 'planned',
  parentId: '',
};

function GoalDialog({
  open,
  onOpenChange,
  editingGoal,
  form,
  setForm,
  goals,
  onSubmit,
  submitting,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingGoal: Goal | null;
  form: GoalFormData;
  setForm: (f: GoalFormData) => void;
  goals: Goal[];
  onSubmit: () => void;
  submitting: boolean;
}) {
  const parentOptions = goals.filter((g) => !editingGoal || g.id !== editingGoal.id);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[28rem]">
        <DialogHeader>
          <DialogTitle>{editingGoal ? 'Doel bewerken' : 'Nieuw doel'}</DialogTitle>
          <DialogDescription>
            {editingGoal ? 'Pas de details van dit doel aan.' : 'Maak een nieuw doel aan voor jouw organisatie.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-[0.875rem]">
          <div className="space-y-[0.375rem]">
            <label className="text-[0.875rem] font-medium">Titel</label>
            <Input
              placeholder="bijv. Verdubbel omzet dit kwartaal"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>

          <div className="space-y-[0.375rem]">
            <label className="text-[0.875rem] font-medium">Beschrijving</label>
            <Textarea
              placeholder="Optionele toelichting..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="min-h-[4rem]"
            />
          </div>

          <div className="grid grid-cols-2 gap-[0.75rem]">
            <div className="space-y-[0.375rem]">
              <label className="text-[0.875rem] font-medium">Niveau</label>
              <Select
                value={form.level}
                onValueChange={(v) => setForm({ ...form, level: v as GoalLevel })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.entries(LEVEL_LABELS) as [GoalLevel, string][]).map(([val, label]) => (
                    <SelectItem key={val} value={val}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-[0.375rem]">
              <label className="text-[0.875rem] font-medium">Status</label>
              <Select
                value={form.status}
                onValueChange={(v) => setForm({ ...form, status: v as GoalStatus })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.entries(STATUS_CONFIG) as [GoalStatus, { label: string }][]).map(([val, cfg]) => (
                    <SelectItem key={val} value={val}>{cfg.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-[0.375rem]">
            <label className="text-[0.875rem] font-medium">Bovenliggend doel</label>
            <Select
              value={form.parentId}
              onValueChange={(v) => setForm({ ...form, parentId: v === '__none__' ? '' : v })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Geen (top-niveau)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">Geen (top-niveau)</SelectItem>
                {parentOptions.map((g) => (
                  <SelectItem key={g.id} value={g.id}>
                    {g.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            Annuleren
          </Button>
          <Button
            onClick={onSubmit}
            disabled={submitting || !form.title.trim()}
          >
            {submitting && <Loader2 className="h-[1rem] w-[1rem] mr-[0.375rem] animate-spin" />}
            {editingGoal ? 'Opslaan' : 'Aanmaken'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------- Main Page ---------- */

export default function GoalsPage() {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [form, setForm] = useState<GoalFormData>(DEFAULT_FORM);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const { data, isLoading, error } = useQuery<Goal[]>({
    queryKey: ['paperclip-goals'],
    queryFn: async () => {
      const res = await fetch('/api/paperclip/goals');
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? 'Laden mislukt');
      }
      return res.json();
    },
    refetchInterval: 60_000,
  });

  const createMutation = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const res = await fetch('/api/paperclip/goals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('Aanmaken mislukt');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['paperclip-goals'] });
      setDialogOpen(false);
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: Record<string, unknown> }) => {
      const res = await fetch(`/api/paperclip/goals/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('Bijwerken mislukt');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['paperclip-goals'] });
      setDialogOpen(false);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/paperclip/goals/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Verwijderen mislukt');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['paperclip-goals'] });
      setDeleteConfirmId(null);
    },
  });

  function openCreate() {
    setEditingGoal(null);
    setForm(DEFAULT_FORM);
    setDialogOpen(true);
  }

  function openEdit(goal: Goal) {
    setEditingGoal(goal);
    setForm({
      title: goal.title,
      description: goal.description ?? '',
      level: goal.level,
      status: goal.status,
      parentId: goal.parentId ?? '',
    });
    setDialogOpen(true);
  }

  function handleSubmit() {
    if (!form.title.trim()) return;
    const payload: Record<string, unknown> = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      level: form.level,
      status: form.status,
      parentId: form.parentId || null,
    };
    if (editingGoal) {
      updateMutation.mutate({ id: editingGoal.id, payload });
    } else {
      createMutation.mutate(payload);
    }
  }

  const goals = data ?? [];
  const isSubmitting = createMutation.isPending || updateMutation.isPending;
  const activeGoals = goals.filter((g) => g.status === 'active').length;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between p-[1rem] border-b">
        <div>
          <h1 className="text-[1.5rem] font-bold tracking-tight flex items-center gap-[0.5rem]">
            <Target className="h-[1.5rem] w-[1.5rem] text-primary" />
            Doelen
          </h1>
          <p className="text-[0.875rem] text-muted-foreground">
            Bedrijf → Team → Agent → Taak — de hiërarchie van jouw organisatie
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-[1rem] w-[1rem] mr-[0.375rem]" />
          Nieuw doel
        </Button>
      </div>

      {/* Stats bar */}
      {goals.length > 0 && (
        <div className="flex gap-[1.5rem] px-[1rem] py-[0.75rem] border-b bg-muted/30">
          <div className="text-[0.8125rem]">
            <span className="font-semibold">{goals.length}</span>
            <span className="text-muted-foreground ml-[0.25rem]">totaal</span>
          </div>
          <div className="text-[0.8125rem]">
            <span className="font-semibold text-emerald-600">{activeGoals}</span>
            <span className="text-muted-foreground ml-[0.25rem]">actief</span>
          </div>
          <div className="text-[0.8125rem]">
            <span className="font-semibold text-violet-600">
              {goals.filter((g) => g.level === 'company').length}
            </span>
            <span className="text-muted-foreground ml-[0.25rem]">bedrijfsdoelen</span>
          </div>
        </div>
      )}

      {/* Content */}
      <div className="flex-1 overflow-auto p-[1rem]">
        {isLoading && (
          <div className="flex items-center justify-center py-[6rem]">
            <Loader2 className="h-[2rem] w-[2rem] animate-spin text-muted-foreground" />
          </div>
        )}
        {error && (
          <div className="flex items-center gap-[0.5rem] p-[1rem] bg-destructive/10 text-destructive rounded-[var(--radius)]">
            <AlertCircle className="h-[1rem] w-[1rem] shrink-0" />
            <p className="text-[0.875rem]">
              Paperclip is niet beschikbaar. Controleer of het platform actief is.
            </p>
          </div>
        )}
        {!isLoading && !error && (
          <GoalTree goals={goals} onEdit={openEdit} onDelete={setDeleteConfirmId} />
        )}
      </div>

      {/* Create/Edit Dialog */}
      <GoalDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editingGoal={editingGoal}
        form={form}
        setForm={setForm}
        goals={goals}
        onSubmit={handleSubmit}
        submitting={isSubmitting}
      />

      {/* Delete Confirm Dialog */}
      <Dialog open={!!deleteConfirmId} onOpenChange={(open) => !open && setDeleteConfirmId(null)}>
        <DialogContent className="max-w-[24rem]">
          <DialogHeader>
            <DialogTitle>Doel verwijderen</DialogTitle>
            <DialogDescription>
              Weet je het zeker? Dit doel en alle onderliggende doelen worden permanent verwijderd.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirmId(null)}>
              Annuleren
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteConfirmId && deleteMutation.mutate(deleteConfirmId)}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending && (
                <Loader2 className="h-[1rem] w-[1rem] mr-[0.375rem] animate-spin" />
              )}
              Verwijderen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
