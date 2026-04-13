'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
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
  MessageSquare,
  RefreshCcw,
  Wallet,
} from 'lucide-react';

/* ---------- Types ---------- */

interface PaperclipApproval {
  id: string;
  type: 'hire_agent' | 'approve_ceo_strategy' | 'budget_override_required';
  requestedByAgentId: string | null;
  requestedByUserId: string | null;
  requestedByUser?: {
    id: string;
    name: string | null;
    email: string;
    employee?: {
      id: string;
      name: string;
      jobTitle: string | null;
      status: string;
    } | null;
  } | null;
  requestedByAgent?: {
    id: string;
    name: string;
    user?: {
      id: string;
      name: string | null;
      email: string;
      employee?: {
        id: string;
        name: string;
        jobTitle: string | null;
        status: string;
      } | null;
    } | null;
  } | null;
  status: 'pending' | 'revision_requested' | 'approved' | 'rejected' | 'cancelled';
  payload: Record<string, unknown> | null;
  decisionNote: string | null;
  decidedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface PaperclipApprovalComment {
  id: string;
  approvalId: string;
  authorAgentId: string | null;
  authorUserId: string | null;
  body: string;
  createdAt: string;
  updatedAt: string;
  authorUser?: {
    id: string;
    name: string | null;
    email: string;
    employee?: {
      id: string;
      name: string;
      jobTitle: string | null;
      status: string;
    } | null;
  } | null;
  authorAgent?: {
    id: string;
    name: string;
    user?: {
      id: string;
      name: string | null;
      email: string;
      employee?: {
        id: string;
        name: string;
        jobTitle: string | null;
        status: string;
      } | null;
    } | null;
  } | null;
}

interface BudgetIncident {
  id: string;
  policyId: string;
  scopeType: string;
  scopeId: string;
  scopeName: string;
  metric: string;
  windowKind: string;
  windowStart: string;
  windowEnd: string;
  thresholdType: string;
  amountLimit: number;
  amountObserved: number;
  status: string;
  approvalId: string | null;
  approvalStatus: string | null;
  resolvedAt: string | null;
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

function requesterLabel(approval: PaperclipApproval): string {
  if (approval.requestedByUser?.employee?.name) return approval.requestedByUser.employee.name;
  if (approval.requestedByUser?.name) return approval.requestedByUser.name;
  if (approval.requestedByUser?.email) return approval.requestedByUser.email;
  if (approval.requestedByAgent?.user?.employee?.name) return approval.requestedByAgent.user.employee.name;
  if (approval.requestedByAgent?.user?.name) return approval.requestedByAgent.user.name;
  if (approval.requestedByAgent?.name) return approval.requestedByAgent.name;
  if (approval.requestedByAgentId) return approval.requestedByAgentId;
  if (approval.requestedByUserId) return approval.requestedByUserId;
  return 'Onbekende actor';
}

function commentAuthorLabel(comment: PaperclipApprovalComment): string {
  if (comment.authorUser?.employee?.name) return comment.authorUser.employee.name;
  if (comment.authorUser?.name) return comment.authorUser.name;
  if (comment.authorUser?.email) return comment.authorUser.email;
  if (comment.authorAgent?.user?.employee?.name) return comment.authorAgent.user.employee.name;
  if (comment.authorAgent?.user?.name) return comment.authorAgent.user.name;
  if (comment.authorAgent?.name) return comment.authorAgent.name;
  return 'Onbekende actor';
}

/* ---------- ApprovalCard ---------- */

function ApprovalCard({
  approval,
  onApprove,
  onReject,
  onRevision,
  onDiscuss,
  onResubmit,
}: {
  approval: PaperclipApproval;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
  onRevision: (id: string) => void;
  onDiscuss: (id: string) => void;
  onResubmit: (id: string) => void;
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

        <div className="text-[0.75rem] text-muted-foreground">
          Aangevraagd door: {requesterLabel(approval)}
          {approval.requestedByUser?.employee?.jobTitle
            ? ` · ${approval.requestedByUser.employee.jobTitle}`
            : approval.requestedByAgent?.user?.employee?.jobTitle
              ? ` · ${approval.requestedByAgent.user.employee.jobTitle}`
              : ''}
        </div>

        {/* Meta + actions */}
        <div className="flex items-center justify-between">
          <span className="text-[0.75rem] text-muted-foreground">
            {timeAgo(approval.createdAt)}
          </span>
          <div className="flex flex-wrap justify-end gap-[0.5rem]">
            <Button
              size="sm"
              variant="outline"
              className="h-[1.75rem] text-[0.75rem]"
              onClick={() => onDiscuss(approval.id)}
            >
              <MessageSquare className="h-[0.75rem] w-[0.75rem] mr-[0.25rem]" />
              Discussie
            </Button>
            {approval.status === 'revision_requested' && (
              <Button
                size="sm"
                variant="secondary"
                className="h-[1.75rem] text-[0.75rem]"
                onClick={() => onResubmit(approval.id)}
              >
                <RefreshCcw className="h-[0.75rem] w-[0.75rem] mr-[0.25rem]" />
                Opnieuw indienen
              </Button>
            )}
            {canAct && (
              <>
                <Button
                  size="sm"
                  variant="secondary"
                  className="h-[1.75rem] text-[0.75rem]"
                  onClick={() => onRevision(approval.id)}
                >
                  <RefreshCcw className="h-[0.75rem] w-[0.75rem] mr-[0.25rem]" />
                  Revisie
                </Button>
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
              </>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

/* ---------- Main Page ---------- */

export default function ApprovalsPage() {
  const queryClient = useQueryClient();
  const pathname = usePathname();
  const pathSegment = pathname?.split('/').pop();
  const [activeTab, setActiveTab] = useState<'pending' | 'all' | 'budget'>('pending');

  useEffect(() => {
    if (pathSegment === 'all') setActiveTab('all');
    if (pathSegment === 'budget') setActiveTab('budget');
    if (pathSegment === 'pending') setActiveTab('pending');
  }, [pathSegment]);
  const [actionId, setActionId] = useState<string | null>(null);
  const [actionType, setActionType] = useState<'approve' | 'reject' | 'revision' | null>(null);
  const [note, setNote] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [discussionId, setDiscussionId] = useState<string | null>(null);
  const [commentBody, setCommentBody] = useState('');
  const [commentError, setCommentError] = useState<string | null>(null);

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

  const revisionMutation = useMutation({
    mutationFn: async ({ id, decisionNote }: { id: string; decisionNote: string }) => {
      const res = await fetch(`/api/paperclip/approvals/${id}/revision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decisionNote: decisionNote || undefined }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? 'Revisie aanvragen mislukt');
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['paperclip-approvals'] });
      queryClient.invalidateQueries({ queryKey: ['paperclip-budget-incidents'] });
      closeDialog();
    },
    onError: (err: unknown) => setActionError(err instanceof Error ? err.message : 'Er ging iets mis'),
  });

  const resubmitMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/paperclip/approvals/${id}/resubmit`, {
        method: 'POST',
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? 'Opnieuw indienen mislukt');
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['paperclip-approvals'] });
      queryClient.invalidateQueries({ queryKey: ['paperclip-budget-incidents'] });
    },
  });

  const { data: incidents = [], isLoading: incidentsLoading } = useQuery<BudgetIncident[]>({
    queryKey: ['paperclip-budget-incidents'],
    queryFn: async () => {
      const res = await fetch('/api/paperclip/budget-incidents');
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? 'Budget incidenten laden mislukt');
      }
      return res.json();
    },
    refetchInterval: 30_000,
  });

  const { data: comments = [], isLoading: commentsLoading } = useQuery<PaperclipApprovalComment[]>({
    queryKey: ['paperclip-approval-comments', discussionId],
    queryFn: async () => {
      if (!discussionId) return [];
      const res = await fetch(`/api/paperclip/approvals/${discussionId}/comments`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? 'Comments laden mislukt');
      }
      return res.json();
    },
    enabled: Boolean(discussionId),
  });

  const commentMutation = useMutation({
    mutationFn: async ({ id, body }: { id: string; body: string }) => {
      const res = await fetch(`/api/paperclip/approvals/${id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? 'Comment opslaan mislukt');
      }
    },
    onSuccess: () => {
      if (discussionId) {
        queryClient.invalidateQueries({ queryKey: ['paperclip-approval-comments', discussionId] });
      }
      setCommentBody('');
      setCommentError(null);
    },
    onError: (err: unknown) => setCommentError(err instanceof Error ? err.message : 'Er ging iets mis'),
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

  function openRevision(id: string) {
    setActionId(id);
    setActionType('revision');
    setNote('');
    setActionError(null);
  }

  function openDiscussion(id: string) {
    setDiscussionId(id);
    setCommentBody('');
    setCommentError(null);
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
    } else if (actionType === 'reject') {
      rejectMutation.mutate({ id: actionId, decisionNote: note });
    } else {
      revisionMutation.mutate({ id: actionId, decisionNote: note });
    }
  }

  function submitComment() {
    if (!discussionId || !commentBody.trim()) return;
    commentMutation.mutate({ id: discussionId, body: commentBody.trim() });
  }

  const allApprovals = data ?? [];
  const pendingApprovals = allApprovals.filter(
    (a) => a.status === 'pending' || a.status === 'revision_requested',
  );
  const displayed = activeTab === 'pending' ? pendingApprovals : allApprovals;
  const openIncidents = incidents.filter((incident) => incident.status === 'open');
  const selectedApproval = allApprovals.find((approval) => approval.id === discussionId) ?? null;
  const isPending = approveMutation.isPending || rejectMutation.isPending || revisionMutation.isPending;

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
        <div className="flex items-center gap-[0.5rem]">
          {openIncidents.length > 0 && (
            <Badge variant="secondary" className="text-[0.875rem] px-[0.75rem] py-[0.25rem]">
              {openIncidents.length} budget incidenten
            </Badge>
          )}
          {pendingApprovals.length > 0 && (
            <Badge variant="destructive" className="text-[0.875rem] px-[0.75rem] py-[0.25rem]">
              {pendingApprovals.length} wacht op jou
            </Badge>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-[1rem]">
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'pending' | 'all' | 'budget')}>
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
            <TabsTrigger value="budget">
              Budget
              {openIncidents.length > 0 && (
                <span className="ml-[0.5rem] bg-secondary text-secondary-foreground text-[0.6875rem] rounded-full px-[0.375rem] py-[0.0625rem] font-bold">
                  {openIncidents.length}
                </span>
              )}
            </TabsTrigger>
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
                onRevision={openRevision}
                onDiscuss={openDiscussion}
                onResubmit={(id) => resubmitMutation.mutate(id)}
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
                onRevision={openRevision}
                onDiscuss={openDiscussion}
                onResubmit={(id) => resubmitMutation.mutate(id)}
              />
            ))}
          </TabsContent>

          <TabsContent value="budget" className="space-y-[0.75rem]">
            {incidentsLoading && (
              <div className="flex items-center justify-center py-[4rem]">
                <Loader2 className="h-[2rem] w-[2rem] animate-spin text-muted-foreground" />
              </div>
            )}
            {!incidentsLoading && incidents.length === 0 && (
              <div className="flex flex-col items-center justify-center py-[6rem] text-muted-foreground gap-[1rem]">
                <Wallet className="h-[3rem] w-[3rem] opacity-30" />
                <p className="text-[0.875rem]">Nog geen budget incidenten geregistreerd.</p>
              </div>
            )}
            {incidents.map((incident) => (
              <Card key={incident.id} className="transition-shadow hover:shadow-sm">
                <CardContent className="p-[1rem] space-y-[0.75rem]">
                  <div className="flex items-start justify-between gap-[0.75rem]">
                    <div className="min-w-0">
                      <p className="text-[0.875rem] font-medium truncate">{incident.scopeName}</p>
                      <p className="text-[0.75rem] text-muted-foreground truncate">
                        {incident.thresholdType === 'hard' ? 'Hard stop' : 'Waarschuwing'} · {incident.metric}
                      </p>
                    </div>
                    <Badge variant={incident.status === 'open' ? 'destructive' : 'outline'}>
                      {incident.status === 'open' ? 'Open' : 'Resolved'}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-[0.75rem] text-[0.75rem]">
                    <div className="rounded-[var(--radius)] border p-[0.75rem]">
                      <p className="text-muted-foreground">Limiet</p>
                      <p className="font-medium">€{(incident.amountLimit / 100).toFixed(2)}</p>
                    </div>
                    <div className="rounded-[var(--radius)] border p-[0.75rem]">
                      <p className="text-muted-foreground">Verbruik</p>
                      <p className="font-medium">€{(incident.amountObserved / 100).toFixed(2)}</p>
                    </div>
                    <div className="rounded-[var(--radius)] border p-[0.75rem]">
                      <p className="text-muted-foreground">Approval</p>
                      <p className="font-medium">{incident.approvalStatus ?? 'geen'}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[0.75rem] text-muted-foreground">
                    <span>{timeAgo(incident.createdAt)}</span>
                    {incident.approvalId && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-[1.75rem] text-[0.75rem]"
                        onClick={() => openDiscussion(incident.approvalId!)}
                      >
                        Open approval
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>
        </Tabs>
      </div>

      {/* Approve/Reject Dialog */}
      <Dialog open={!!actionId} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent className="max-w-[28rem]">
          <DialogHeader>
            <DialogTitle>
              {actionType === 'approve'
                ? 'Verzoek goedkeuren'
                : actionType === 'reject'
                  ? 'Verzoek afwijzen'
                  : 'Revisie aanvragen'}
            </DialogTitle>
            <DialogDescription>
              {actionType === 'approve'
                ? 'Je staat op het punt dit verzoek goed te keuren. Voeg optioneel een opmerking toe.'
                : actionType === 'reject'
                  ? 'Je staat op het punt dit verzoek af te wijzen. Leg uit waarom zodat de agent het begrijpt.'
                  : 'Vraag revisie aan en geef precies aan wat er aangepast moet worden.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-[0.75rem]">
            <Textarea
              placeholder={
                actionType === 'approve'
                  ? 'Optionele opmerking...'
                  : actionType === 'reject'
                    ? 'Reden voor afwijzing (aanbevolen)...'
                    : 'Welke aanpassing verwacht je?'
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
              variant={actionType === 'approve' ? 'default' : actionType === 'reject' ? 'destructive' : 'secondary'}
              onClick={submitAction}
              disabled={isPending}
              className={actionType === 'approve' ? 'bg-green-700 hover:bg-green-600' : ''}
            >
              {isPending && <Loader2 className="h-[1rem] w-[1rem] mr-[0.375rem] animate-spin" />}
              {actionType === 'approve'
                ? 'Goedkeuren'
                : actionType === 'reject'
                  ? 'Afwijzen'
                  : 'Revisie vragen'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!discussionId} onOpenChange={(open) => !open && setDiscussionId(null)}>
        <DialogContent className="max-w-[36rem]">
          <DialogHeader>
            <DialogTitle>Approval discussie</DialogTitle>
            <DialogDescription>
              {selectedApproval ? `${TYPE_LABELS[selectedApproval.type]} · ${requesterLabel(selectedApproval)}` : 'Interne comment thread'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-[0.75rem] max-h-[28rem] overflow-auto pr-[0.25rem]">
            {commentsLoading && (
              <div className="flex items-center justify-center py-[2rem]">
                <Loader2 className="h-[1.5rem] w-[1.5rem] animate-spin text-muted-foreground" />
              </div>
            )}
            {!commentsLoading && comments.length === 0 && (
              <div className="rounded-[var(--radius)] border border-dashed p-[1rem] text-[0.875rem] text-muted-foreground">
                Nog geen comments op deze approval.
              </div>
            )}
            {comments.map((comment) => (
              <div key={comment.id} className="rounded-[var(--radius)] border p-[0.75rem] space-y-[0.375rem]">
                <div className="flex items-center justify-between gap-[0.75rem] text-[0.75rem] text-muted-foreground">
                  <span>{commentAuthorLabel(comment)}</span>
                  <span>{timeAgo(comment.createdAt)}</span>
                </div>
                <p className="text-[0.875rem] whitespace-pre-wrap">{comment.body}</p>
              </div>
            ))}
          </div>

          <div className="space-y-[0.75rem]">
            <Textarea
              placeholder="Voeg context of besluitvorming toe..."
              value={commentBody}
              onChange={(e) => setCommentBody(e.target.value)}
              className="min-h-[5rem]"
            />
            {commentError && (
              <p className="text-[0.875rem] text-destructive flex items-center gap-[0.375rem]">
                <AlertCircle className="h-[0.875rem] w-[0.875rem]" />
                {commentError}
              </p>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDiscussionId(null)}>
              Sluiten
            </Button>
            <Button onClick={submitComment} disabled={commentMutation.isPending || !commentBody.trim()}>
              {commentMutation.isPending && <Loader2 className="h-[1rem] w-[1rem] mr-[0.375rem] animate-spin" />}
              Comment plaatsen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
