'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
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
  assignee: { id: string; name: string | null } | null;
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
    author: { id: string; name: string | null };
    createdAt: string;
  }>;
  activities: Array<{
    id: string;
    action: string;
    field: string | null;
    oldValue: string | null;
    newValue: string | null;
    user: { id: string; name: string | null } | null;
    createdAt: string;
  }>;
  column: {
    name: string;
    board: {
      project: { id: string; name: string; prefix: string } | null;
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

const priorityColors: Record<string, string> = {
  URGENT: 'text-red-500',
  HIGH: 'text-orange-500',
  MEDIUM: 'text-yellow-500',
  LOW: 'text-blue-500',
};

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
    if (open && taskId) fetchTask();
  }, [open, taskId, fetchTask]);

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
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="overflow-y-auto">
        {loading || !task ? (
          <div className="flex items-center justify-center h-[10rem]">
            <Loader2 className="h-[1.5rem] w-[1.5rem] animate-spin text-muted-foreground" />
          </div>
        ) : (
          <>
            <SheetHeader>
              <div className="flex items-center gap-[0.5rem]">
                {task.taskNumber && (
                  <Badge variant="outline" className="font-mono text-[0.6875rem]">
                    {task.taskNumber}
                  </Badge>
                )}
                <Badge className={priorityColors[task.priority]}>
                  {task.priority}
                </Badge>
              </div>
              <SheetTitle className="text-[1.125rem]">{task.title}</SheetTitle>
              {task.description && (
                <SheetDescription>{task.description}</SheetDescription>
              )}
            </SheetHeader>

            {/* Meta info */}
            <div className="flex flex-wrap gap-[0.75rem] mt-[0.75rem] text-[0.75rem] text-muted-foreground">
              <span className="flex items-center gap-[0.25rem]">
                <ArrowRight className="h-[0.75rem] w-[0.75rem]" />
                {task.column.name}
              </span>
              {task.assignee && (
                <span className="flex items-center gap-[0.25rem]">
                  <User className="h-[0.75rem] w-[0.75rem]" />
                  {task.assignee.name}
                </span>
              )}
              {task.dueDate && (
                <span className="flex items-center gap-[0.25rem]">
                  <Clock className="h-[0.75rem] w-[0.75rem]" />
                  {new Date(task.dueDate).toLocaleDateString('nl-NL')}
                </span>
              )}
            </div>

            {/* Agent Actions */}
            <div className="flex gap-[0.5rem] mt-[0.75rem]">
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
                  <ArrowRight className="h-[0.75rem] w-[0.75rem] mr-[0.25rem]" />
                )}
                Run Agent
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleApproveReject('approve')}
                className="text-[0.75rem] text-green-600"
              >
                <Check className="h-[0.75rem] w-[0.75rem] mr-[0.25rem]" />
                Approve
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleApproveReject('reject')}
                className="text-[0.75rem] text-red-500"
              >
                Reject
              </Button>
            </div>

            {/* Tabs */}
            <Tabs defaultValue="checklist" className="mt-[1rem]">
              <TabsList className="w-full">
                <TabsTrigger value="checklist" className="flex-1 text-[0.75rem]">
                  Checklist {task.checklist.length > 0 && `(${checklistProgress}%)`}
                </TabsTrigger>
                <TabsTrigger value="comments" className="flex-1 text-[0.75rem]">
                  Reacties ({task.comments.length})
                </TabsTrigger>
                <TabsTrigger value="activity" className="flex-1 text-[0.75rem]">
                  Activiteit
                </TabsTrigger>
                {task.agentTask && (
                  <TabsTrigger
                    value="agent"
                    className="flex-1 text-[0.75rem]"
                    onClick={() => {
                      if (!agentActivity && task.agentTask) fetchAgentActivity(task.agentTask.id);
                    }}
                  >
                    <Bot className="h-[0.75rem] w-[0.75rem] mr-[0.25rem]" />
                    Agent
                  </TabsTrigger>
                )}
              </TabsList>

              {/* Checklist Tab */}
              <TabsContent value="checklist">
                <div className="flex flex-col gap-[0.5rem]">
                  {task.checklist.length > 0 && (
                    <div className="h-[0.375rem] bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary transition-all"
                        style={{ width: `${checklistProgress}%` }}
                      />
                    </div>
                  )}

                  {task.checklist.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => handleToggleCheckItem(item.id, item.completed)}
                      className="flex items-center gap-[0.5rem] text-left p-[0.375rem] rounded hover:bg-accent cursor-pointer"
                    >
                      {item.completed ? (
                        <Check className="h-[1rem] w-[1rem] text-primary shrink-0" />
                      ) : (
                        <Circle className="h-[1rem] w-[1rem] text-muted-foreground shrink-0" />
                      )}
                      <span
                        className={`text-[0.8125rem] ${
                          item.completed
                            ? 'line-through text-muted-foreground'
                            : ''
                        }`}
                      >
                        {item.title}
                      </span>
                    </button>
                  ))}

                  <div className="flex gap-[0.5rem] mt-[0.25rem]">
                    <Input
                      placeholder="Nieuw checklist item..."
                      value={newCheckItem}
                      onChange={(e) => setNewCheckItem(e.target.value)}
                      onKeyDown={(e) =>
                        e.key === 'Enter' && handleAddCheckItem()
                      }
                      className="h-[2rem] text-[0.8125rem]"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleAddCheckItem}
                      className="h-[2rem] px-[0.5rem]"
                    >
                      <Plus className="h-[0.875rem] w-[0.875rem]" />
                    </Button>
                  </div>
                </div>
              </TabsContent>

              {/* Comments Tab */}
              <TabsContent value="comments">
                <div className="flex flex-col gap-[0.75rem]">
                  {/* Comment input */}
                  <div className="flex gap-[0.5rem]">
                    <Textarea
                      placeholder="Schrijf een comment..."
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

                  {/* Comment list */}
                  {task.comments.map((comment) => (
                    <div
                      key={comment.id}
                      className="rounded-[var(--radius)] border p-[0.75rem]"
                    >
                      <div className="flex items-center gap-[0.5rem] mb-[0.25rem]">
                        <span className="text-[0.8125rem] font-medium">
                          {comment.author.name || 'Gebruiker'}
                        </span>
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
                      Nog geen comments
                    </p>
                  )}
                </div>
              </TabsContent>

              {/* Activity Tab */}
              <TabsContent value="activity">
                <div className="flex flex-col gap-[0.5rem]">
                  {task.activities.map((activity) => (
                    <div
                      key={activity.id}
                      className="flex items-start gap-[0.5rem] text-[0.75rem] py-[0.375rem]"
                    >
                      <div className="h-[0.375rem] w-[0.375rem] rounded-full bg-muted-foreground mt-[0.375rem] shrink-0" />
                      <div>
                        <span className="font-medium">
                          {activity.user?.name || 'Systeem'}
                        </span>{' '}
                        <span className="text-muted-foreground">
                          {activity.action.toLowerCase().replace('_', ' ')}
                        </span>
                        {activity.field && (
                          <span className="text-muted-foreground">
                            {' '}
                            {activity.field}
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
                      Nog geen activiteit
                    </p>
                  )}
                </div>
              </TabsContent>

              {/* Agent Activiteit Tab */}
              {task.agentTask && (
                <TabsContent value="agent">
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
                            : task.agentTask.status === 'QUEUED' ? 'Wachtrij'
                            : task.agentTask.status}
                        </Badge>
                      </div>

                      {/* Kosten */}
                      {agentActivity.totalCostCents > 0 && (
                        <div className="flex items-center gap-[0.375rem] text-[0.75rem] text-muted-foreground">
                          <Coins className="h-[0.875rem] w-[0.875rem]" />
                          <span>
                            Kosten: €{(agentActivity.totalCostCents / 100).toFixed(4)}
                          </span>
                        </div>
                      )}

                      {/* Gebruikte documenten */}
                      {agentActivity.knowledgeFiles.length > 0 && (
                        <div>
                          <div className="flex items-center gap-[0.375rem] mb-[0.375rem]">
                            <BookOpen className="h-[0.75rem] w-[0.75rem] text-muted-foreground" />
                            <p className="text-[0.75rem] font-medium text-muted-foreground">
                              Gebruikte documenten
                            </p>
                          </div>
                          <div className="flex flex-col gap-[0.25rem]">
                            {agentActivity.knowledgeFiles.map(f => (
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

                      {/* Uitvoerlog */}
                      {agentActivity.activities.length > 0 && (
                        <div>
                          <p className="text-[0.75rem] font-medium text-muted-foreground mb-[0.375rem]">
                            Uitvoerlog
                          </p>
                          <div className="flex flex-col gap-[0.25rem]">
                            {agentActivity.activities.map(a => (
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
  );
}
