'use client';

/**
 * /projects/[projectId]/agents — AI Team Command Center.
 *
 * Two sections:
 * 1. Active Work — AgentLiveCards for QUEUED/RUNNING agent tasks
 * 2. Assigned Agents — which characters are linked to this project, with dispatch
 *
 * Pattern: Multica agent-live-card.tsx (fetch-then-stream, timeline, elapsed timer)
 * integrated with COCREATORS's Soul System character branding.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Image from 'next/image';
import {
  Bot, Plus, Trash2, Crown, Shield, Eye, Loader2,
  Play, Zap, CheckCircle2, XCircle, Clock,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { getCharacterById } from '@/lib/chat/character-routing';
import { AgentLiveCard } from '@/components/AgentLiveCard';

// ── Types ──

interface ProjectAgent {
  id: string;
  role: 'lead' | 'executor' | 'reviewer' | 'observer';
  agent: {
    id: string;
    name: string;
    role: string;
    title: string | null;
    icon: string | null;
    status: string;
    model: string;
  };
}

interface AgentRow {
  id: string;
  name: string;
  title: string | null;
  role: string;
}

interface ActiveAgentTask {
  id: string;
  task: string;
  status: 'QUEUED' | 'RUNNING';
  startedAt: string | null;
  createdAt: string;
  agentId: string;
  kanbanTaskId: string | null;
  agent: {
    id: string;
    name: string;
    status: string;
    title: string | null;
    icon: string | null;
  };
}

interface RecentAgentTask {
  id: string;
  task: string;
  status: 'SUCCEEDED' | 'FAILED';
  startedAt: string | null;
  updatedAt: string;
  agentId: string;
  kanbanTaskId: string | null;
  output: string | null;
  error: string | null;
  agent: {
    id: string;
    name: string;
    status: string;
    title: string | null;
    icon: string | null;
  };
}

const ROLE_LABEL: Record<ProjectAgent['role'], string> = {
  lead: 'Lead',
  executor: 'Uitvoerder',
  reviewer: 'Reviewer',
  observer: 'Waarnemer',
};

const ROLE_ICON = {
  lead: Crown,
  executor: Zap,
  reviewer: Shield,
  observer: Eye,
};

export default function ProjectAgentsPage() {
  const params = useParams();
  const projectId = params.projectId as string;

  // Assigned agents state
  const [links, setLinks] = useState<ProjectAgent[]>([]);
  const [available, setAvailable] = useState<AgentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedAgent, setSelectedAgent] = useState('');
  const [selectedRole, setSelectedRole] = useState<ProjectAgent['role']>('executor');

  // Active tasks state
  const [activeTasks, setActiveTasks] = useState<ActiveAgentTask[]>([]);
  const [recentTasks, setRecentTasks] = useState<RecentAgentTask[]>([]);

  const fetchAssigned = useCallback(async () => {
    const [linksRes, agentsRes] = await Promise.all([
      fetch(`/api/projects/${projectId}/agents`),
      fetch('/api/agents'),
    ]);
    if (linksRes.ok) setLinks(await linksRes.json());
    if (agentsRes.ok) {
      const data = await agentsRes.json();
      setAvailable(Array.isArray(data) ? data : data.agents ?? []);
    }
  }, [projectId]);

  const fetchActiveTasks = useCallback(async () => {
    const res = await fetch(`/api/projects/${projectId}/agent-tasks`);
    if (res.ok) {
      const data = await res.json();
      setActiveTasks(data.active ?? []);
      setRecentTasks(data.recent ?? []);
    }
  }, [projectId]);

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchAssigned(), fetchActiveTasks()]).finally(() => setLoading(false));
  }, [fetchAssigned, fetchActiveTasks]);

  // Poll active tasks every 5s when there are active tasks
  useEffect(() => {
    if (activeTasks.length === 0) return;
    const interval = setInterval(fetchActiveTasks, 5000);
    return () => clearInterval(interval);
  }, [activeTasks.length, fetchActiveTasks]);

  async function assignAgent() {
    if (!selectedAgent) return;
    await fetch(`/api/projects/${projectId}/agents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ agentId: selectedAgent, role: selectedRole }),
    });
    setPickerOpen(false);
    setSelectedAgent('');
    setSelectedRole('executor');
    await fetchAssigned();
  }

  async function removeAgent(agentId: string) {
    await fetch(`/api/projects/${projectId}/agents?agentId=${agentId}`, {
      method: 'DELETE',
    });
    await fetchAssigned();
  }

  async function cancelTask(taskId: string) {
    await fetch(`/api/tasks/${taskId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'CANCELLED' }),
    });
    await fetchActiveTasks();
  }

  const linkedIds = new Set(links.map((l) => l.agent.id));
  const availableForPicker = available.filter((a) => !linkedIds.has(a.id));
  const hasActiveWork = activeTasks.length > 0;
  const hasRecentWork = recentTasks.length > 0;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[20rem]">
        <Loader2 className="h-[2rem] w-[2rem] animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto px-[1.5rem] py-[1.25rem] space-y-[2rem]">
      {/* ═══════ SECTION 1: Active Work ═══════ */}
      <section>
        <div className="flex items-center gap-[0.5rem] mb-[1rem]">
          <div className="h-[0.5rem] w-[0.5rem] rounded-full bg-[#22C55E] animate-pulse" />
          <h2 className="sf-heading text-[1rem] text-[#0F172A]">Actief werk</h2>
          {hasActiveWork && (
            <span className="sf-label text-[0.625rem] text-[#3BA7E0] bg-[#3BA7E0]/10 px-[0.5rem] py-[0.125rem] rounded-full">
              {activeTasks.length} actief
            </span>
          )}
        </div>

        {hasActiveWork ? (
          <div className="space-y-[0.75rem]">
            {activeTasks.map((at) => (
              <AgentLiveCard
                key={at.id}
                taskId={at.id}
                agentName={at.agent.name}
                characterId={at.agent.name.toLowerCase()}
                status={at.status}
                startedAt={at.startedAt}
                task={at.task}
                onCancel={() => cancelTask(at.id)}
              />
            ))}
          </div>
        ) : (
          <div
            className="rounded-[1rem] p-[1.5rem] text-center"
            style={{
              background: 'rgba(255,255,255,0.72)',
              backdropFilter: 'blur(16px)',
              border: '1px dashed #CBD5E1',
            }}
          >
            <Bot className="mx-auto h-[1.5rem] w-[1.5rem] text-[#94A3B8] mb-[0.5rem]" />
            <p className="text-[0.8125rem] text-[#94A3B8]">
              Geen AI medewerkers actief op dit project.
            </p>
            <p className="text-[0.6875rem] text-[#CBD5E1] mt-[0.25rem]">
              Wijs een agent toe aan een kanban taak en klik &quot;Run Agent&quot; om te starten.
            </p>
          </div>
        )}

        {/* Recent completed tasks */}
        {hasRecentWork && !hasActiveWork && (
          <div className="mt-[1rem]">
            <h3 className="sf-label text-[0.6875rem] text-[#94A3B8] mb-[0.5rem]">Recent afgerond</h3>
            <div className="space-y-[0.5rem]">
              {recentTasks.slice(0, 5).map((rt) => {
                const char = getCharacterById(rt.agent.name.toLowerCase());
                const color = char?.color.dominant || '#94A3B8';
                const isSuccess = rt.status === 'SUCCEEDED';
                return (
                  <div
                    key={rt.id}
                    className="flex items-center gap-[0.75rem] rounded-[0.75rem] px-[0.75rem] py-[0.5rem]"
                    style={{
                      background: 'rgba(255,255,255,0.6)',
                      border: `1px solid ${isSuccess ? '#22C55E' : '#EF4444'}15`,
                    }}
                  >
                    {char ? (
                      <div
                        className="relative w-[1.5rem] h-[1.5rem] rounded-[0.375rem] overflow-hidden shrink-0"
                        style={{ border: `1.5px solid ${color}30` }}
                      >
                        <Image src={`/api/team-image/${char.id}`} alt={char.name} fill className="object-cover object-[center_15%]" />
                      </div>
                    ) : (
                      <Bot className="h-[1rem] w-[1rem] text-[#94A3B8]" />
                    )}
                    <div className="min-w-0 flex-1">
                      <span className="text-[0.75rem] font-medium text-[#0F172A] truncate block">{rt.agent.name}</span>
                      <span className="text-[0.6875rem] text-[#94A3B8] truncate block">{rt.task}</span>
                    </div>
                    {isSuccess ? (
                      <CheckCircle2 className="h-[0.875rem] w-[0.875rem] text-[#22C55E] shrink-0" />
                    ) : (
                      <XCircle className="h-[0.875rem] w-[0.875rem] text-[#EF4444] shrink-0" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* ═══════ SECTION 2: Assigned Agents ═══════ */}
      <section>
        <div className="flex items-center justify-between mb-[1rem]">
          <div>
            <h2 className="sf-heading text-[1rem] text-[#0F172A]">AI Team</h2>
            <p className="text-[0.75rem] text-[#94A3B8] mt-[0.125rem]">
              Agents die voor dit project werken. Zij zien automatisch de project-context en gekoppelde kennis.
            </p>
          </div>
          <Button onClick={() => setPickerOpen(true)} disabled={availableForPicker.length === 0} size="sm">
            <Plus className="h-[0.75rem] w-[0.75rem] mr-[0.25rem]" />
            Toevoegen
          </Button>
        </div>

        {links.length === 0 ? (
          <div
            className="rounded-[1rem] p-[1.5rem] text-center"
            style={{
              background: 'rgba(255,255,255,0.72)',
              backdropFilter: 'blur(16px)',
              border: '1px dashed #CBD5E1',
            }}
          >
            <Bot className="mx-auto h-[1.5rem] w-[1.5rem] text-[#94A3B8] mb-[0.5rem]" />
            <p className="text-[0.8125rem] text-[#94A3B8]">
              Geen agents gekoppeld aan dit project.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[0.75rem]">
            {links.map((l) => {
              const char = getCharacterById(l.agent.name.toLowerCase());
              const color = char?.color.dominant || '#3BA7E0';
              const colorSecondary = char?.color.secondary || '#6EC1E4';
              const Icon = ROLE_ICON[l.role];
              const isActive = l.agent.status === 'RUNNING';

              return (
                <div
                  key={l.id}
                  className="rounded-[1rem] overflow-hidden transition-all duration-200 hover:shadow-md group"
                  style={{
                    background: 'rgba(255,255,255,0.82)',
                    backdropFilter: 'blur(20px)',
                    border: `1px solid ${color}20`,
                  }}
                >
                  {/* Gradient top accent */}
                  <div
                    className="h-[0.1875rem]"
                    style={{ background: `linear-gradient(90deg, ${color}, ${colorSecondary}, transparent)` }}
                  />

                  <div className="p-[1rem]">
                    <div className="flex items-start justify-between gap-[0.5rem]">
                      <div className="flex items-center gap-[0.75rem]">
                        {/* Character avatar */}
                        {char ? (
                          <div
                            className="relative w-[2.5rem] h-[2.5rem] rounded-[0.625rem] overflow-hidden shrink-0"
                            style={{
                              border: `2px solid ${color}40`,
                              boxShadow: isActive ? `0 0 0.75rem ${color}25` : 'none',
                            }}
                          >
                            <Image
                              src={`/api/team-image/${char.id}`}
                              alt={char.name}
                              fill
                              className="object-cover object-[center_15%]"
                            />
                            {isActive && (
                              <div
                                className="absolute inset-0 rounded-[0.625rem] animate-ping"
                                style={{ border: `2px solid ${color}25` }}
                              />
                            )}
                          </div>
                        ) : (
                          <span
                            className="h-[2.5rem] w-[2.5rem] rounded-[0.625rem] flex items-center justify-center"
                            style={{ backgroundColor: `${color}15`, color }}
                          >
                            <Bot className="h-[1.25rem] w-[1.25rem]" />
                          </span>
                        )}

                        <div className="min-w-0">
                          <div className="text-[0.875rem] font-semibold text-[#0F172A]">
                            {l.agent.name}
                          </div>
                          <div className="text-[0.6875rem] text-[#94A3B8]">
                            {l.agent.title ?? l.agent.role}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeAgent(l.agent.id)}
                        className="text-[#CBD5E1] hover:text-[#EF4444] transition-colors opacity-0 group-hover:opacity-100"
                        title="Verwijderen"
                      >
                        <Trash2 className="h-[0.75rem] w-[0.75rem]" />
                      </button>
                    </div>

                    {/* Footer: role + status */}
                    <div className="flex items-center justify-between mt-[0.75rem] pt-[0.5rem]" style={{ borderTop: `1px solid ${color}10` }}>
                      <span
                        className="inline-flex items-center gap-[0.25rem] text-[0.6875rem] font-medium"
                        style={{ color }}
                      >
                        <Icon className="h-[0.75rem] w-[0.75rem]" />
                        {ROLE_LABEL[l.role]}
                      </span>
                      <span
                        className={cn(
                          'inline-flex items-center gap-[0.25rem] text-[0.6875rem]',
                          l.agent.status === 'IDLE' && 'text-[#94A3B8]',
                          l.agent.status === 'RUNNING' && 'text-[#22C55E]',
                          l.agent.status === 'PAUSED' && 'text-[#F59E0B]'
                        )}
                      >
                        <span className="h-[0.375rem] w-[0.375rem] rounded-full bg-current" />
                        {l.agent.status === 'IDLE' ? 'Beschikbaar' : l.agent.status === 'RUNNING' ? 'Bezig' : l.agent.status}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ═══════ Picker Dialog ═══════ */}
      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Agent toevoegen</DialogTitle>
            <DialogDescription>
              Kies een AI medewerker en wijs een rol toe voor dit project.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-[0.75rem]">
            <div>
              <label className="sf-label text-[0.6875rem] text-[#94A3B8]">Agent</label>
              <Select value={selectedAgent} onValueChange={setSelectedAgent}>
                <SelectTrigger>
                  <SelectValue placeholder="Kies een agent" />
                </SelectTrigger>
                <SelectContent>
                  {availableForPicker.map((a) => {
                    const char = getCharacterById(a.name.toLowerCase());
                    return (
                      <SelectItem key={a.id} value={a.id}>
                        <span className="flex items-center gap-[0.5rem]">
                          {char ? (
                            <span
                              className="relative inline-block w-[1.25rem] h-[1.25rem] rounded-[0.3125rem] overflow-hidden shrink-0"
                            >
                              <Image
                                src={`/api/team-image/${char.id}`}
                                alt={char.name}
                                fill
                                className="object-cover object-[center_15%]"
                              />
                            </span>
                          ) : (
                            <Bot className="h-[0.875rem] w-[0.875rem] text-[#94A3B8]" />
                          )}
                          <span>{a.name}</span>
                          {a.title && <span className="text-[#94A3B8]">· {a.title}</span>}
                        </span>
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="sf-label text-[0.6875rem] text-[#94A3B8]">Rol</label>
              <Select
                value={selectedRole}
                onValueChange={(v) => setSelectedRole(v as ProjectAgent['role'])}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="lead">Lead — verantwoordelijk voor het resultaat</SelectItem>
                  <SelectItem value="executor">Uitvoerder — bouwt de taken</SelectItem>
                  <SelectItem value="reviewer">Reviewer — controleert het werk</SelectItem>
                  <SelectItem value="observer">Waarnemer — kijkt mee, grijpt niet in</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPickerOpen(false)}>
              Annuleren
            </Button>
            <Button onClick={assignAgent} disabled={!selectedAgent}>
              Toevoegen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
