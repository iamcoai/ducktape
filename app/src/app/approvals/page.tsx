'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  CheckCircle2,
  XCircle,
  Clock,
  ShieldCheck,
  Loader2,
  AlertCircle,
  Bot,
} from 'lucide-react';

/* ---------- Types ---------- */

interface PaperclipApproval {
  id: string;
  type: 'hire_agent' | 'approve_ceo_strategy' | 'budget_override_required';
  requestedByAgentId: string | null;
  requestedByUserId: string | null;
  status: 'pending' | 'revision_requested' | 'approved' | 'rejected' | 'cancelled';
  payload: Record<string, unknown> | null;
  decisionNote: string | null;
  decidedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/* ---------- Helpers ---------- */

const TYPE_LABELS: Record<PaperclipApproval['type'], string> = {
  hire_agent: 'Nieuwe agent inhuren',
  approve_ceo_strategy: 'CEO strategie goedkeuren',
  budget_override_required: 'Budget overschrijding',
};

const STATUS_CONFIG: Record<
  PaperclipApproval['status'],
  { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' | 'success'; icon: React.ReactNode }
> = {
  pending: {
    label: 'In afwachting',
    variant: 'default',
    icon: <Clock className="h-[0.875rem] w-[0.875rem]" />,
  },
  revision_requested: {
    label: 'Revisie gevraagd',
    variant: 'secondary',
    icon: <Clock className="h-[0.875rem] w-[0.875rem]" />,
  },
  approved: {
    label: 'Goedgekeurd',
    variant: 'success',
    icon: <CheckCircle2 className="h-[0.875rem] w-[0.875rem]" />,
  },
  rejected: {
    label: 'Afgewezen',
    variant: 'destructive',
    icon: <XCircle className="h-[0.875rem] w-[0.875rem]" />,
  },
  cancelled: {
    label: 'Geannuleerd',
    variant: 'outline',
    icon: <XCircle className="h-[0.875rem] w-[0.875rem]" />,
  },
};

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'zojuist';
  if (mins < 60) return `${mins} min geleden`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} uur geleden`;
  return `${Math.floor(hours / 24)} dagen geleden`;
}

function payloadSummary(approval: PaperclipApproval): string {
  const p = approval.payload;
  if (!p) return '';
  if (approval.type === 'hire_agent') {
    const name = (p.agentName ?? p.name) as string | undefined;
    const role = p.role as string | undefined;
    return [name, role].filter(Boolean).join(' — ');
  }
  if (approval.type === 'budget_override_required') {
    const amount = p.requestedBudget ?? p.amount;
    return amount ? `Gevraagd budget: €${amount}` : '';
  }
  return '';
}

/* ---------- ApprovalCard ---------- */

function ApprovalCard({
  approval,
  onApprove,
  onReject,
}: {
  approval: PaperclipApproval;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
}) {
  const cfg = STATUS_CONFIG[approval.status];
  const isPending =
    approval.status === 'pending' || approval.status === 'revision_requested';
  const canAct = isPending && approval.type !== 'budget_override_required';
  const summary = payloadSummary(approval);

  return (
    <Card className="transition-shadow hover:shadow-sm">
      <CardContent className="p-[1rem] space-y-[0.75rem]">
        {/* Header row */}
        <div className="flex items-start justify-between gap-[0.75rem]">
          <div className="flex items-center gap-[0.5rem] min-w-0">
            <Bot className="h-[1rem] w-[1rem] text-muted-foreground shrink-0" />
            <div className="min-w-0">
              <p className="text-[0.875rem] font-medium truncate">
                {TYPE_LABELS[approval.type]}
              </p>
              {summary && (
                <p className="text-[0.75rem] text-muted-foreground truncate">
                  {summary}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-[0.375rem] shrink-0">
            {cfg.icon}
            <Badge variant={cfg.variant} className="text-[0.6875rem]">
              {cfg.label}
            </Badge>
          </div>
        </div>

        {/* Decision note */}
        {approval.decisionNote && (
          <p className="text-[0.75rem] text-muted-foreground italic border-l-[0.1875rem] border-muted pl-[0.5rem]">
            {approval.decisionNote}
          </p>
        )}

        {/* Meta + actions */}
        <div className="flex items-center justify-between">
          <span className="text-[0.75rem] text-muted-foreground">
            {timeAgo(approval.createdAt)}
          </span>
          {canAct && (
            <div className="flex gap-[0.5rem]">
              <Button
                size="sm"
                className="h-[1.75rem] text-[0.75rem] bg-green-700 hover:bg-green-600 text-white"
                onClick={() => onApprove(approval.id)}
              >
                <CheckCircle2 className="h-[0.75rem] w-[0.75rem] mr-[0.25rem]" />
                Goedkeuren
              </Button>
              <Button
                size="sm"
                variant="destructive"
                className="h-[1.75rem] text-[0.75rem]"
                onClick={() => onReject(approval.id)}
              >
                <XCircle className="h-[0.75rem] w-[0.75rem] mr-[0.25rem]" />
                Afwijzen
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

/* ---------- Main Page ---------- */

export default function ApprovalsPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'pending' | 'all'>('pending');
  const [actionId, setActionId] = useState<string | null>(null);
  const [actionType, setActionType] = useState<'approve' | 'reject' | null>(null);
  const [note, setNote] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const { data, isLoading, error } = useQuery<PaperclipApproval[]>({
    queryKey: ['paperclip-approvals'],
    queryFn: async () => {
      const res = await fetch('/api/paperclip/approvals');
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? 'Laden mislukt');
      }
      return res.json();
    },
    refetchInterval: 30_000,
  });

  const approveMutation = useMutation({
    mutationFn: async ({ id, decisionNote }: { id: string; decisionNote: string }) => {
      const res = await fetch(`/api/paperclip/approvals/${id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decisionNote: decisionNote || undefined }),
      });
      if (!res.ok) throw new Error('Goedkeuren mislukt');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['paperclip-approvals'] });
      closeDialog();
    },
    onError: (err: unknown) => setActionError(err instanceof Error ? err.message : 'Er ging iets mis'),
  });

  const rejectMutation = useMutation({
    mutationFn: async ({ id, decisionNote }: { id: string; decisionNote: string }) => {
      const res = await fetch(`/api/paperclip/approvals/${id}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decisionNote: decisionNote || undefined }),
      });
      if (!res.ok) throw new Error('Afwijzen mislukt');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['paperclip-approvals'] });
      closeDialog();
    },
    onError: (err: unknown) => setActionError(err instanceof Error ? err.message : 'Er ging iets mis'),
  });

  function openApprove(id: string) {
    setActionId(id);
    setActionType('approve');
    setNote('');
    setActionError(null);
  }

  function openReject(id: string) {
    setActionId(id);
    setActionType('reject');
    setNote('');
    setActionError(null);
  }

  function closeDialog() {
    setActionId(null);
    setActionType(null);
    setNote('');
    setActionError(null);
  }

  function submitAction() {
    if (!actionId || !actionType) return;
    if (actionType === 'approve') {
      approveMutation.mutate({ id: actionId, decisionNote: note });
    } else {
      rejectMutation.mutate({ id: actionId, decisionNote: note });
    }
  }

  const allApprovals = data ?? [];
  const pendingApprovals = allApprovals.filter(
    (a) => a.status === 'pending' || a.status === 'revision_requested',
  );
  const displayed = activeTab === 'pending' ? pendingApprovals : allApprovals;
  const isPending = approveMutation.isPending || rejectMutation.isPending;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between p-[1rem] border-b">
        <div>
          <h1 className="text-[1.5rem] font-bold tracking-tight flex items-center gap-[0.5rem]">
            <ShieldCheck className="h-[1.5rem] w-[1.5rem] text-primary" />
            Goedkeuringen
          </h1>
          <p className="text-[0.875rem] text-muted-foreground">
            Beheer AI-agent verzoeken die jouw goedkeuring vereisen
          </p>
        </div>
        {pendingApprovals.length > 0 && (
          <Badge variant="destructive" className="text-[0.875rem] px-[0.75rem] py-[0.25rem]">
            {pendingApprovals.length} wacht op jou
          </Badge>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-[1rem]">
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'pending' | 'all')}>
          <TabsList className="mb-[1rem]">
            <TabsTrigger value="pending">
              In afwachting
              {pendingApprovals.length > 0 && (
                <span className="ml-[0.5rem] bg-destructive text-destructive-foreground text-[0.6875rem] rounded-full px-[0.375rem] py-[0.0625rem] font-bold">
                  {pendingApprovals.length}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="all">Alle</TabsTrigger>
          </TabsList>

          <TabsContent value="pending" className="space-y-[0.75rem]">
            {isLoading && (
              <div className="flex items-center justify-center py-[4rem]">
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
            {!isLoading && !error && pendingApprovals.length === 0 && (
              <div className="flex flex-col items-center justify-center py-[6rem] text-muted-foreground gap-[1rem]">
                <CheckCircle2 className="h-[3rem] w-[3rem] opacity-30" />
                <p className="text-[0.875rem]">Geen verzoeken in afwachting. Alles is bijgewerkt!</p>
              </div>
            )}
            {pendingApprovals.map((a) => (
              <ApprovalCard
                key={a.id}
                approval={a}
                onApprove={openApprove}
                onReject={openReject}
              />
            ))}
          </TabsContent>

          <TabsContent value="all" className="space-y-[0.75rem]">
            {isLoading && (
              <div className="flex items-center justify-center py-[4rem]">
                <Loader2 className="h-[2rem] w-[2rem] animate-spin text-muted-foreground" />
              </div>
            )}
            {error && (
              <div className="flex items-center gap-[0.5rem] p-[1rem] bg-destructive/10 text-destructive rounded-[var(--radius)]">
                <AlertCircle className="h-[1rem] w-[1rem] shrink-0" />
                <p className="text-[0.875rem]">
                  Paperclip is niet beschikbaar.
                </p>
              </div>
            )}
            {!isLoading && !error && allApprovals.length === 0 && (
              <div className="flex flex-col items-center justify-center py-[6rem] text-muted-foreground gap-[1rem]">
                <ShieldCheck className="h-[3rem] w-[3rem] opacity-30" />
                <p className="text-[0.875rem]">Nog geen goedkeuringen. Klik op Agents om agents in te stellen.</p>
              </div>
            )}
            {displayed.map((a) => (
              <ApprovalCard
                key={a.id}
                approval={a}
                onApprove={openApprove}
                onReject={openReject}
              />
            ))}
          </TabsContent>
        </Tabs>
      </div>

      {/* Approve/Reject Dialog */}
      <Dialog open={!!actionId} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent className="max-w-[28rem]">
          <DialogHeader>
            <DialogTitle>
              {actionType === 'approve' ? 'Verzoek goedkeuren' : 'Verzoek afwijzen'}
            </DialogTitle>
            <DialogDescription>
              {actionType === 'approve'
                ? 'Je staat op het punt dit verzoek goed te keuren. Voeg optioneel een opmerking toe.'
                : 'Je staat op het punt dit verzoek af te wijzen. Leg uit waarom zodat de agent het begrijpt.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-[0.75rem]">
            <Textarea
              placeholder={
                actionType === 'approve'
                  ? 'Optionele opmerking...'
                  : 'Reden voor afwijzing (aanbevolen)...'
              }
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="min-h-[5rem]"
            />
            {actionError && (
              <p className="text-[0.875rem] text-destructive flex items-center gap-[0.375rem]">
                <AlertCircle className="h-[0.875rem] w-[0.875rem]" />
                {actionError}
              </p>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={closeDialog} disabled={isPending}>
              Annuleren
            </Button>
            <Button
              variant={actionType === 'approve' ? 'default' : 'destructive'}
              onClick={submitAction}
              disabled={isPending}
              className={actionType === 'approve' ? 'bg-green-700 hover:bg-green-600' : ''}
            >
              {isPending && <Loader2 className="h-[1rem] w-[1rem] mr-[0.375rem] animate-spin" />}
              {actionType === 'approve' ? 'Goedkeuren' : 'Afwijzen'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
