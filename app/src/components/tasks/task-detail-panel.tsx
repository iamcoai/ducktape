'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  Check,
  Circle,
  Plus,
  Send,
  Loader2,
  Clock,
  User,
  ArrowRight,
  Bot,
  BookOpen,
  Coins,
  X,
  ListTodo,
} from 'lucide-react';

interface TaskDetail {
  id: string;
  title: string;
  description: string | null;
  priority: string;
  labels: string;
  taskNumber: string | null;
  dueDate: string | null;
  startDate: string | null;
  estimatedHours: number | null;
  dependencies: string;
  dateAssign: string | null;
  dateLastStageUpdate: string | null;
  assignee: {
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
  milestone: {
    id: string;
    name: string;
    deadline: string | null;
    isReached: boolean;
  } | null;
  subtasks: Array<{ id: string; title: string; order: number }>;
  checklist: Array<{
    id: string;
    title: string;
    completed: boolean;
    order: number;
  }>;
  comments: Array<{
    id: string;
    content: string;
    author: {
      id: string;
      name: string | null;
      email: string;
      employee?: {
        id: string;
        name: string;
        jobTitle: string | null;
        status: string;
      } | null;
    };
    createdAt: string;
  }>;
  activities: Array<{
    id: string;
    action: string;
    field: string | null;
    oldValue: string | null;
    newValue: string | null;
    user: {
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
    createdAt: string;
  }>;
  column: {
    name: string;
    board: {
      project: {
        id: string;
        name: string;
        prefix: string;
        milestones: Array<{ id: string; name: string; deadline: string | null; isReached: boolean }>;
        members: Array<{
          id: string;
          role: string;
          user: {
            id: string;
            name: string | null;
            email: string;
            employee?: {
              id: string;
              name: string;
              jobTitle: string | null;
              status: string;
            } | null;
          };
        }>;
      } | null;
    } | null;
  };
  agentTask: {
    id: string;
    status: string;
    progress: number;
    label: string | null;
    createdAt: string;
  } | null;
}

interface AgentActivity {
  activities: Array<{ id: string; action: string; details: Record<string, unknown> | null; createdAt: string }>;
  knowledgeFiles: Array<{ id: string; name: string; category: string | null }>;
  knowledgeQueries: Array<{ query: string; count: number; files: Array<{ id: string; name: string }>; at: string }>;
  costEvents: Array<{ provider: string; model: string; inputTokens: number; outputTokens: number; costCents: number; occurredAt: string }>;
  totalCostCents: number;
}

const PRIORITY_COLORS: Record<string, string> = {
  URGENT: 'text-red-500',
  HIGH: 'text-orange-500',
  MEDIUM: 'text-yellow-500',
  LOW: 'text-blue-500',
};

function actorLabel(actor?: {
  name: string | null;
  email: string;
  employee?: { name: string; jobTitle: string | null } | null;
} | null) {
  if (!actor) return 'Onbekend';
  return actor.employee?.name || actor.name || actor.email;
}

export function TaskDetailPanel({
  taskId,
  open,
  onClose,
  onUpdate,
}: {
  taskId: string | null;
  open: boolean;
  onClose: () => void;
  onUpdate?: () => void;
}) {
  const [task, setTask] = useState<TaskDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [newCheckItem, setNewCheckItem] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [agentRunning, setAgentRunning] = useState(false);
  const [agentActivity, setAgentActivity] = useState<AgentActivity | null>(null);
  const [agentActivityLoading, setAgentActivityLoading] = useState(false);

  // Inline editing state
  const [editingTitle, setEditingTitle] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editingDescription, setEditingDescription] = useState(false);
  const [editDescription, setEditDescription] = useState('');
  const titleInputRef = useRef<HTMLInputElement>(null);
  const descInputRef = useRef<HTMLTextAreaElement>(null);

  const fetchTask = useCallback(async () => {
    if (!taskId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/kanban/tasks/${taskId}`);
      if (res.ok) setTask(await res.json());
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  const fetchAgentActivity = useCallback(async (agentTaskId: string) => {
    setAgentActivityLoading(true);
    try {
      const res = await fetch(`/api/tasks/${agentTaskId}/activity`);
      if (res.ok) setAgentActivity(await res.json());
    } finally {
      setAgentActivityLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open && taskId) {
      setAgentActivity(null);
      setEditingTitle(false);
      setEditingDescription(false);
      fetchTask();
    }
  }, [open, taskId, fetchTask]);

  useEffect(() => {
    if (editingTitle) titleInputRef.current?.focus();
  }, [editingTitle]);

  useEffect(() => {
    if (editingDescription) descInputRef.current?.focus();
  }, [editingDescription]);

  const handleUpdateField = async (fields: Record<string, unknown>) => {
    if (!taskId) return;
    await fetch('/api/kanban/tasks', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: taskId, ...fields }),
    });
    await fetchTask();
    onUpdate?.();
  };

  const handleSaveTitle = async () => {
    const trimmed = editTitle.trim();
    setEditingTitle(false);
    if (!trimmed || trimmed === task?.title) return;
    await handleUpdateField({ title: trimmed });
  };

  const handleSaveDescription = async () => {
    setEditingDescription(false);
    if (editDescription === (task?.description ?? '')) return;
    await handleUpdateField({ description: editDescription || null });
  };

  const handleAddComment = async () => {
    if (!newComment.trim() || !taskId) return;
    setSubmitting(true);
    try {
      await fetch(`/api/kanban/tasks/${taskId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: newComment }),
      });
      setNewComment('');
      await fetchTask();
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddCheckItem = async () => {
    if (!newCheckItem.trim() || !taskId) return;
    await fetch(`/api/kanban/tasks/${taskId}/checklist`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: newCheckItem }),
    });
    setNewCheckItem('');
    await fetchTask();
  };

  const handleToggleCheckItem = async (itemId: string, completed: boolean) => {
    await fetch(`/api/kanban/tasks/${taskId}/checklist`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId, completed: !completed }),
    });
    await fetchTask();
    onUpdate?.();
  };

  const handleDeleteCheckItem = async (itemId: string) => {
    await fetch(`/api/kanban/tasks/${taskId}/checklist?itemId=${itemId}`, {
      method: 'DELETE',
    });
    await fetchTask();
  };

  const handleRunAgent = async () => {
    if (!taskId) return;
    setAgentRunning(true);
    try {
      await fetch(`/api/kanban/tasks/${taskId}/agent-execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      await fetchTask();
      onUpdate?.();
    } finally {
      setAgentRunning(false);
    }
  };

  const handleApproveReject = async (action: 'approve' | 'reject') => {
    if (!taskId) return;
    await fetch(`/api/kanban/tasks/${taskId}/agent-approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    await fetchTask();
    onUpdate?.();
  };

  const checklistProgress =
    task && task.checklist.length > 0
      ? Math.round(
          (task.checklist.filter((c) => c.completed).length /
            task.checklist.length) *
            100
        )
      : 0;

  return (
    <TooltipProvider>
      <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
        <SheetContent className="overflow-y-auto w-full sm:max-w-[32rem]">
          {loading || !task ? (
            <div className="flex items-center justify-center h-[10rem]">
              <Loader2 className="h-[1.5rem] w-[1.5rem] animate-spin text-muted-foreground" />
            </div>
          ) : (
            <>
              <SheetHeader className="space-y-[0.25rem]">
                <div className="flex items-center gap-[0.5rem] flex-wrap">
                  {task.taskNumber && (
                    <Badge variant="outline" className="font-mono text-[0.6875rem]">
                      {task.taskNumber}
                    </Badge>
                  )}
                  <Badge variant="outline" className={`text-[0.6875rem] ${PRIORITY_COLORS[task.priority]}`}>
                    {task.priority === 'URGENT' ? 'Urgent'
                      : task.priority === 'HIGH' ? 'Hoog'
                      : task.priority === 'MEDIUM' ? 'Normaal'
                      : 'Laag'}
                  </Badge>
                  <Badge variant="outline" className="text-[0.6875rem] text-muted-foreground">
                    {task.column.name}
                  </Badge>
                </div>
                <SheetTitle className="text-[1.125rem] leading-snug">{task.title}</SheetTitle>
              </SheetHeader>

              {/* Agent Actions */}
              <div className="flex gap-[0.5rem] mt-[0.75rem] flex-wrap">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleRunAgent}
                      disabled={agentRunning}
                      className="text-[0.75rem]"
                    >
                      {agentRunning ? (
                        <Loader2 className="h-[0.75rem] w-[0.75rem] animate-spin mr-[0.25rem]" />
                      ) : (
                        <Bot className="h-[0.75rem] w-[0.75rem] mr-[0.25rem]" />
                      )}
                      Start Agent
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p className="text-[0.75rem]">Een AI-assistent werkt automatisch aan deze taak</p>
                  </TooltipContent>
                </Tooltip>

                {task.agentTask?.status === 'SUCCEEDED' && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleApproveReject('approve')}
                      className="text-[0.75rem] text-green-600 border-green-200 hover:bg-green-50 dark:hover:bg-green-950"
                    >
                      <Check className="h-[0.75rem] w-[0.75rem] mr-[0.25rem]" />
                      Goedkeuren
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleApproveReject('reject')}
                      className="text-[0.75rem] text-red-500 border-red-200 hover:bg-red-50 dark:hover:bg-red-950"
                    >
                      <X className="h-[0.75rem] w-[0.75rem] mr-[0.25rem]" />
                      Afwijzen
                    </Button>
                  </>
                )}
              </div>

              {/* Tabs */}
              <Tabs defaultValue="details" className="mt-[1rem]">
                <TabsList className={`w-full grid ${task.agentTask ? 'grid-cols-5' : 'grid-cols-4'}`}>
                  <TabsTrigger value="details" className="text-[0.6875rem]">Details</TabsTrigger>
                  <TabsTrigger value="comments" className="text-[0.6875rem]">
                    Opmerkingen
                    {task.comments.length > 0 && (
                      <span className="ml-[0.2rem] opacity-60">({task.comments.length})</span>
                    )}
                  </TabsTrigger>
                  <TabsTrigger value="activity" className="text-[0.6875rem]">Activiteit</TabsTrigger>
                  <TabsTrigger value="checklist" className="text-[0.6875rem]">
                    Checklist
                    {task.checklist.length > 0 && (
                      <span className="ml-[0.2rem] opacity-60">({checklistProgress}%)</span>
                    )}
                  </TabsTrigger>
                  {task.agentTask && (
                    <TabsTrigger
                      value="agent"
                      className="text-[0.6875rem]"
                      onClick={() => {
                        if (!agentActivity && task.agentTask) fetchAgentActivity(task.agentTask.id);
                      }}
                    >
                      <Bot className="h-[0.6875rem] w-[0.6875rem] mr-[0.2rem]" />
                      Agent
                    </TabsTrigger>
                  )}
                </TabsList>

                {/* Details Tab */}
                <TabsContent value="details" className="mt-[0.75rem]">
                  <div className="flex flex-col gap-[1rem]">
                    {/* Title inline edit */}
                    <div>
                      <p className="text-[0.6875rem] font-medium text-muted-foreground mb-[0.25rem] uppercase tracking-wide">
                        Titel
                      </p>
                      {editingTitle ? (
                        <Input
                          ref={titleInputRef}
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          onBlur={handleSaveTitle}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveTitle();
                            if (e.key === 'Escape') setEditingTitle(false);
                          }}
                          className="h-[2rem] text-[0.875rem]"
                        />
                      ) : (
                        <button
                          onClick={() => {
                            setEditTitle(task.title);
                            setEditingTitle(true);
                          }}
                          className="w-full text-left text-[0.875rem] font-medium rounded-[var(--radius)] px-[0.5rem] py-[0.375rem] hover:bg-accent transition-colors"
                        >
                          {task.title}
                        </button>
                      )}
                    </div>

                    {/* Description inline edit */}
                    <div>
                      <p className="text-[0.6875rem] font-medium text-muted-foreground mb-[0.25rem] uppercase tracking-wide">
                        Omschrijving
                      </p>
                      {editingDescription ? (
                        <Textarea
                          ref={descInputRef}
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          onBlur={handleSaveDescription}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') setEditingDescription(false);
                          }}
                          placeholder="Voeg een omschrijving toe..."
                          className="min-h-[5rem] text-[0.8125rem] resize-none"
                        />
                      ) : (
                        <button
                          onClick={() => {
                            setEditDescription(task.description ?? '');
                            setEditingDescription(true);
                          }}
                          className="w-full text-left text-[0.8125rem] rounded-[var(--radius)] px-[0.5rem] py-[0.375rem] hover:bg-accent transition-colors min-h-[2.5rem]"
                        >
                          {task.description ? (
                            <span>{task.description}</span>
                          ) : (
                            <span className="text-muted-foreground italic">Klik om een omschrijving toe te voegen...</span>
                          )}
                        </button>
                      )}
                    </div>

                    {/* Priority inline select */}
                    <div>
                      <p className="text-[0.6875rem] font-medium text-muted-foreground mb-[0.25rem] uppercase tracking-wide">
                        Prioriteit
                      </p>
                      <Select
                        value={task.priority}
                        onValueChange={(value) => handleUpdateField({ priority: value })}
                      >
                        <SelectTrigger className="h-[2rem] text-[0.8125rem]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="URGENT">Urgent</SelectItem>
                          <SelectItem value="HIGH">Hoog</SelectItem>
                          <SelectItem value="MEDIUM">Normaal</SelectItem>
                          <SelectItem value="LOW">Laag</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Meta fields */}
                    <div className="flex flex-col gap-[0.5rem]">
                      {(task.column.board?.project?.members?.length ?? 0) > 0 && (
                        <div>
                          <p className="text-[0.6875rem] font-medium text-muted-foreground mb-[0.25rem] uppercase tracking-wide">
                            Toegewezen aan
                          </p>
                          <Select
                            value={task.assignee?.id || '__none__'}
                            onValueChange={(value) => handleUpdateField({ assigneeId: value === '__none__' ? null : value })}
                          >
                            <SelectTrigger className="h-[2rem] text-[0.8125rem]">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="__none__">Niet toegewezen</SelectItem>
                              {(task.column.board?.project?.members ?? []).map((member) => (
                                <SelectItem key={member.user.id} value={member.user.id}>
                                  {actorLabel(member.user)}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}

                      {(task.column.board?.project?.milestones?.length ?? 0) > 0 && (
                        <div>
                          <p className="text-[0.6875rem] font-medium text-muted-foreground mb-[0.25rem] uppercase tracking-wide">
                            Milestone
                          </p>
                          <Select
                            value={task.milestone?.id || '__none__'}
                            onValueChange={(value) => handleUpdateField({ milestoneId: value === '__none__' ? null : value })}
                          >
                            <SelectTrigger className="h-[2rem] text-[0.8125rem]">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="__none__">Geen milestone</SelectItem>
                              {(task.column.board?.project?.milestones ?? []).map((milestone) => (
                                <SelectItem key={milestone.id} value={milestone.id}>
                                  {milestone.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}

                      <div>
                        <p className="text-[0.6875rem] font-medium text-muted-foreground mb-[0.25rem] uppercase tracking-wide">
                          Afhankelijkheden
                        </p>
                        <Input
                          value={task.dependencies || ''}
                          onChange={(e) => setTask((current) => current ? { ...current, dependencies: e.target.value } : current)}
                          onBlur={(e) => handleUpdateField({ dependencies: e.target.value })}
                          placeholder="Bijv. PRJ-12, PRJ-15"
                          className="h-[2rem] text-[0.8125rem]"
                        />
                      </div>

                      {task.assignee && (
                        <div className="flex items-center gap-[0.5rem] text-[0.8125rem]">
                          <User className="h-[0.875rem] w-[0.875rem] text-muted-foreground shrink-0" />
                          <span className="text-muted-foreground">Toegewezen aan:</span>
                          <span>{actorLabel(task.assignee)}</span>
                          {task.assignee.employee?.jobTitle && (
                            <span className="text-muted-foreground">· {task.assignee.employee.jobTitle}</span>
                          )}
                        </div>
                      )}
                      {task.dueDate && (
                        <div className="flex items-center gap-[0.5rem] text-[0.8125rem]">
                          <Clock className="h-[0.875rem] w-[0.875rem] text-muted-foreground shrink-0" />
                          <span className="text-muted-foreground">Deadline:</span>
                          <span>
                            {new Date(task.dueDate).toLocaleDateString('nl-NL', {
                              day: 'numeric',
                              month: 'long',
                              year: 'numeric',
                            })}
                          </span>
                        </div>
                      )}
                      {task.milestone && (
                        <div className="flex items-center gap-[0.5rem] text-[0.8125rem]">
                          <Circle className="h-[0.875rem] w-[0.875rem] text-muted-foreground shrink-0" />
                          <span className="text-muted-foreground">Milestone:</span>
                          <span>{task.milestone.name}</span>
                        </div>
                      )}
                      {task.estimatedHours && (
                        <div className="flex items-center gap-[0.5rem] text-[0.8125rem]">
                          <Clock className="h-[0.875rem] w-[0.875rem] text-muted-foreground shrink-0" />
                          <span className="text-muted-foreground">Geschatte tijd:</span>
                          <span>{task.estimatedHours} uur</span>
                        </div>
                      )}
                      {task.dependencies && (
                        <div className="flex items-center gap-[0.5rem] text-[0.8125rem]">
                          <ArrowRight className="h-[0.875rem] w-[0.875rem] text-muted-foreground shrink-0" />
                          <span className="text-muted-foreground">Afhankelijk van:</span>
                          <span>{task.dependencies}</span>
                        </div>
                      )}
                      {task.dateAssign && (
                        <div className="flex items-center gap-[0.5rem] text-[0.8125rem]">
                          <Clock className="h-[0.875rem] w-[0.875rem] text-muted-foreground shrink-0" />
                          <span className="text-muted-foreground">Toegewezen op:</span>
                          <span>{new Date(task.dateAssign).toLocaleDateString('nl-NL')}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-[0.5rem] text-[0.8125rem]">
                        <ArrowRight className="h-[0.875rem] w-[0.875rem] text-muted-foreground shrink-0" />
                        <span className="text-muted-foreground">Status:</span>
                        <span>{task.column.name}</span>
                      </div>
                    </div>

                    {/* Subtasks */}
                    {task.subtasks.length > 0 && (
                      <div>
                        <div className="flex items-center gap-[0.375rem] mb-[0.5rem]">
                          <ListTodo className="h-[0.875rem] w-[0.875rem] text-muted-foreground" />
                          <p className="text-[0.6875rem] font-medium text-muted-foreground uppercase tracking-wide">
                            Subtaken ({task.subtasks.length})
                          </p>
                        </div>
                        <div className="flex flex-col gap-[0.25rem]">
                          {task.subtasks.map((sub) => (
                            <div
                              key={sub.id}
                              className="flex items-center gap-[0.5rem] text-[0.8125rem] rounded-[var(--radius)] border px-[0.5rem] py-[0.375rem]"
                            >
                              <Circle className="h-[0.75rem] w-[0.75rem] text-muted-foreground shrink-0" />
                              <span className="truncate">{sub.title}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </TabsContent>

                {/* Comments Tab */}
                <TabsContent value="comments" className="mt-[0.75rem]">
                  <div className="flex flex-col gap-[0.75rem]">
                    <div className="flex gap-[0.5rem]">
                      <Textarea
                        placeholder="Schrijf een opmerking..."
                        value={newComment}
                        onChange={(e) => setNewComment(e.target.value)}
                        className="min-h-[3rem] text-[0.8125rem]"
                      />
                      <Button
                        size="icon"
                        onClick={handleAddComment}
                        disabled={submitting || !newComment.trim()}
                        className="h-[3rem] w-[3rem] shrink-0"
                      >
                        {submitting ? (
                          <Loader2 className="h-[1rem] w-[1rem] animate-spin" />
                        ) : (
                          <Send className="h-[1rem] w-[1rem]" />
                        )}
                      </Button>
                    </div>

                    {task.comments.map((comment) => (
                      <div
                        key={comment.id}
                        className="rounded-[var(--radius)] border p-[0.75rem]"
                      >
                        <div className="flex items-center gap-[0.5rem] mb-[0.25rem]">
                          <span className="text-[0.8125rem] font-medium">
                            {actorLabel(comment.author)}
                          </span>
                          {comment.author.employee?.jobTitle && (
                            <span className="text-[0.6875rem] text-muted-foreground">
                              {comment.author.employee.jobTitle}
                            </span>
                          )}
                          <span className="text-[0.6875rem] text-muted-foreground">
                            {new Date(comment.createdAt).toLocaleString('nl-NL', {
                              day: 'numeric',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-[0.8125rem]">{comment.content}</p>
                      </div>
                    ))}

                    {task.comments.length === 0 && (
                      <p className="text-[0.8125rem] text-muted-foreground text-center py-[1rem]">
                        Nog geen opmerkingen. Schrijf de eerste!
                      </p>
                    )}
                  </div>
                </TabsContent>

                {/* Activity Tab */}
                <TabsContent value="activity" className="mt-[0.75rem]">
                  <div className="flex flex-col gap-[0.5rem]">
                    {task.activities.map((activity) => (
                      <div
                        key={activity.id}
                        className="flex items-start gap-[0.5rem] text-[0.75rem] py-[0.375rem]"
                      >
                        <div className="h-[0.375rem] w-[0.375rem] rounded-full bg-muted-foreground mt-[0.375rem] shrink-0" />
                        <div>
                          <span className="font-medium">
                            {activity.user ? actorLabel(activity.user) : 'Systeem'}
                          </span>{' '}
                          {activity.user?.employee?.jobTitle && (
                            <span className="text-muted-foreground">
                              ({activity.user.employee.jobTitle}){' '}
                            </span>
                          )}
                          <span className="text-muted-foreground">
                            {activity.action === 'PRIORITY_CHANGED' ? 'prioriteit gewijzigd'
                              : activity.action === 'MOVED' ? 'taak verplaatst'
                              : activity.action === 'ASSIGNED' ? 'toegewezen'
                              : activity.action.toLowerCase().replace(/_/g, ' ')}
                          </span>
                          {activity.field && (
                            <span className="text-muted-foreground">
                              {activity.oldValue && ` van "${activity.oldValue}"`}
                              {activity.newValue && ` naar "${activity.newValue}"`}
                            </span>
                          )}
                          <p className="text-[0.6875rem] text-muted-foreground">
                            {new Date(activity.createdAt).toLocaleString('nl-NL', {
                              day: 'numeric',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </p>
                        </div>
                      </div>
                    ))}

                    {task.activities.length === 0 && (
                      <p className="text-[0.8125rem] text-muted-foreground text-center py-[1rem]">
                        Nog geen activiteit geregistreerd.
                      </p>
                    )}
                  </div>
                </TabsContent>

                {/* Checklist Tab */}
                <TabsContent value="checklist" className="mt-[0.75rem]">
                  <div className="flex flex-col gap-[0.5rem]">
                    {task.checklist.length > 0 && (
                      <div className="h-[0.375rem] bg-muted rounded-full overflow-hidden mb-[0.25rem]">
                        <div
                          className="h-full bg-primary transition-all"
                          style={{ width: `${checklistProgress}%` }}
                        />
                      </div>
                    )}

                    {task.checklist.map((item) => (
                      <div key={item.id} className="group flex items-center gap-[0.25rem]">
                        <button
                          onClick={() => handleToggleCheckItem(item.id, item.completed)}
                          className="flex items-center gap-[0.5rem] flex-1 text-left p-[0.375rem] rounded hover:bg-accent cursor-pointer"
                        >
                          {item.completed ? (
                            <Check className="h-[1rem] w-[1rem] text-primary shrink-0" />
                          ) : (
                            <Circle className="h-[1rem] w-[1rem] text-muted-foreground shrink-0" />
                          )}
                          <span
                            className={`text-[0.8125rem] ${
                              item.completed ? 'line-through text-muted-foreground' : ''
                            }`}
                          >
                            {item.title}
                          </span>
                        </button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => handleDeleteCheckItem(item.id)}
                          className="h-[1.5rem] w-[1.5rem] opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                        >
                          <X className="h-[0.75rem] w-[0.75rem]" />
                        </Button>
                      </div>
                    ))}

                    <div className="flex gap-[0.5rem] mt-[0.25rem]">
                      <Input
                        placeholder="Nieuw item toevoegen..."
                        value={newCheckItem}
                        onChange={(e) => setNewCheckItem(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleAddCheckItem()}
                        className="h-[2rem] text-[0.8125rem]"
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={handleAddCheckItem}
                        className="h-[2rem] px-[0.5rem]"
                        disabled={!newCheckItem.trim()}
                      >
                        <Plus className="h-[0.875rem] w-[0.875rem]" />
                      </Button>
                    </div>

                    {task.checklist.length === 0 && (
                      <p className="text-[0.8125rem] text-muted-foreground text-center py-[1rem]">
                        Nog geen items. Voeg je eerste item toe!
                      </p>
                    )}
                  </div>
                </TabsContent>

                {/* Agent Activiteit Tab */}
                {task.agentTask && (
                  <TabsContent value="agent" className="mt-[0.75rem]">
                    {agentActivityLoading ? (
                      <div className="flex items-center justify-center py-[2rem]">
                        <Loader2 className="h-[1.25rem] w-[1.25rem] animate-spin text-muted-foreground" />
                      </div>
                    ) : !agentActivity ? (
                      <div className="flex flex-col items-center gap-[0.5rem] py-[2rem] text-center">
                        <Bot className="h-[1.5rem] w-[1.5rem] text-muted-foreground/40" />
                        <p className="text-[0.8125rem] text-muted-foreground">
                          Klik op het Agent-tabblad om de activiteit te laden.
                        </p>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-[1rem]">
                        {/* Status header */}
                        <div className="flex items-center justify-between rounded-[var(--radius)] border p-[0.75rem]">
                          <div className="flex items-center gap-[0.5rem]">
                            <Bot className="h-[1rem] w-[1rem] text-muted-foreground" />
                            <span className="text-[0.8125rem] font-medium">
                              {task.agentTask.label || 'Agent taak'}
                            </span>
                          </div>
                          <Badge
                            variant={
                              task.agentTask.status === 'SUCCEEDED' ? 'default'
                              : task.agentTask.status === 'RUNNING' ? 'secondary'
                              : task.agentTask.status === 'FAILED' ? 'destructive'
                              : 'outline'
                            }
                            className="text-[0.6875rem]"
                          >
                            {task.agentTask.status === 'SUCCEEDED' ? 'Voltooid'
                              : task.agentTask.status === 'RUNNING' ? 'Bezig...'
                              : task.agentTask.status === 'FAILED' ? 'Mislukt'
                              : task.agentTask.status === 'QUEUED' ? 'In wachtrij'
                              : task.agentTask.status}
                          </Badge>
                        </div>

                        {agentActivity.totalCostCents > 0 && (
                          <div className="flex items-center gap-[0.375rem] text-[0.75rem] text-muted-foreground">
                            <Coins className="h-[0.875rem] w-[0.875rem]" />
                            <span>Kosten: €{(agentActivity.totalCostCents / 100).toFixed(4)}</span>
                          </div>
                        )}

                        {agentActivity.knowledgeFiles.length > 0 && (
                          <div>
                            <div className="flex items-center gap-[0.375rem] mb-[0.375rem]">
                              <BookOpen className="h-[0.75rem] w-[0.75rem] text-muted-foreground" />
                              <p className="text-[0.75rem] font-medium text-muted-foreground">
                                Gebruikte documenten
                              </p>
                            </div>
                            <div className="flex flex-col gap-[0.25rem]">
                              {agentActivity.knowledgeFiles.map((f) => (
                                <div
                                  key={f.id}
                                  className="flex items-center gap-[0.375rem] rounded-[var(--radius)] border px-[0.5rem] py-[0.375rem]"
                                >
                                  <BookOpen className="h-[0.75rem] w-[0.75rem] text-muted-foreground shrink-0" />
                                  <span className="text-[0.8125rem] truncate">{f.name}</span>
                                  {f.category && (
                                    <Badge variant="outline" className="text-[0.5625rem] ml-auto shrink-0">
                                      {f.category}
                                    </Badge>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {agentActivity.activities.length > 0 && (
                          <div>
                            <p className="text-[0.75rem] font-medium text-muted-foreground mb-[0.375rem]">
                              Uitvoerlog
                            </p>
                            <div className="flex flex-col gap-[0.25rem]">
                              {agentActivity.activities.map((a) => (
                                <div
                                  key={a.id}
                                  className="flex items-start gap-[0.375rem] text-[0.75rem] py-[0.25rem]"
                                >
                                  <div className="h-[0.375rem] w-[0.375rem] rounded-full bg-muted-foreground mt-[0.375rem] shrink-0" />
                                  <div className="flex-1 min-w-0">
                                    <span className="text-muted-foreground">
                                      {a.action === 'task_start' ? 'Gestart'
                                        : a.action === 'task_complete' ? 'Voltooid'
                                        : a.action === 'task_fail' ? 'Mislukt'
                                        : a.action === 'knowledge_query' ? 'Documenten opgezocht'
                                        : a.action}
                                    </span>
                                    <p className="text-[0.6875rem] text-muted-foreground/70">
                                      {new Date(a.createdAt).toLocaleString('nl-NL', {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                        day: 'numeric',
                                        month: 'short',
                                      })}
                                    </p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {agentActivity.activities.length === 0 && agentActivity.knowledgeFiles.length === 0 && (
                          <p className="text-[0.8125rem] text-muted-foreground text-center py-[1rem]">
                            Nog geen agent activiteit geregistreerd.
                          </p>
                        )}
                      </div>
                    )}
                  </TabsContent>
                )}
              </Tabs>
            </>
          )}
        </SheetContent>
      </Sheet>
    </TooltipProvider>
  );
}
