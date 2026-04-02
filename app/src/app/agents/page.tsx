'use client';

import { useEffect, useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAgentStore } from '@/lib/stores/agent-store';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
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
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  Plus,
  Play,
  Pencil,
  Trash2,
  X,
  Bot,
  Cpu,
  Thermometer,
  Hash,
  Network,
  Terminal,
  Loader2,
  Zap,
  AlertTriangle,
  Wallet,
} from 'lucide-react';

/* ---------- Types ---------- */

interface AgentNode {
  id: string;
  name: string;
  description: string | null;
  systemPrompt: string;
  model: string;
  status: 'IDLE' | 'RUNNING' | 'ERROR';
  parentId: string | null;
  maxTokens: number;
  temperature: number;
  children?: AgentNode[];
  createdAt: string;
  updatedAt: string;
}

interface CreateAgentForm {
  name: string;
  description: string;
  systemPrompt: string;
  model: string;
  parentId: string;
  temperature: number;
  maxTokens: number;
}

const MODELS = [
  { value: 'openai/gpt-4o', label: 'OpenAI GPT-4o' },
  { value: 'anthropic/claude-3.5-sonnet', label: 'Anthropic Claude 3.5 Sonnet' },
  { value: 'google/gemini-pro', label: 'Google Gemini Pro' },
  { value: 'meta-llama/llama-3-70b', label: 'Meta LLaMA 3 70B' },
] as const;

const DEFAULT_FORM: CreateAgentForm = {
  name: '',
  description: '',
  systemPrompt: '',
  model: 'openai/gpt-4o',
  parentId: '',
  temperature: 0.7,
  maxTokens: 4096,
};

/* ---------- Status helpers ---------- */

function statusColor(status: AgentNode['status']) {
  switch (status) {
    case 'IDLE':
      return 'bg-emerald-500';
    case 'RUNNING':
      return 'bg-blue-500 animate-pulse';
    case 'ERROR':
      return 'bg-red-500';
  }
}

function statusBadgeVariant(status: AgentNode['status']) {
  switch (status) {
    case 'IDLE':
      return 'success' as const;
    case 'RUNNING':
      return 'default' as const;
    case 'ERROR':
      return 'destructive' as const;
  }
}

/* ---------- Org Chart Components ---------- */

function AgentCard({
  agent,
  isSelected,
  onClick,
}: {
  agent: AgentNode;
  isSelected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="text-left w-full focus:outline-none focus-visible:ring-[0.125rem] focus-visible:ring-ring rounded-[var(--radius)]"
    >
      <Card
        className={`w-[14rem] transition-all duration-200 hover:shadow-md cursor-pointer ${
          isSelected
            ? 'ring-[0.125rem] ring-primary shadow-md'
            : 'hover:border-primary/50'
        }`}
      >
        <CardHeader className="p-[0.75rem] pb-[0.5rem]">
          <div className="flex items-center gap-[0.5rem]">
            <div className="flex h-[2rem] w-[2rem] shrink-0 items-center justify-center rounded-[var(--radius)] bg-primary/10">
              <Bot className="h-[1rem] w-[1rem] text-primary" />
            </div>
            <div className="min-w-0 flex-1">
              <CardTitle className="text-[0.875rem] truncate">{agent.name}</CardTitle>
            </div>
            <span
              className={`h-[0.5rem] w-[0.5rem] shrink-0 rounded-full ${statusColor(agent.status)}`}
              title={agent.status}
            />
          </div>
        </CardHeader>
        <CardContent className="p-[0.75rem] pt-0">
          {agent.description && (
            <p className="text-[0.75rem] text-muted-foreground line-clamp-2 mb-[0.375rem]">
              {agent.description}
            </p>
          )}
          <Badge variant="outline" className="text-[0.625rem]">
            {agent.model.split('/').pop()}
          </Badge>
        </CardContent>
      </Card>
    </button>
  );
}

function OrgTreeNode({
  agent,
  selectedId,
  onSelect,
}: {
  agent: AgentNode;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const hasChildren = agent.children && agent.children.length > 0;

  return (
    <div className="flex flex-col items-center">
      {/* The agent card */}
      <AgentCard
        agent={agent}
        isSelected={selectedId === agent.id}
        onClick={() => onSelect(agent.id)}
      />

      {/* Vertical connector down from this node */}
      {hasChildren && (
        <div className="w-[0.125rem] h-[1.5rem] bg-border" />
      )}

      {/* Children row */}
      {hasChildren && (
        <div className="relative flex">
          {/* Horizontal connector spanning all children */}
          {agent.children!.length > 1 && (
            <div
              className="absolute top-0 h-[0.125rem] bg-border"
              style={{
                left: `calc(50% / ${agent.children!.length})`,
                right: `calc(50% / ${agent.children!.length})`,
              }}
            />
          )}

          <div className="flex gap-[1.5rem]">
            {agent.children!.map((child) => (
              <div key={child.id} className="flex flex-col items-center">
                {/* Vertical connector up into the horizontal bar */}
                <div className="w-[0.125rem] h-[1.5rem] bg-border" />
                <OrgTreeNode
                  agent={child}
                  selectedId={selectedId}
                  onSelect={onSelect}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function OrgChart({
  agents,
  selectedId,
  onSelect,
}: {
  agents: AgentNode[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  /* Build the tree: roots are agents with no parentId */
  const agentMap = new Map<string, AgentNode>();
  agents.forEach((a) => agentMap.set(a.id, { ...a, children: [] }));

  const roots: AgentNode[] = [];
  agentMap.forEach((agent) => {
    if (agent.parentId && agentMap.has(agent.parentId)) {
      agentMap.get(agent.parentId)!.children!.push(agent);
    } else {
      roots.push(agent);
    }
  });

  if (roots.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-muted-foreground gap-[1rem]">
        <Network className="h-[3rem] w-[3rem] opacity-40" />
        <p className="text-[0.875rem]">No agents yet. Create your first agent to get started.</p>
      </div>
    );
  }

  return (
    <div className="flex gap-[3rem] justify-center pt-[2rem]">
      {roots.map((root) => (
        <OrgTreeNode
          key={root.id}
          agent={root}
          selectedId={selectedId}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}

/* ---------- Detail Panel ---------- */

function DetailPanel({
  agent,
  onClose,
  onDelete,
  onEdit,
  onRun,
  streamOutput,
  isStreaming,
}: {
  agent: AgentNode;
  onClose: () => void;
  onDelete: (id: string) => void;
  onEdit: (agent: AgentNode) => void;
  onRun: (id: string) => void;
  streamOutput: string;
  isStreaming: boolean;
}) {
  return (
    <div className="h-full flex flex-col border-l bg-background">
      {/* Header */}
      <div className="flex items-center justify-between p-[1rem] border-b">
        <div className="flex items-center gap-[0.5rem]">
          <Bot className="h-[1.25rem] w-[1.25rem] text-primary" />
          <h2 className="text-[1rem] font-semibold truncate">{agent.name}</h2>
          <Badge variant={statusBadgeVariant(agent.status)}>
            {agent.status}
          </Badge>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose}>
          <X className="h-[1rem] w-[1rem]" />
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-[1rem] space-y-[1rem]">
          {/* Description */}
          {agent.description && (
            <div>
              <p className="text-[0.75rem] font-medium text-muted-foreground uppercase tracking-wider mb-[0.25rem]">
                Description
              </p>
              <p className="text-[0.875rem]">{agent.description}</p>
            </div>
          )}

          {/* Config Grid */}
          <div className="grid grid-cols-2 gap-[0.75rem]">
            <div className="space-y-[0.25rem]">
              <p className="text-[0.75rem] font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-[0.25rem]">
                <Cpu className="h-[0.75rem] w-[0.75rem]" />
                Model
              </p>
              <Badge variant="outline" className="text-[0.75rem]">
                {agent.model}
              </Badge>
            </div>
            <div className="space-y-[0.25rem]">
              <p className="text-[0.75rem] font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-[0.25rem]">
                <Thermometer className="h-[0.75rem] w-[0.75rem]" />
                Temperature
              </p>
              <p className="text-[0.875rem] font-mono">{agent.temperature}</p>
            </div>
            <div className="space-y-[0.25rem]">
              <p className="text-[0.75rem] font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-[0.25rem]">
                <Hash className="h-[0.75rem] w-[0.75rem]" />
                Max Tokens
              </p>
              <p className="text-[0.875rem] font-mono">{agent.maxTokens}</p>
            </div>
          </div>

          {/* System Prompt */}
          <div>
            <p className="text-[0.75rem] font-medium text-muted-foreground uppercase tracking-wider mb-[0.25rem]">
              System Prompt
            </p>
            <pre className="text-[0.8125rem] bg-muted p-[0.75rem] rounded-[var(--radius)] whitespace-pre-wrap font-mono leading-relaxed max-h-[12rem] overflow-auto">
              {agent.systemPrompt}
            </pre>
          </div>

          {/* Live Output */}
          <div>
            <p className="text-[0.75rem] font-medium text-muted-foreground uppercase tracking-wider mb-[0.25rem] flex items-center gap-[0.25rem]">
              <Terminal className="h-[0.75rem] w-[0.75rem]" />
              Live Output
            </p>
            <div className="bg-muted/50 border rounded-[var(--radius)] p-[0.75rem] min-h-[8rem] max-h-[20rem] overflow-auto font-mono text-[0.8125rem]">
              {isStreaming ? (
                <div>
                  <div className="flex items-center gap-[0.5rem] mb-[0.5rem]">
                    <Loader2 className="h-[0.75rem] w-[0.75rem] animate-spin text-primary" />
                    <span className="text-[0.75rem] text-primary font-medium">Streaming...</span>
                  </div>
                  <pre className="whitespace-pre-wrap">{streamOutput}</pre>
                </div>
              ) : streamOutput ? (
                <pre className="whitespace-pre-wrap">{streamOutput}</pre>
              ) : (
                <p className="text-muted-foreground text-[0.8125rem] italic">Agent idle</p>
              )}
            </div>
          </div>
        </div>
      </ScrollArea>

      {/* Action Buttons */}
      <div className="p-[1rem] border-t flex gap-[0.5rem]">
        <Button
          className="flex-1"
          onClick={() => onRun(agent.id)}
          disabled={isStreaming}
        >
          {isStreaming ? (
            <Loader2 className="h-[1rem] w-[1rem] mr-[0.375rem] animate-spin" />
          ) : (
            <Play className="h-[1rem] w-[1rem] mr-[0.375rem]" />
          )}
          {isStreaming ? 'Running...' : 'Run'}
        </Button>
        <Button variant="outline" onClick={() => onEdit(agent)}>
          <Pencil className="h-[1rem] w-[1rem] mr-[0.375rem]" />
          Edit
        </Button>
        <Button
          variant="destructive"
          onClick={() => onDelete(agent.id)}
        >
          <Trash2 className="h-[1rem] w-[1rem] mr-[0.375rem]" />
          Delete
        </Button>
      </div>
    </div>
  );
}

/* ---------- Paperclip Orchestration Panel ---------- */

type PaperclipAgentStatus = 'active' | 'paused' | 'idle' | 'running' | 'error' | 'pending_approval' | 'terminated';

interface PaperclipAgent {
  id: string;
  name: string;
  role: string;
  status: PaperclipAgentStatus;
  title: string | null;
  adapterType: string;
  reportsToAgentId: string | null;
}

const PSTATUS_CONFIG: Record<PaperclipAgentStatus, { label: string; dot: string; badge: 'default' | 'secondary' | 'outline' | 'destructive' | 'success' }> = {
  idle: { label: 'Inactief', dot: 'bg-slate-400', badge: 'outline' },
  active: { label: 'Actief', dot: 'bg-emerald-500', badge: 'success' },
  running: { label: 'Bezig', dot: 'bg-blue-500 animate-pulse', badge: 'default' },
  paused: { label: 'Gepauzeerd', dot: 'bg-amber-400', badge: 'secondary' },
  error: { label: 'Fout', dot: 'bg-red-500', badge: 'destructive' },
  pending_approval: { label: 'Wacht op goedkeuring', dot: 'bg-yellow-400', badge: 'secondary' },
  terminated: { label: 'Beëindigd', dot: 'bg-slate-300', badge: 'outline' },
};

function PaperclipAgentCard({ agent, onTrigger, isTriggeringId }: {
  agent: PaperclipAgent;
  onTrigger: (id: string) => void;
  isTriggeringId: string | null;
}) {
  const cfg = PSTATUS_CONFIG[agent.status] ?? PSTATUS_CONFIG.idle;
  const isTriggering = isTriggeringId === agent.id;

  return (
    <Card className="hover:shadow-sm transition-shadow">
      <CardContent className="p-[0.875rem] space-y-[0.625rem]">
        <div className="flex items-start justify-between gap-[0.5rem]">
          <div className="flex items-center gap-[0.5rem] min-w-0">
            <span className={`h-[0.5rem] w-[0.5rem] rounded-full shrink-0 ${cfg.dot}`} />
            <div className="min-w-0">
              <p className="text-[0.875rem] font-medium truncate">{agent.name}</p>
              {agent.title && (
                <p className="text-[0.75rem] text-muted-foreground truncate">{agent.title}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-[0.5rem] shrink-0">
            <Badge variant={cfg.badge} className="text-[0.625rem]">{cfg.label}</Badge>
            <Button
              variant="ghost"
              size="icon"
              className="h-[1.75rem] w-[1.75rem]"
              title="Handmatig starten"
              onClick={() => onTrigger(agent.id)}
              disabled={isTriggering}
            >
              {isTriggering ? (
                <Loader2 className="h-[0.75rem] w-[0.75rem] animate-spin" />
              ) : (
                <Zap className="h-[0.75rem] w-[0.75rem]" />
              )}
            </Button>
          </div>
        </div>

        <div className="flex items-center gap-[0.75rem] text-[0.75rem] text-muted-foreground">
          <Badge variant="outline" className="text-[0.625rem]">{agent.role}</Badge>
          <span className="truncate">{agent.adapterType?.replace('_local', '') ?? 'onbekend'}</span>
        </div>
      </CardContent>
    </Card>
  );
}

function PaperclipOrchestrationPanel() {
  const queryClient = useQueryClient();
  const [isTriggeringId, setIsTriggeringId] = useState<string | null>(null);

  const { data, isLoading, error } = useQuery<PaperclipAgent[]>({
    queryKey: ['paperclip-agents'],
    queryFn: async () => {
      const res = await fetch('/api/paperclip/agents');
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? 'Laden mislukt');
      }
      return res.json();
    },
    refetchInterval: 15_000,
  });

  const triggerMutation = useMutation({
    mutationFn: async (agentId: string) => {
      const res = await fetch('/api/paperclip/heartbeat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId }),
      });
      if (!res.ok) throw new Error('Starten mislukt');
    },
    onMutate: (agentId) => setIsTriggeringId(agentId),
    onSettled: () => {
      setIsTriggeringId(null);
      queryClient.invalidateQueries({ queryKey: ['paperclip-agents'] });
    },
  });

  const agents = data ?? [];
  const runningCount = agents.filter((a) => a.status === 'running').length;
  const pausedCount = agents.filter((a) => a.status === 'paused').length;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[20rem]">
        <Loader2 className="h-[2rem] w-[2rem] animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-[20rem] gap-[1rem] text-muted-foreground">
        <AlertTriangle className="h-[3rem] w-[3rem] opacity-40" />
        <p className="text-[0.875rem] text-center max-w-[22rem]">
          Paperclip is niet beschikbaar. Controleer of het platform actief is op poort 3100.
        </p>
      </div>
    );
  }

  if (agents.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-[20rem] gap-[1rem] text-muted-foreground">
        <Bot className="h-[3rem] w-[3rem] opacity-30" />
        <p className="text-[0.875rem]">Nog geen Paperclip agents. Stel het platform in via de CLI.</p>
      </div>
    );
  }

  return (
    <div className="p-[1rem] space-y-[1rem]">
      {/* Stats */}
      <div className="flex gap-[1.5rem] py-[0.5rem]">
        <div className="flex items-center gap-[0.375rem] text-[0.8125rem]">
          <span className="h-[0.5rem] w-[0.5rem] rounded-full bg-blue-500 animate-pulse" />
          <span className="font-semibold">{runningCount}</span>
          <span className="text-muted-foreground">bezig</span>
        </div>
        <div className="flex items-center gap-[0.375rem] text-[0.8125rem]">
          <span className="h-[0.5rem] w-[0.5rem] rounded-full bg-amber-400" />
          <span className="font-semibold">{pausedCount}</span>
          <span className="text-muted-foreground">gepauzeerd</span>
        </div>
        <div className="flex items-center gap-[0.375rem] text-[0.8125rem]">
          <Wallet className="h-[0.875rem] w-[0.875rem] text-muted-foreground" />
          <span className="font-semibold">{agents.length}</span>
          <span className="text-muted-foreground">totaal</span>
        </div>
      </div>

      {/* Agent cards grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[0.75rem]">
        {agents
          .filter((a) => a.status !== 'terminated')
          .map((agent) => (
            <PaperclipAgentCard
              key={agent.id}
              agent={agent}
              onTrigger={(id) => triggerMutation.mutate(id)}
              isTriggeringId={isTriggeringId}
            />
          ))}
      </div>

      {agents.some((a) => a.status === 'terminated') && (
        <details className="text-[0.8125rem] text-muted-foreground">
          <summary className="cursor-pointer hover:text-foreground">
            {agents.filter((a) => a.status === 'terminated').length} beëindigde agents
          </summary>
          <div className="mt-[0.5rem] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[0.75rem]">
            {agents
              .filter((a) => a.status === 'terminated')
              .map((agent) => (
                <PaperclipAgentCard
                  key={agent.id}
                  agent={agent}
                  onTrigger={(id) => triggerMutation.mutate(id)}
                  isTriggeringId={isTriggeringId}
                />
              ))}
          </div>
        </details>
      )}
    </div>
  );
}

/* ---------- Main Page ---------- */

export default function AgentsPage() {
  const { setAgents, selectedAgentId, setSelectedAgent, updateAgentStatus } =
    useAgentStore();
  const [allAgents, setAllAgents] = useState<AgentNode[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingAgent, setEditingAgent] = useState<AgentNode | null>(null);
  const [form, setForm] = useState<CreateAgentForm>(DEFAULT_FORM);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [streamOutput, setStreamOutput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [knowledgeFiles, setKnowledgeFiles] = useState<Array<{ id: string; name: string; category: string }>>([]);
  const [selectedKnowledgeIds, setSelectedKnowledgeIds] = useState<string[]>([]);
  const [knowledgeMode, setKnowledgeMode] = useState<'auto' | 'manual'>('manual');

  /* Fetch agents */
  const fetchAgents = useCallback(async () => {
    try {
      const res = await fetch('/api/agents');
      if (!res.ok) throw new Error('Failed to fetch agents');
      const data = await res.json();
      setAllAgents(data);
      setAgents(data);
    } catch (err) {
      console.error('Error fetching agents:', err);
    } finally {
      setLoading(false);
    }
  }, [setAgents]);

  useEffect(() => {
    fetchAgents();
    // Fetch knowledge files for the selector
    fetch('/api/knowledge/files')
      .then(r => r.json())
      .then((tree: Array<Record<string, unknown>>) => {
        const flat: Array<{ id: string; name: string; category: string }> = [];
        const flatten = (nodes: Array<Record<string, unknown>>) => {
          for (const n of nodes) {
            if (n.type === 'FILE') flat.push({ id: n.id as string, name: n.name as string, category: (n.category as string) || 'other' });
            if (Array.isArray(n.children)) flatten(n.children as Array<Record<string, unknown>>);
          }
        };
        flatten(tree);
        setKnowledgeFiles(flat);
      })
      .catch(() => {});
  }, [fetchAgents]);

  const selectedAgent = allAgents.find((a) => a.id === selectedAgentId) ?? null;

  /* Handlers */
  const openCreateDialog = () => {
    setEditingAgent(null);
    setForm(DEFAULT_FORM);
    setKnowledgeMode('manual');
    setSelectedKnowledgeIds([]);
    setDialogOpen(true);
  };

  const openEditDialog = (agent: AgentNode) => {
    setEditingAgent(agent);
    setForm({
      name: agent.name,
      description: agent.description ?? '',
      systemPrompt: agent.systemPrompt,
      model: agent.model,
      parentId: agent.parentId ?? '',
      temperature: agent.temperature,
      maxTokens: agent.maxTokens,
    });
    // Load existing knowledge config from tools JSON
    const toolsMeta = (agent as unknown as { tools?: string }).tools
      ? JSON.parse((agent as unknown as { tools?: string }).tools!)
      : {};
    setKnowledgeMode(toolsMeta.knowledgeMode || 'manual');
    setSelectedKnowledgeIds(toolsMeta.knowledgeIds || []);
    setDialogOpen(true);
  };

  const handleSubmit = async () => {
    if (!form.name.trim() || !form.systemPrompt.trim()) return;
    setSubmitting(true);

    try {
      const toolsJson = JSON.stringify({
        knowledgeIds: knowledgeMode === 'manual' ? selectedKnowledgeIds : [],
        knowledgeMode,
      });
      const payload = {
        name: form.name.trim(),
        description: form.description.trim() || null,
        systemPrompt: form.systemPrompt.trim(),
        model: form.model,
        parentId: form.parentId || null,
        temperature: form.temperature,
        maxTokens: form.maxTokens,
        tools: toolsJson,
      };

      if (editingAgent) {
        const res = await fetch(`/api/agents/${editingAgent.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error('Failed to update agent');
      } else {
        const res = await fetch('/api/agents', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error('Failed to create agent');
      }

      setDialogOpen(false);
      await fetchAgents();
    } catch (err) {
      console.error('Error saving agent:', err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/agents/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete agent');
      if (selectedAgentId === id) setSelectedAgent(null);
      await fetchAgents();
    } catch (err) {
      console.error('Error deleting agent:', err);
    }
  };

  const handleRun = async (id: string) => {
    setStreamOutput('');
    setIsStreaming(true);
    updateAgentStatus(id, 'RUNNING');

    try {
      const res = await fetch(`/api/agents/${id}/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: 'Execute your designated task.' }),
      });

      if (!res.ok || !res.body) {
        throw new Error('Execution failed');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let output = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        output += chunk;
        setStreamOutput(output);
      }

      updateAgentStatus(id, 'IDLE');
    } catch (err) {
      console.error('Error executing agent:', err);
      updateAgentStatus(id, 'ERROR');
      setStreamOutput((prev) => prev + '\n\n[Error: Execution failed]');
    } finally {
      setIsStreaming(false);
    }
  };

  /* Derived: flat list for parent selector (exclude self when editing) */
  const parentOptions = allAgents.filter(
    (a) => !editingAgent || a.id !== editingAgent.id
  );

  return (
    <div className="flex h-full">
      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <div className="flex items-center justify-between p-[1rem] border-b">
          <div>
            <h1 className="text-[1.5rem] font-bold tracking-tight">Agents</h1>
            <p className="text-[0.875rem] text-muted-foreground">
              AI assistenten en automatisering voor jouw werkruimte
            </p>
          </div>
          <Button onClick={openCreateDialog}>
            <Plus className="h-[1rem] w-[1rem] mr-[0.375rem]" />
            Nieuwe agent
          </Button>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="ai" className="flex-1 flex flex-col min-h-0">
          <TabsList className="mx-[1rem] mt-[0.75rem] self-start">
            <TabsTrigger value="ai">AI Assistenten</TabsTrigger>
            <TabsTrigger value="orchestration" className="flex items-center gap-[0.375rem]">
              <Zap className="h-[0.875rem] w-[0.875rem]" />
              Orchestratie
            </TabsTrigger>
          </TabsList>

          {/* AI Assistenten tab (existing content) */}
          <TabsContent value="ai" className="flex-1 flex flex-col min-h-0 mt-0">
            <ScrollArea className="flex-1">
              <div className="min-h-full p-[2rem] overflow-x-auto">
                {loading ? (
                  <div className="flex items-center justify-center h-[20rem]">
                    <Loader2 className="h-[2rem] w-[2rem] animate-spin text-muted-foreground" />
                  </div>
                ) : (
                  <OrgChart
                    agents={allAgents}
                    selectedId={selectedAgentId}
                    onSelect={(id) =>
                      setSelectedAgent(selectedAgentId === id ? null : id)
                    }
                  />
                )}
              </div>
            </ScrollArea>
          </TabsContent>

          {/* Paperclip Orchestratie tab */}
          <TabsContent value="orchestration" className="flex-1 overflow-auto mt-0">
            <PaperclipOrchestrationPanel />
          </TabsContent>
        </Tabs>
      </div>

      {/* Detail slide-in panel */}
      <div
        className={`transition-all duration-300 ease-in-out overflow-hidden ${
          selectedAgent ? 'w-[24rem]' : 'w-0'
        }`}
      >
        {selectedAgent && (
          <DetailPanel
            agent={selectedAgent}
            onClose={() => setSelectedAgent(null)}
            onDelete={handleDelete}
            onEdit={openEditDialog}
            onRun={handleRun}
            streamOutput={streamOutput}
            isStreaming={isStreaming}
          />
        )}
      </div>

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-[36rem] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingAgent ? 'Edit Agent' : 'Create Agent'}
            </DialogTitle>
            <DialogDescription>
              {editingAgent
                ? 'Modify the agent configuration below.'
                : 'Configure a new AI agent for your workspace.'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-[1rem]">
            {/* Name */}
            <div className="space-y-[0.375rem]">
              <label className="text-[0.875rem] font-medium">Name</label>
              <Input
                placeholder="e.g. Research Agent"
                value={form.name}
                onChange={(e) =>
                  setForm((f) => ({ ...f, name: e.target.value }))
                }
              />
            </div>

            {/* Description */}
            <div className="space-y-[0.375rem]">
              <label className="text-[0.875rem] font-medium">Description</label>
              <Textarea
                placeholder="Brief description of what this agent does..."
                value={form.description}
                onChange={(e) =>
                  setForm((f) => ({ ...f, description: e.target.value }))
                }
                className="min-h-[4rem]"
              />
            </div>

            {/* System Prompt */}
            <div className="space-y-[0.375rem]">
              <label className="text-[0.875rem] font-medium">System Prompt</label>
              <Textarea
                placeholder="You are a helpful AI assistant that..."
                value={form.systemPrompt}
                onChange={(e) =>
                  setForm((f) => ({ ...f, systemPrompt: e.target.value }))
                }
                className="min-h-[8rem] font-mono text-[0.8125rem]"
              />
            </div>

            {/* Model Selector */}
            <div className="space-y-[0.375rem]">
              <label className="text-[0.875rem] font-medium">Model</label>
              <Select
                value={form.model}
                onValueChange={(val) =>
                  setForm((f) => ({ ...f, model: val }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a model" />
                </SelectTrigger>
                <SelectContent>
                  {MODELS.map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Parent Agent */}
            <div className="space-y-[0.375rem]">
              <label className="text-[0.875rem] font-medium">Parent Agent</label>
              <Select
                value={form.parentId}
                onValueChange={(val) =>
                  setForm((f) => ({
                    ...f,
                    parentId: val === '__none__' ? '' : val,
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="None (root agent)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">None (root agent)</SelectItem>
                  {parentOptions.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Temperature */}
            <div className="space-y-[0.375rem]">
              <label className="text-[0.875rem] font-medium flex items-center justify-between">
                Temperature
                <span className="text-muted-foreground font-mono text-[0.75rem]">
                  {form.temperature.toFixed(2)}
                </span>
              </label>
              <input
                type="range"
                min={0}
                max={2}
                step={0.01}
                value={form.temperature}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    temperature: parseFloat(e.target.value),
                  }))
                }
                className="w-full h-[0.375rem] accent-primary rounded-full appearance-none bg-muted cursor-pointer"
              />
              <div className="flex justify-between text-[0.625rem] text-muted-foreground">
                <span>Precise (0)</span>
                <span>Creative (2)</span>
              </div>
            </div>

            {/* Max Tokens */}
            <div className="space-y-[0.375rem]">
              <label className="text-[0.875rem] font-medium">Max Tokens</label>
              <Input
                type="number"
                min={1}
                max={128000}
                value={form.maxTokens}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    maxTokens: parseInt(e.target.value, 10) || 4096,
                  }))
                }
              />
            </div>

            {/* Knowledge Base */}
            <div className="space-y-[0.375rem]">
              <label className="text-[0.875rem] font-medium">Knowledge Base</label>
              <Select
                value={knowledgeMode}
                onValueChange={(v) => setKnowledgeMode(v as 'auto' | 'manual')}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">Alle documenten (auto)</SelectItem>
                  <SelectItem value="manual">Selecteer documenten</SelectItem>
                </SelectContent>
              </Select>

              {knowledgeMode === 'manual' && (
                <div className="max-h-[10rem] overflow-y-auto rounded-[var(--radius)] border p-[0.5rem] flex flex-col gap-[0.25rem]">
                  {knowledgeFiles.length === 0 && (
                    <p className="text-[0.75rem] text-muted-foreground">
                      Geen documenten in Knowledge Base
                    </p>
                  )}
                  {knowledgeFiles.map((file) => (
                    <label
                      key={file.id}
                      className="flex items-center gap-[0.5rem] text-[0.8125rem] cursor-pointer hover:bg-accent rounded px-[0.25rem] py-[0.125rem]"
                    >
                      <input
                        type="checkbox"
                        checked={selectedKnowledgeIds.includes(file.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedKnowledgeIds([...selectedKnowledgeIds, file.id]);
                          } else {
                            setSelectedKnowledgeIds(selectedKnowledgeIds.filter(kid => kid !== file.id));
                          }
                        }}
                        className="rounded"
                      />
                      <span className="flex-1 truncate">{file.name}</span>
                      <Badge variant="outline" className="text-[0.625rem] shrink-0">
                        {file.category}
                      </Badge>
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDialogOpen(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={submitting || !form.name.trim() || !form.systemPrompt.trim()}
            >
              {submitting && (
                <Loader2 className="h-[1rem] w-[1rem] mr-[0.375rem] animate-spin" />
              )}
              {editingAgent ? 'Save Changes' : 'Create Agent'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
