'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  useDroppable,
  type DragStartEvent,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowLeft, Plus, Loader2, Bot, Clock3, LayoutPanelTop, Target, Users } from 'lucide-react';
import Image from 'next/image';
import { getCharacterById } from '@/lib/chat/character-routing';
import { TaskDetailPanel } from '@/components/tasks/task-detail-panel';

interface Column {
  id: string;
  name: string;
  order: number;
  tasks: Task[];
}

interface Task {
  id: string;
  title: string;
  description: string | null;
  priority: string;
  labels: string;
  dependencies: string;
  milestoneId: string | null;
  milestone?: {
    id: string;
    name: string;
    deadline: string | null;
    isReached: boolean;
  } | null;
  order: number;
  taskNumber: string | null;
  assigneeId: string | null;
  assignee?: {
    id: string;
    name: string | null;
    email?: string;
    employee?: {
      id: string;
      name: string;
      jobTitle: string | null;
      status: string;
    } | null;
  } | null;
  dueDate: string | null;
  agentId: string | null;
  agent?: { id: string; name: string; status: string; title: string | null } | null;
  agentTaskId: string | null;
  agentTaskStatus: string | null;
  agentTaskAgentName: string | null;
  agentTaskStartedAt: string | null;
}

function assigneeLabel(task: Task) {
  return task.assignee?.employee?.name || task.assignee?.name || task.assignee?.email || '';
}

interface ProjectData {
  id: string;
  name: string;
  prefix: string;
  color: string;
  department: { name: string };
  manager?: {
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
  contact?: { name: string } | null;
  members?: Array<{ id: string }>;
  boards: Array<{
    id: string;
    name: string;
    columns: Column[];
  }>;
  progress: number;
  totalTasks: number;
  doneTasks: number;
}

function userLabel(user?: ProjectData['manager']) {
  return user?.employee?.name || user?.name || user?.email || 'Niet toegewezen';
}

const priorityColors: Record<string, string> = {
  URGENT: 'bg-red-500',
  HIGH: 'bg-orange-500',
  MEDIUM: 'bg-yellow-500',
  LOW: 'bg-blue-500',
};

/* ── Droppable Column ── */
function BoardColumn({
  column,
  onAddTask,
  onCardClick,
}: {
  column: Column;
  onAddTask: () => void;
  onCardClick: (id: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });

  return (
    <div className="flex flex-col w-[18rem] shrink-0">
      {/* Column Header */}
      <div className="flex items-center justify-between mb-[0.5rem] px-[0.25rem]">
        <div className="flex items-center gap-[0.5rem]">
          <h3 className="text-[0.875rem] font-semibold">{column.name}</h3>
          <Badge variant="secondary" className="text-[0.625rem]">
            {column.tasks.length}
          </Badge>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-[1.5rem] w-[1.5rem]"
          onClick={onAddTask}
        >
          <Plus className="h-[0.875rem] w-[0.875rem]" />
        </Button>
      </div>

      {/* Drop zone */}
      <div
        ref={setNodeRef}
        className={`flex flex-col gap-[0.5rem] flex-1 min-h-[8rem] rounded-[var(--radius)] p-[0.5rem] transition-colors ${
          isOver ? 'bg-accent/40' : 'bg-muted/30'
        }`}
      >
        <SortableContext
          items={column.tasks.map((t) => t.id)}
          strategy={verticalListSortingStrategy}
        >
          {column.tasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              onClick={() => onCardClick(task.id)}
            />
          ))}
        </SortableContext>
      </div>
    </div>
  );
}

/* ── Resolve character from agent name ── */
function resolveCharacter(task: Task) {
  const name = task.agentTaskAgentName || task.agent?.name;
  if (!name) return null;
  return getCharacterById(name.toLowerCase()) ?? null;
}

/* ── Draggable Task Card ── */
function TaskCard({
  task,
  onClick,
  isOverlay,
}: {
  task: Task;
  onClick?: () => void;
  isOverlay?: boolean;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id, data: { task } });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const character = resolveCharacter(task);
  const isAgentActive = task.agentTaskStatus === 'RUNNING' || task.agentTaskStatus === 'QUEUED';
  const agentColor = character?.color.dominant;

  return (
    <div
      ref={setNodeRef}
      style={{
        ...style,
        ...(isAgentActive && agentColor ? { borderColor: `${agentColor}50` } : {}),
      }}
      {...attributes}
      {...listeners}
      className={`rounded-[var(--radius)] border bg-card p-[0.75rem] cursor-grab active:cursor-grabbing transition-shadow select-none ${
        isDragging && !isOverlay ? 'opacity-30' : ''
      } ${isOverlay ? 'shadow-lg ring-1 ring-primary/20' : 'hover:shadow-sm'} ${
        isAgentActive ? 'ring-1' : ''
      }`}
      onClick={() => {
        if (!isDragging && onClick) onClick();
      }}
    >
      <div className="flex items-center gap-[0.375rem] mb-[0.25rem]">
        {task.taskNumber && (
          <span className="text-[0.6875rem] font-mono text-muted-foreground">
            {task.taskNumber}
          </span>
        )}
        <div
          className={`h-[0.375rem] w-[0.375rem] rounded-full shrink-0 ${
            priorityColors[task.priority] || 'bg-gray-400'
          }`}
        />
        {/* Character avatar or Bot icon for agent-assigned tasks */}
        {(task.agentId || character) && (
          <div className="ml-auto flex items-center gap-[0.375rem]">
            {isAgentActive && (
              <span
                className="h-[0.375rem] w-[0.375rem] rounded-full animate-pulse"
                style={{ backgroundColor: agentColor || '#3B82F6' }}
              />
            )}
            {character ? (
              <div
                className="relative w-[1.25rem] h-[1.25rem] rounded-[0.3125rem] overflow-hidden shrink-0"
                style={{
                  border: `1.5px solid ${agentColor || '#94A3B8'}40`,
                  boxShadow: isAgentActive ? `0 0 0.375rem ${agentColor}25` : 'none',
                }}
                title={`${character.name} · ${character.role}`}
              >
                <Image
                  src={`/api/team-image/${character.id}`}
                  alt={character.name}
                  fill
                  className="object-cover object-[center_15%]"
                />
              </div>
            ) : (
              <Bot className="h-[0.75rem] w-[0.75rem] text-muted-foreground/60" />
            )}
          </div>
        )}
      </div>
      <p className="text-[0.8125rem] font-medium leading-tight">{task.title}</p>
      {/* Show character name OR human assignee */}
      {character ? (
        <p className="mt-[0.25rem] text-[0.6875rem] truncate" style={{ color: agentColor || '#64748B' }}>
          {character.name} · {character.title}
        </p>
      ) : assigneeLabel(task) ? (
        <p className="mt-[0.25rem] text-[0.6875rem] text-muted-foreground truncate">
          {assigneeLabel(task)}
          {task.assignee?.employee?.jobTitle ? ` · ${task.assignee.employee.jobTitle}` : ''}
        </p>
      ) : null}
      {(task.milestone || task.dependencies) && (
        <div className="mt-[0.375rem] flex flex-wrap gap-[0.25rem]">
          {task.milestone && (
            <Badge variant="secondary" className="text-[0.5625rem] px-[0.25rem] py-0">
              {task.milestone.name}
            </Badge>
          )}
          {task.dependencies && (
            <Badge variant="outline" className="text-[0.5625rem] px-[0.25rem] py-0">
              Depends
            </Badge>
          )}
        </div>
      )}
      {task.labels && (
        <div className="flex flex-wrap gap-[0.25rem] mt-[0.375rem]">
          {task.labels
            .split(',')
            .filter(Boolean)
            .map((label) => (
              <Badge
                key={label}
                variant="outline"
                className="text-[0.5625rem] px-[0.25rem] py-0"
              >
                {label.trim()}
              </Badge>
            ))}
        </div>
      )}
    </div>
  );
}

/* ── Main Board Page ── */
export default function ProjectBoardPage() {
  const params = useParams();
  const projectId = params.projectId as string;
  const [project, setProject] = useState<ProjectData | null>(null);
  const [loading, setLoading] = useState(true);
  const [taskDialogOpen, setTaskDialogOpen] = useState(false);
  const [selectedColumnId, setSelectedColumnId] = useState('');
  const [creating, setCreating] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    priority: 'MEDIUM',
  });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );

  const fetchProject = useCallback(async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}`);
      if (res.ok) setProject(await res.json());
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    fetchProject();
  }, [fetchProject]);

  const board = project?.boards[0];

  // Build taskId → columnId lookup for drag-end resolution
  const taskColumnMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const col of board?.columns ?? []) {
      for (const task of col.tasks) map.set(task.id, col.id);
    }
    return map;
  }, [board]);

  function handleDragStart(event: DragStartEvent) {
    const task = (event.active.data.current as { task: Task } | undefined)?.task;
    setActiveTask(task ?? null);
  }

  async function handleDragEnd(event: DragEndEvent) {
    setActiveTask(null);
    const { active, over } = event;
    if (!over || !project || !board) return;

    const taskId = active.id as string;
    const sourceColumnId = taskColumnMap.get(taskId);
    if (!sourceColumnId) return;

    // "over" may be a column id or another task id — resolve to column
    const isOverColumn = board.columns.some((c) => c.id === over.id);
    const targetColumnId = isOverColumn
      ? (over.id as string)
      : (taskColumnMap.get(over.id as string) ?? null);

    if (!targetColumnId) return;

    if (targetColumnId === sourceColumnId) {
      // Same column — reorder within column
      const column = board.columns.find((c) => c.id === sourceColumnId);
      if (!column) return;

      const oldIndex = column.tasks.findIndex((t) => t.id === taskId);
      const newIndex = column.tasks.findIndex((t) => t.id === over.id);
      if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) return;

      const reordered = arrayMove(column.tasks, oldIndex, newIndex);

      // Optimistic update
      setProject((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          boards: prev.boards.map((b) => ({
            ...b,
            columns: b.columns.map((col) =>
              col.id === sourceColumnId ? { ...col, tasks: reordered } : col,
            ),
          })),
        };
      });

      // Persist new order for all affected tasks
      await Promise.all(
        reordered.map((task, index) =>
          fetch('/api/kanban/tasks', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: task.id, order: index }),
          }),
        ),
      );
      return;
    }

    // Cross-column move — append to target column
    const newOrder = board.columns.find((c) => c.id === targetColumnId)?.tasks.length ?? 0;

    // Optimistic update (use prev state to avoid stale closure)
    setProject((prev) => {
      if (!prev) return prev;
      const movedTask = prev.boards[0]?.columns
        .find((c) => c.id === sourceColumnId)
        ?.tasks.find((t) => t.id === taskId);
      if (!movedTask) return prev;
      return {
        ...prev,
        boards: prev.boards.map((b) => ({
          ...b,
          columns: b.columns.map((col) => {
            if (col.id === sourceColumnId)
              return { ...col, tasks: col.tasks.filter((t) => t.id !== taskId) };
            if (col.id === targetColumnId)
              return { ...col, tasks: [...col.tasks, movedTask] };
            return col;
          }),
        })),
      };
    });

    // Persist column change
    await fetch('/api/kanban/tasks', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: taskId, columnId: targetColumnId, order: newOrder }),
    });
  }

  const handleCreateTask = async () => {
    if (!taskForm.title || !selectedColumnId) return;
    setCreating(true);
    try {
      const res = await fetch('/api/kanban/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: taskForm.title,
          description: taskForm.description || null,
          priority: taskForm.priority,
          columnId: selectedColumnId,
        }),
      });
      if (res.ok) {
        setTaskDialogOpen(false);
        setTaskForm({ title: '', description: '', priority: 'MEDIUM' });
        await fetchProject();
      }
    } finally {
      setCreating(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[20rem]">
        <Loader2 className="h-[2rem] w-[2rem] animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!project) {
    return <div className="p-[1.5rem]">Project niet gevonden</div>;
  }

  return (
    <div className="flex flex-col h-full">
      {/* Project Header */}
      <div className="border-b p-[1rem]">
        <div className="flex items-center gap-[0.75rem]">
          <Button variant="ghost" size="icon" asChild className="h-[2rem] w-[2rem]">
            <Link href={`/projects/${project.id}`}>
              <ArrowLeft className="h-[1rem] w-[1rem]" />
            </Link>
          </Button>
          <div
            className="h-[0.625rem] w-[0.625rem] rounded-full"
            style={{ backgroundColor: project.color }}
          />
          <div>
            <h1 className="text-[1.125rem] font-bold">{project.name}</h1>
            <p className="text-[0.75rem] text-muted-foreground">
              {project.department.name} · {project.prefix} · {project.progress}%
              voltooid ({project.doneTasks}/{project.totalTasks})
            </p>
          </div>
          <div className="ml-auto flex gap-[0.5rem]">
            <Button asChild variant="outline" size="sm">
              <Link href={`/projects/${project.id}`}>Dashboard</Link>
            </Button>
            <Button asChild variant="secondary" size="sm">
              <Link href={`/projects/${project.id}/list`}>Lijst</Link>
            </Button>
          </div>
        </div>
        <div className="mt-[0.9rem] grid gap-[0.75rem] lg:grid-cols-4">
          <div className="rounded-[var(--radius)] border bg-muted/20 p-[0.75rem]">
            <div className="flex items-center gap-[0.35rem] text-[0.75rem] text-muted-foreground"><Users className="h-[0.8rem] w-[0.8rem]" />Projectmanager</div>
            <div className="mt-[0.25rem] text-[0.875rem] font-medium">{userLabel(project.manager)}</div>
          </div>
          <div className="rounded-[var(--radius)] border bg-muted/20 p-[0.75rem]">
            <div className="flex items-center gap-[0.35rem] text-[0.75rem] text-muted-foreground"><Target className="h-[0.8rem] w-[0.8rem]" />Klant</div>
            <div className="mt-[0.25rem] text-[0.875rem] font-medium">{project.contact?.name || 'Nog niet gekoppeld'}</div>
          </div>
          <div className="rounded-[var(--radius)] border bg-muted/20 p-[0.75rem]">
            <div className="flex items-center gap-[0.35rem] text-[0.75rem] text-muted-foreground"><Clock3 className="h-[0.8rem] w-[0.8rem]" />Open werk</div>
            <div className="mt-[0.25rem] text-[0.875rem] font-medium">{project.totalTasks - project.doneTasks} actieve taken</div>
          </div>
          <div className="rounded-[var(--radius)] border bg-muted/20 p-[0.75rem]">
            <div className="flex items-center gap-[0.35rem] text-[0.75rem] text-muted-foreground"><LayoutPanelTop className="h-[0.8rem] w-[0.8rem]" />Team</div>
            <div className="mt-[0.25rem] text-[0.875rem] font-medium">{project.members?.length || 0} projectleden</div>
          </div>
        </div>
      </div>

      {/* Board */}
      {board ? (
        <div className="flex-1 overflow-x-auto p-[1rem]">
          <DndContext
            sensors={sensors}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
          >
            <div className="flex gap-[1rem] h-full min-w-max">
              {board.columns.map((column) => (
                <BoardColumn
                  key={column.id}
                  column={column}
                  onAddTask={() => {
                    setSelectedColumnId(column.id);
                    setTaskDialogOpen(true);
                  }}
                  onCardClick={(id) => {
                    setSelectedTaskId(id);
                    setDetailOpen(true);
                  }}
                />
              ))}
            </div>
            <DragOverlay>
              {activeTask ? <TaskCard task={activeTask} isOverlay /> : null}
            </DragOverlay>
          </DndContext>
        </div>
      ) : (
        <div className="p-[1.5rem] text-muted-foreground">
          Geen board gevonden voor dit project
        </div>
      )}

      {/* Task Detail Panel */}
      <TaskDetailPanel
        taskId={selectedTaskId}
        open={detailOpen}
        onClose={() => {
          setDetailOpen(false);
          setSelectedTaskId(null);
        }}
        onUpdate={fetchProject}
      />

      {/* Create Task Dialog */}
      <Dialog open={taskDialogOpen} onOpenChange={setTaskDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nieuwe Taak</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-[0.75rem]">
            <Input
              placeholder="Taak titel"
              value={taskForm.title}
              onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
            />
            <Input
              placeholder="Beschrijving (optioneel)"
              value={taskForm.description}
              onChange={(e) =>
                setTaskForm({ ...taskForm, description: e.target.value })
              }
            />
            <Select
              value={taskForm.priority}
              onValueChange={(v) => setTaskForm({ ...taskForm, priority: v })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="LOW">Low</SelectItem>
                <SelectItem value="MEDIUM">Medium</SelectItem>
                <SelectItem value="HIGH">High</SelectItem>
                <SelectItem value="URGENT">Urgent</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTaskDialogOpen(false)}>
              Annuleren
            </Button>
            <Button
              onClick={handleCreateTask}
              disabled={creating || !taskForm.title}
            >
              {creating ? (
                <Loader2 className="h-[1rem] w-[1rem] animate-spin" />
              ) : (
                'Aanmaken'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
