'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DndContext,
  DragEndEvent,
  DragOverEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Plus,
  Filter,
  GripVertical,
  KanbanSquare,
} from 'lucide-react';

import { useKanbanStore } from '@/lib/stores/kanban-store';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface Assignee {
  id: string;
  name: string | null;
  avatar: string | null;
}

interface Task {
  id: string;
  title: string;
  description: string | null;
  order: number;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  labels: string[];
  columnId: string;
  assigneeId: string | null;
  agentId: string | null;
  assignee?: Assignee | null;
}

interface Column {
  id: string;
  name: string;
  order: number;
  tasks: Task[];
}

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */

const PRIORITY_COLORS: Record<Task['priority'], string> = {
  LOW: 'bg-gray-500/15 text-gray-500 border-gray-500/20',
  MEDIUM: 'bg-blue-500/15 text-blue-500 border-blue-500/20',
  HIGH: 'bg-orange-500/15 text-orange-500 border-orange-500/20',
  URGENT: 'bg-red-500/15 text-red-500 border-red-500/20',
};

const COLUMN_HEADER_COLORS: Record<string, string> = {
  Backlog: 'bg-gray-500',
  Todo: 'bg-blue-500',
  'In Progress': 'bg-amber-500',
  Review: 'bg-purple-500',
  Done: 'bg-emerald-500',
};

/* ------------------------------------------------------------------ */
/*  Sortable Task Card                                                 */
/* ------------------------------------------------------------------ */

function SortableTaskCard({ task }: { task: Task }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={isDragging ? 'opacity-30' : ''}
    >
      <TaskCard task={task} dragHandleProps={{ ...attributes, ...listeners }} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Task Card (used both inline and as drag overlay)                   */
/* ------------------------------------------------------------------ */

function TaskCard({
  task,
  dragHandleProps,
}: {
  task: Task;
  dragHandleProps?: Record<string, unknown>;
}) {
  const initials = task.assignee?.name
    ? task.assignee.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : null;

  return (
    <Card className="group cursor-grab active:cursor-grabbing shadow-sm hover:shadow-md transition-shadow">
      <CardContent className="p-[0.75rem]">
        <div className="flex items-start gap-[0.5rem]">
          <div
            className="mt-[0.125rem] shrink-0 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity"
            {...dragHandleProps}
          >
            <GripVertical className="h-[1rem] w-[1rem]" />
          </div>

          <div className="flex-1 min-w-0">
            <p className="text-[0.875rem] font-medium leading-snug truncate">
              {task.title}
            </p>

            <div className="flex flex-wrap items-center gap-[0.375rem] mt-[0.5rem]">
              <Badge
                className={`text-[0.625rem] ${PRIORITY_COLORS[task.priority]}`}
              >
                {task.priority}
              </Badge>

              {task.labels.map((label) => (
                <Badge
                  key={label}
                  variant="secondary"
                  className="text-[0.625rem]"
                >
                  {label}
                </Badge>
              ))}
            </div>

            {task.assignee && (
              <div className="flex items-center gap-[0.375rem] mt-[0.5rem]">
                <Avatar className="h-[1.25rem] w-[1.25rem]">
                  {task.assignee.avatar && (
                    <AvatarImage src={task.assignee.avatar} />
                  )}
                  <AvatarFallback className="text-[0.5rem]">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <span className="text-[0.75rem] text-muted-foreground truncate">
                  {task.assignee.name}
                </span>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/*  Kanban Column                                                      */
/* ------------------------------------------------------------------ */

function KanbanColumn({
  column,
  onAddTask,
}: {
  column: Column;
  onAddTask: (columnId: string) => void;
}) {
  const dotColor = COLUMN_HEADER_COLORS[column.name] ?? 'bg-gray-400';

  return (
    <div className="flex flex-col w-[18rem] shrink-0">
      {/* Column header */}
      <div className="flex items-center justify-between mb-[0.75rem] px-[0.25rem]">
        <div className="flex items-center gap-[0.5rem]">
          <span
            className={`h-[0.5rem] w-[0.5rem] rounded-full ${dotColor}`}
          />
          <h3 className="text-[0.875rem] font-semibold">{column.name}</h3>
          <span className="flex items-center justify-center h-[1.25rem] min-w-[1.25rem] rounded-full bg-muted text-[0.6875rem] font-medium text-muted-foreground">
            {column.tasks.length}
          </span>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-[1.75rem] w-[1.75rem]"
          onClick={() => onAddTask(column.id)}
        >
          <Plus className="h-[0.875rem] w-[0.875rem]" />
        </Button>
      </div>

      {/* Droppable task list */}
      <ScrollArea className="flex-1">
        <SortableContext
          items={column.tasks.map((t) => t.id)}
          strategy={verticalListSortingStrategy}
        >
          <div className="flex flex-col gap-[0.5rem] min-h-[4rem] pb-[0.5rem]">
            {column.tasks.map((task) => (
              <SortableTaskCard key={task.id} task={task} />
            ))}
          </div>
        </SortableContext>
      </ScrollArea>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Create Task Dialog                                                 */
/* ------------------------------------------------------------------ */

function CreateTaskDialog({
  open,
  columnId,
  columns,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  columnId: string;
  columns: Column[];
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<Task['priority']>('MEDIUM');
  const [labelsInput, setLabelsInput] = useState('');
  const [targetColumn, setTargetColumn] = useState(columnId);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setTargetColumn(columnId);
  }, [columnId]);

  const handleSubmit = async () => {
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      const labels = labelsInput
        .split(',')
        .map((l) => l.trim())
        .filter(Boolean);

      await fetch('/api/kanban/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || null,
          priority,
          labels,
          columnId: targetColumn,
        }),
      });

      setTitle('');
      setDescription('');
      setPriority('MEDIUM');
      setLabelsInput('');
      onOpenChange(false);
      onCreated();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Task</DialogTitle>
          <DialogDescription>
            Add a new task to the board.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-[1rem] py-[0.5rem]">
          <div className="flex flex-col gap-[0.375rem]">
            <label className="text-[0.875rem] font-medium">Title</label>
            <Input
              placeholder="Task title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-[0.375rem]">
            <label className="text-[0.875rem] font-medium">Description</label>
            <Textarea
              placeholder="Optional description..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="min-h-[5rem]"
            />
          </div>

          <div className="grid grid-cols-2 gap-[1rem]">
            <div className="flex flex-col gap-[0.375rem]">
              <label className="text-[0.875rem] font-medium">Priority</label>
              <Select
                value={priority}
                onValueChange={(v) => setPriority(v as Task['priority'])}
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

            <div className="flex flex-col gap-[0.375rem]">
              <label className="text-[0.875rem] font-medium">Column</label>
              <Select
                value={targetColumn}
                onValueChange={setTargetColumn}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {columns.map((col) => (
                    <SelectItem key={col.id} value={col.id}>
                      {col.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-col gap-[0.375rem]">
            <label className="text-[0.875rem] font-medium">Labels</label>
            <Input
              placeholder="bug, frontend, urgent (comma separated)"
              value={labelsInput}
              onChange={(e) => setLabelsInput(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!title.trim() || submitting}
          >
            {submitting ? 'Creating...' : 'Create Task'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/*  Main Kanban Board Page                                             */
/* ------------------------------------------------------------------ */

export default function KanbanPage() {
  const {
    columns,
    filterPriority,
    filterLabel,
    setColumns,
    moveTask,
    setFilterPriority,
    setFilterLabel,
  } = useKanbanStore();

  const [loading, setLoading] = useState(true);
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogColumnId, setDialogColumnId] = useState('');

  /* ---- Sensors ---- */
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
  );

  /* ---- Fetch ---- */
  const fetchColumns = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (filterPriority) params.set('priority', filterPriority);
      if (filterLabel) params.set('label', filterLabel);
      const res = await fetch(`/api/kanban/tasks?${params.toString()}`);
      const data: Column[] = await res.json();
      setColumns(data);
    } finally {
      setLoading(false);
    }
  }, [filterPriority, filterLabel, setColumns]);

  useEffect(() => {
    fetchColumns();
  }, [fetchColumns]);

  /* ---- Filtered columns (client-side double filter) ---- */
  const filteredColumns = useMemo(() => {
    return columns.map((col) => ({
      ...col,
      tasks: col.tasks.filter((t) => {
        if (filterPriority && t.priority !== filterPriority) return false;
        if (filterLabel && !t.labels.includes(filterLabel)) return false;
        return true;
      }),
    }));
  }, [columns, filterPriority, filterLabel]);

  /* ---- Collect all unique labels for the filter ---- */
  const allLabels = useMemo(() => {
    const set = new Set<string>();
    columns.forEach((col) => col.tasks.forEach((t) => t.labels.forEach((l) => set.add(l))));
    return Array.from(set).sort();
  }, [columns]);

  /* ---- Find task helper ---- */
  const findTask = useCallback(
    (taskId: string): Task | undefined => {
      for (const col of columns) {
        const found = col.tasks.find((t) => t.id === taskId);
        if (found) return found;
      }
      return undefined;
    },
    [columns],
  );

  const findColumnByTaskId = useCallback(
    (taskId: string): string | undefined => {
      for (const col of columns) {
        if (col.tasks.some((t) => t.id === taskId)) return col.id;
      }
      return undefined;
    },
    [columns],
  );

  /* ---- DnD handlers ---- */
  const handleDragStart = (event: DragStartEvent) => {
    const task = findTask(event.active.id as string);
    if (task) setActiveTask(task);
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    const activeCol = findColumnByTaskId(activeId);
    let overCol = findColumnByTaskId(overId);

    // If dropped over a column id directly (empty column)
    if (!overCol) {
      const isColumn = columns.some((c) => c.id === overId);
      if (isColumn) overCol = overId;
    }

    if (!activeCol || !overCol || activeCol === overCol) return;

    const overColumn = columns.find((c) => c.id === overCol);
    if (!overColumn) return;

    const overIndex = overColumn.tasks.findIndex((t) => t.id === overId);
    const newOrder = overIndex >= 0 ? overIndex : overColumn.tasks.length;

    moveTask(activeId, activeCol, overCol, newOrder);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveTask(null);

    if (!over) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    const activeCol = findColumnByTaskId(activeId);
    let overCol = findColumnByTaskId(overId);

    if (!overCol) {
      const isColumn = columns.some((c) => c.id === overId);
      if (isColumn) overCol = overId;
    }

    if (!activeCol || !overCol) return;

    const targetColumn = columns.find((c) => c.id === overCol);
    if (!targetColumn) return;

    // Handle reorder within same column
    if (activeCol === overCol && activeId !== overId) {
      const oldIndex = targetColumn.tasks.findIndex((t) => t.id === activeId);
      const newIndex = targetColumn.tasks.findIndex((t) => t.id === overId);
      if (oldIndex !== -1 && newIndex !== -1 && oldIndex !== newIndex) {
        moveTask(activeId, activeCol, overCol, newIndex);
      }
    }

    const task = findTask(activeId);
    if (!task) return;

    const newOrder = targetColumn.tasks.findIndex((t) => t.id === activeId);

    await fetch('/api/kanban/tasks', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: activeId,
        columnId: overCol,
        order: newOrder >= 0 ? newOrder : 0,
      }),
    });
  };

  /* ---- Add task handler ---- */
  const handleAddTask = (columnId: string) => {
    setDialogColumnId(columnId);
    setDialogOpen(true);
  };

  /* ---- Render ---- */
  if (loading) {
    return (
      <div className="flex items-center justify-center h-full p-[2rem]">
        <p className="text-[0.875rem] text-muted-foreground">Loading board...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex flex-col gap-[1rem] p-[1.5rem] md:p-[2rem] pb-0 md:pb-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-[0.75rem]">
            <KanbanSquare className="h-[1.5rem] w-[1.5rem] text-primary" />
            <div>
              <h1 className="text-[1.75rem] font-bold tracking-tight">
                Kanban Board
              </h1>
              <p className="text-[0.875rem] text-muted-foreground">
                Manage and track your tasks visually.
              </p>
            </div>
          </div>

          <Button onClick={() => handleAddTask(columns[0]?.id ?? '')}>
            <Plus className="mr-[0.5rem] h-[1rem] w-[1rem]" />
            New Task
          </Button>
        </div>

        {/* Filter bar */}
        <div className="flex items-center gap-[0.75rem] flex-wrap">
          <Filter className="h-[1rem] w-[1rem] text-muted-foreground" />

          <Select
            value={filterPriority ?? 'ALL'}
            onValueChange={(v) =>
              setFilterPriority(v === 'ALL' ? null : v)
            }
          >
            <SelectTrigger className="w-[10rem] h-[2.25rem] text-[0.8125rem]">
              <SelectValue placeholder="Priority" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Priorities</SelectItem>
              <SelectItem value="LOW">Low</SelectItem>
              <SelectItem value="MEDIUM">Medium</SelectItem>
              <SelectItem value="HIGH">High</SelectItem>
              <SelectItem value="URGENT">Urgent</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={filterLabel ?? 'ALL'}
            onValueChange={(v) =>
              setFilterLabel(v === 'ALL' ? null : v)
            }
          >
            <SelectTrigger className="w-[10rem] h-[2.25rem] text-[0.8125rem]">
              <SelectValue placeholder="Label" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Labels</SelectItem>
              {allLabels.map((label) => (
                <SelectItem key={label} value={label}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {(filterPriority || filterLabel) && (
            <Button
              variant="ghost"
              size="sm"
              className="text-[0.8125rem]"
              onClick={() => {
                setFilterPriority(null);
                setFilterLabel(null);
              }}
            >
              Clear filters
            </Button>
          )}
        </div>
      </div>

      {/* Board */}
      <div className="flex-1 overflow-x-auto p-[1.5rem] md:p-[2rem]">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
        >
          <div className="flex gap-[1rem] h-full">
            {filteredColumns.map((column) => (
              <KanbanColumn
                key={column.id}
                column={column}
                onAddTask={handleAddTask}
              />
            ))}
          </div>

          <DragOverlay>
            {activeTask ? (
              <div className="w-[18rem]">
                <TaskCard task={activeTask} />
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      </div>

      {/* Create task dialog */}
      <CreateTaskDialog
        open={dialogOpen}
        columnId={dialogColumnId}
        columns={columns}
        onOpenChange={setDialogOpen}
        onCreated={fetchColumns}
      />
    </div>
  );
}
