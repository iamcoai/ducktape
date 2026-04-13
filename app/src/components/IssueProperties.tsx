'use client';

import { useMemo, useState, type ChangeEvent } from 'react';
import { pickTextColorForPillBg } from '@/lib/color-contrast';
import { Link } from '@/lib/router';
import type { Issue } from '@/lib/paperclip-shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { agentsApi } from '@/lib/api/agents';
import { authApi } from '@/lib/api/auth';
import { issuesApi } from '@/lib/api/issues';
import { projectsApi } from '@/lib/api/projects';
import { useCompany } from '@/context/CompanyContext';
import { queryKeys } from '@/lib/queryKeys';
import { useProjectOrder } from '@/hooks/useProjectOrder';
import { getRecentAssigneeIds, sortAgentsByRecency, trackRecentAssignee } from '@/lib/recent-assignees';
import { formatAssigneeUserLabel } from '@/lib/assignees';
import { StatusIcon } from '@/components/StatusIcon';
import { PriorityIcon } from '@/components/PriorityIcon';
import { Identity } from '@/components/Identity';
import { formatDate, cn, projectUrl } from '@/lib/utils';
import { timeAgo } from '@/lib/timeAgo';
import { Separator } from '@/components/ui/separator';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { User, Hexagon, ArrowUpRight, Tag, Plus, Trash2 } from 'lucide-react';
import { AgentIcon } from '@/components/AgentIconPicker';

interface IssuePropertiesProps {
  issue: Issue;
  onUpdate: (data: Record<string, unknown>) => void;
  inline?: boolean;
}

function PropertyRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 py-1.5">
      <span className="text-xs text-muted-foreground shrink-0 w-20">{label}</span>
      <div className="flex items-center gap-1.5 min-w-0 flex-1">{children}</div>
    </div>
  );
}

function PropertyPicker({
  inline,
  label,
  open,
  onOpenChange,
  triggerContent,
  triggerClassName,
  popoverClassName,
  popoverAlign = 'end',
  extra,
  children,
}: {
  inline?: boolean;
  label: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  triggerContent: React.ReactNode;
  triggerClassName?: string;
  popoverClassName?: string;
  popoverAlign?: 'start' | 'center' | 'end';
  extra?: React.ReactNode;
  children: React.ReactNode;
}) {
  const btnCn = cn(
    'inline-flex items-center gap-1.5 cursor-pointer hover:bg-accent/50 rounded px-1 -mx-1 py-0.5 transition-colors',
    triggerClassName,
  );

  if (inline) {
    return (
      <div>
        <PropertyRow label={label}>
          <button className={btnCn} onClick={() => onOpenChange(!open)}>
            {triggerContent}
          </button>
          {extra}
        </PropertyRow>
        {open && (
          <div className={cn('rounded-md border border-border bg-popover p-1 mb-2', popoverClassName)}>
            {children}
          </div>
        )}
      </div>
    );
  }

  return (
    <PropertyRow label={label}>
      <Popover open={open} onOpenChange={onOpenChange}>
        <PopoverTrigger asChild>
          <button className={btnCn}>{triggerContent}</button>
        </PopoverTrigger>
        <PopoverContent className={cn('p-1', popoverClassName)} align={popoverAlign} collisionPadding={16}>
          {children}
        </PopoverContent>
      </Popover>
      {extra}
    </PropertyRow>
  );
}

export function IssueProperties({ issue, onUpdate, inline }: IssuePropertiesProps) {
  const { selectedCompanyId } = useCompany();
  const queryClient = useQueryClient();
  const companyId = issue.companyId ?? selectedCompanyId;
  const [assigneeOpen, setAssigneeOpen] = useState(false);
  const [assigneeSearch, setAssigneeSearch] = useState('');
  const [projectOpen, setProjectOpen] = useState(false);
  const [projectSearch, setProjectSearch] = useState('');
  const [labelsOpen, setLabelsOpen] = useState(false);
  const [labelSearch, setLabelSearch] = useState('');
  const [newLabelName, setNewLabelName] = useState('');
  const [newLabelColor, setNewLabelColor] = useState('#6366f1');

  const { data: session } = useQuery({
    queryKey: queryKeys.auth.session,
    queryFn: () => authApi.getSession(),
  });
  const currentUserId = session?.user?.id ?? session?.session?.userId;

  const { data: agents } = useQuery({
    queryKey: queryKeys.agents.list(companyId!),
    queryFn: () => agentsApi.list(companyId!),
    enabled: !!companyId,
  });

  const { data: projects } = useQuery({
    queryKey: queryKeys.projects.list(companyId!),
    queryFn: () => projectsApi.list(companyId!),
    enabled: !!companyId,
  });
  const activeProjects = useMemo(
    () => (projects ?? []).filter((p) => !p.archivedAt || p.id === issue.projectId),
    [projects, issue.projectId],
  );
  const { orderedProjects } = useProjectOrder({
    projects: activeProjects,
    companyId,
    userId: currentUserId,
  });

  const { data: labels } = useQuery({
    queryKey: queryKeys.issues.labels(companyId!),
    queryFn: () => issuesApi.listLabels(companyId!),
    enabled: !!companyId,
  });

  const createLabel = useMutation({
    mutationFn: (data: { name: string; color: string }) => issuesApi.createLabel(companyId!, data),
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.issues.labels(companyId!) });
      onUpdate({ labelIds: [...(issue.labelIds ?? []), created.id] });
      setNewLabelName('');
    },
  });

  const deleteLabel = useMutation({
    mutationFn: (labelId: string) => issuesApi.deleteLabel(labelId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.issues.labels(companyId!) });
      queryClient.invalidateQueries({ queryKey: queryKeys.issues.list(companyId!) });
      queryClient.invalidateQueries({ queryKey: queryKeys.issues.detail(issue.id) });
    },
  });

  const toggleLabel = (labelId: string) => {
    const ids = issue.labelIds ?? [];
    const next = ids.includes(labelId)
      ? ids.filter((id) => id !== labelId)
      : [...ids, labelId];
    onUpdate({ labelIds: next });
  };

  const agentName = (id: string | null) => {
    if (!id || !agents) return null;
    const agent = agents.find((a) => a.id === id);
    return agent?.name ?? id.slice(0, 8);
  };

  const projectName = (id: string | null) => {
    if (!id) return id?.slice(0, 8) ?? 'None';
    const project = orderedProjects.find((p) => p.id === id);
    return project?.name ?? id.slice(0, 8);
  };
  const currentProject = issue.projectId
    ? orderedProjects.find((project) => project.id === issue.projectId) ?? null
    : null;
  const projectLink = (id: string | null) => {
    if (!id) return null;
    const project = projects?.find((p) => p.id === id) ?? null;
    return project ? projectUrl(project) : `/projects/${id}`;
  };

  const recentAssigneeIds = useMemo(() => getRecentAssigneeIds(), [assigneeOpen]);
  const sortedAgents = useMemo(
    () => sortAgentsByRecency((agents ?? []).filter((a) => a.status !== 'terminated'), recentAssigneeIds),
    [agents, recentAssigneeIds],
  );

  const assignee = issue.assigneeAgentId
    ? agents?.find((a) => a.id === issue.assigneeAgentId)
    : null;
  const userLabel = (userId: string | null | undefined) => formatAssigneeUserLabel(userId, currentUserId);
  const assigneeUserLabel = userLabel(issue.assigneeUserId);
  const creatorUserLabel = userLabel((issue as Issue & { createdByUserId?: string | null }).createdByUserId);

  const labelsTrigger = (issue.labels ?? []).length > 0 ? (
    <div className="flex items-center gap-1 flex-wrap">
      {(issue.labels ?? []).slice(0, 3).map((label) => (
        <span
          key={label.id}
          className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium border"
          style={{
            borderColor: label.color,
            backgroundColor: `${label.color}22`,
            color: pickTextColorForPillBg(label.color, 0.13),
          }}
        >
          {label.name}
        </span>
      ))}
      {(issue.labels ?? []).length > 3 && (
        <span className="text-[10px] text-muted-foreground">+{(issue.labels ?? []).length - 3}</span>
      )}
    </div>
  ) : (
    <span className="text-xs text-muted-foreground">None</span>
  );

  return (
    <div className="space-y-3">
      <div className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Properties</div>

      <PropertyRow label="Status">
        <StatusIcon status={issue.status} onChange={(status) => onUpdate({ status })} showLabel />
      </PropertyRow>

      <PropertyRow label="Priority">
        <PriorityIcon priority={issue.priority ?? 'medium'} onChange={(priority) => onUpdate({ priority })} showLabel />
      </PropertyRow>

      <Separator />

      <PropertyPicker
        inline={inline}
        label="Assignee"
        open={assigneeOpen}
        onOpenChange={setAssigneeOpen}
        triggerContent={
          assignee ? (
            <span className="inline-flex items-center gap-2">
              <AgentIcon icon={assignee.icon} className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm">{assignee.name}</span>
            </span>
          ) : assigneeUserLabel ? (
            <span className="inline-flex items-center gap-2">
              <User className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm">{assigneeUserLabel}</span>
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">Unassigned</span>
          )
        }
      >
        <div className="p-2 space-y-2">
          <Input
            value={assigneeSearch}
            onChange={(e: ChangeEvent<HTMLInputElement>) => setAssigneeSearch(e.target.value)}
            placeholder="Search assignees..."
            className="h-8 text-sm"
          />
          <div className="space-y-1 max-h-52 overflow-y-auto">
            {sortedAgents
              .filter((agent) => agent.name.toLowerCase().includes(assigneeSearch.toLowerCase()))
              .map((agent) => (
                <button
                  key={agent.id}
                  className={cn(
                    'flex w-full items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-accent',
                    issue.assigneeAgentId === agent.id && 'bg-accent',
                  )}
                  onClick={() => {
                    onUpdate({ assigneeAgentId: agent.id, assigneeUserId: null });
                    trackRecentAssignee(agent.id);
                    setAssigneeOpen(false);
                  }}
                >
                  <AgentIcon icon={agent.icon} className="h-4 w-4 text-muted-foreground" />
                  <span>{agent.name}</span>
                </button>
              ))}
            <button
              className={cn(
                'flex w-full items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-accent',
                !issue.assigneeAgentId && !issue.assigneeUserId && 'bg-accent',
              )}
              onClick={() => {
                onUpdate({ assigneeAgentId: null, assigneeUserId: null });
                setAssigneeOpen(false);
              }}
            >
              <User className="h-4 w-4 text-muted-foreground" />
              <span>Unassigned</span>
            </button>
          </div>
        </div>
      </PropertyPicker>

      <PropertyPicker
        inline={inline}
        label="Project"
        open={projectOpen}
        onOpenChange={setProjectOpen}
        triggerContent={
          currentProject ? (
            <span className="inline-flex items-center gap-2">
              <Hexagon className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm">{projectName(currentProject.id)}</span>
            </span>
          ) : (
            <span className="text-xs text-muted-foreground">None</span>
          )
        }
        extra={
          currentProject && projectLink(currentProject.id) ? (
            <Link
              to={projectLink(currentProject.id)!}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          ) : null
        }
      >
        <div className="p-2 space-y-2">
          <Input
            value={projectSearch}
            onChange={(e: ChangeEvent<HTMLInputElement>) => setProjectSearch(e.target.value)}
            placeholder="Search projects..."
            className="h-8 text-sm"
          />
          <div className="space-y-1 max-h-52 overflow-y-auto">
            {orderedProjects
              .filter((project) => project.name.toLowerCase().includes(projectSearch.toLowerCase()))
              .map((project) => (
                <button
                  key={project.id}
                  className={cn(
                    'flex w-full items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-accent',
                    issue.projectId === project.id && 'bg-accent',
                  )}
                  onClick={() => {
                    onUpdate({ projectId: project.id });
                    setProjectOpen(false);
                  }}
                >
                  <Hexagon className="h-4 w-4 text-muted-foreground" />
                  <span>{project.name}</span>
                </button>
              ))}
            <button
              className={cn(
                'flex w-full items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-accent',
                !issue.projectId && 'bg-accent',
              )}
              onClick={() => {
                onUpdate({ projectId: null });
                setProjectOpen(false);
              }}
            >
              <Hexagon className="h-4 w-4 text-muted-foreground" />
              <span>None</span>
            </button>
          </div>
        </div>
      </PropertyPicker>

      <PropertyPicker
        inline={inline}
        label="Labels"
        open={labelsOpen}
        onOpenChange={setLabelsOpen}
        triggerContent={labelsTrigger}
      >
        <div className="p-2 space-y-2">
          <Input
            value={labelSearch}
            onChange={(e: ChangeEvent<HTMLInputElement>) => setLabelSearch(e.target.value)}
            placeholder="Search labels..."
            className="h-8 text-sm"
          />
          <div className="space-y-1 max-h-52 overflow-y-auto">
            {(labels ?? [])
              .filter((label) => label.name.toLowerCase().includes(labelSearch.toLowerCase()))
              .map((label) => {
                const isSelected = (issue.labelIds ?? []).includes(label.id);
                return (
                  <div key={label.id} className="flex items-center justify-between gap-2">
                    <button
                      className={cn(
                        'flex items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-accent flex-1',
                        isSelected && 'bg-accent',
                      )}
                      onClick={() => toggleLabel(label.id)}
                    >
                      <Tag className="h-4 w-4" style={{ color: label.color }} />
                      <span>{label.name}</span>
                    </button>
                    <button
                      className="p-1 text-muted-foreground hover:text-destructive"
                      onClick={() => deleteLabel.mutate(label.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
          </div>
          <div className="border-t border-border pt-2 space-y-2">
            <div className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">New label</div>
            <Input
              value={newLabelName}
              onChange={(e: ChangeEvent<HTMLInputElement>) => setNewLabelName(e.target.value)}
              placeholder="Label name"
              className="h-8 text-sm"
            />
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={newLabelColor}
                onChange={(e: ChangeEvent<HTMLInputElement>) => setNewLabelColor(e.target.value)}
                className="h-8 w-8 rounded"
              />
              <Button
                size="sm"
                onClick={() => {
                  if (!newLabelName.trim()) return;
                  createLabel.mutate({ name: newLabelName.trim(), color: newLabelColor });
                }}
              >
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                Add
              </Button>
            </div>
          </div>
        </div>
      </PropertyPicker>

      <Separator />

      <PropertyRow label="Created">
        <span className="text-xs text-muted-foreground">{formatDate(issue.createdAt)}</span>
        <span className="text-xs text-muted-foreground">({timeAgo(issue.createdAt)})</span>
      </PropertyRow>

      <PropertyRow label="Updated">
        <span className="text-xs text-muted-foreground">{formatDate(issue.updatedAt)}</span>
        <span className="text-xs text-muted-foreground">({timeAgo(issue.updatedAt)})</span>
      </PropertyRow>

      {creatorUserLabel && (
        <PropertyRow label="Creator">
          <Identity name={creatorUserLabel} size="sm" />
        </PropertyRow>
      )}
    </div>
  );
}
