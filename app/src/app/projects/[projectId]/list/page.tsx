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
import { Loader2, Plus, ArrowUpDown, ArrowUp, ArrowDown, Search, ArrowLeft, Clock3, FolderKanban, Users } from 'lucide-react';
import { TaskDetailPanel } from '@/components/tasks/task-detail-panel';

interface Task {
  id: string;
  title: string;
  taskNumber: string | null;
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
  dueDate: string | null;
  order: number;
  assignee: {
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
  columnName: string;
  columnId: string;
}

interface Column {
  id: string;
  name: string;
  tasks: RawTask[];
}

interface RawTask {
  id: string;
  title: string;
  taskNumber: string | null;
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
  dueDate: string | null;
  order: number;
  assignee: {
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
}

function assigneeLabel(assignee: Task['assignee']) {
  if (!assignee) return '';
  return assignee.employee?.name || assignee.name || assignee.email || '';
}

interface ProjectData {
  id: string;
  name?: string;
  prefix?: string;
  department?: { name: string };
  totalTasks?: number;
  doneTasks?: number;
  openTasks?: number;
  overdueTasks?: number;
  members?: Array<{ id: string }>;
  contact?: { name: string } | null;
  boards: Array<{ columns: Column[] }>;
}

type SortKey = 'taskNumber' | 'title' | 'columnName' | 'priority' | 'assignee' | 'dueDate';
type SortDir = 'asc' | 'desc';

const PRIORITY_ORDER: Record<string, number> = {
  URGENT: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
};

const PRIORITY_LABEL: Record<string, string> = {
  URGENT: 'Urgent',
  HIGH: 'Hoog',
  MEDIUM: 'Gemiddeld',
  LOW: 'Laag',
};

const priorityBadge: Record<string, 'destructive' | 'default' | 'secondary' | 'outline'> = {
  URGENT: 'destructive',
  HIGH: 'default',
  MEDIUM: 'secondary',
  LOW: 'outline',
};

function SortIcon({ col, sortKey, sortDir }: { col: SortKey; sortKey: SortKey; sortDir: SortDir }) {
  if (col !== sortKey) return <ArrowUpDown className="h-[0.75rem] w-[0.75rem] opacity-30 ml-[0.25rem]" />;
  if (sortDir === 'asc') return <ArrowUp className="h-[0.75rem] w-[0.75rem] ml-[0.25rem]" />;
  return <ArrowDown className="h-[0.75rem] w-[0.75rem] ml-[0.25rem]" />;
}

export default function ListViewPage() {
  const params = useParams();
  const projectId = params.projectId as string;
  const [project, setProject] = useState<ProjectData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  // Sort state
  const [sortKey, setSortKey] = useState<SortKey>('taskNumber');
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  // Filter state
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterPriority, setFilterPriority] = useState('all');

  // Create task
  const [taskDialogOpen, setTaskDialogOpen] = useState(false);
  const [taskForm, setTaskForm] = useState({ title: '', priority: 'MEDIUM' });
  const [defaultColumnId, setDefaultColumnId] = useState('');
  const [creating, setCreating] = useState(false);

  const fetchProject = useCallback(async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}`);
      if (res.ok) {
        const data = await res.json();
        setProject(data);
        // Default column = first column of first board
        const firstCol = data.boards?.[0]?.columns?.[0];
        if (firstCol) setDefaultColumnId(firstCol.id);
      }
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => { fetchProject(); }, [fetchProject]);

  // Flatten tasks from all columns
  const allTasks: Task[] = useMemo(() => {
    const tasks: Task[] = [];
    for (const board of project?.boards || []) {
      for (const col of board.columns) {
        for (const task of col.tasks) {
          tasks.push({ ...task, columnName: col.name, columnId: col.id });
        }
      }
    }
    return tasks;
  }, [project]);

  // Unique status values for filter dropdown
  const statusOptions = useMemo(() => {
    const names = [...new Set(allTasks.map((t) => t.columnName))];
    return names.sort();
  }, [allTasks]);

  // Filter + sort
  const visibleTasks = useMemo(() => {
    let tasks = allTasks;

    if (search.trim()) {
      const q = search.toLowerCase();
      tasks = tasks.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          (t.taskNumber && t.taskNumber.toLowerCase().includes(q)) ||
          assigneeLabel(t.assignee).toLowerCase().includes(q),
      );
    }

    if (filterStatus !== 'all') {
      tasks = tasks.filter((t) => t.columnName === filterStatus);
    }

    if (filterPriority !== 'all') {
      tasks = tasks.filter((t) => t.priority === filterPriority);
    }

    return [...tasks].sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'taskNumber':
          cmp = (a.taskNumber || '').localeCompare(b.taskNumber || '', undefined, { numeric: true });
          break;
        case 'title':
          cmp = a.title.localeCompare(b.title, 'nl');
          break;
        case 'columnName':
          cmp = a.columnName.localeCompare(b.columnName, 'nl');
          break;
        case 'priority':
          cmp = (PRIORITY_ORDER[a.priority] ?? 99) - (PRIORITY_ORDER[b.priority] ?? 99);
          break;
        case 'assignee':
          cmp = assigneeLabel(a.assignee).localeCompare(assigneeLabel(b.assignee), 'nl');
          break;
        case 'dueDate':
          cmp = (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
          break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [allTasks, search, filterStatus, filterPriority, sortKey, sortDir]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  }

  const handleCreateTask = async () => {
    if (!taskForm.title || !defaultColumnId) return;
    setCreating(true);
    try {
      const res = await fetch('/api/kanban/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: taskForm.title,
          priority: taskForm.priority,
          columnId: defaultColumnId,
        }),
      });
      if (res.ok) {
        setTaskDialogOpen(false);
        setTaskForm({ title: '', priority: 'MEDIUM' });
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

  const thClass =
    'pb-[0.5rem] font-medium text-left select-none cursor-pointer hover:text-foreground transition-colors';

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="flex items-center gap-[0.75rem] px-[1rem] py-[0.75rem] border-b shrink-0">
        <Button variant="ghost" size="icon" asChild className="h-[2rem] w-[2rem]">
          <Link href={`/projects/${projectId}`}>
            <ArrowLeft className="h-[1rem] w-[1rem]" />
          </Link>
        </Button>
        <div>
          <h1 className="text-[1rem] font-semibold">{project?.name || 'Project taken'}</h1>
          <p className="text-[0.75rem] text-muted-foreground">
            {project?.department?.name ? `${project.department.name} · ` : ''}{project?.prefix || ''}
          </p>
        </div>
        <div className="ml-auto flex gap-[0.5rem]">
          <Button asChild variant="outline" size="sm">
            <Link href={`/projects/${projectId}`}>Dashboard</Link>
          </Button>
          <Button asChild variant="secondary" size="sm">
            <Link href={`/projects/${projectId}/board`}>Board</Link>
          </Button>
        </div>
      </div>
      <div className="grid gap-[0.75rem] border-b px-[1rem] py-[0.85rem] md:grid-cols-4 shrink-0">
        <div className="rounded-[var(--radius)] border bg-muted/20 p-[0.75rem]">
          <div className="text-[0.75rem] text-muted-foreground">Taken</div>
          <div className="mt-[0.2rem] text-[1.05rem] font-semibold">{project?.totalTasks ?? allTasks.length}</div>
        </div>
        <div className="rounded-[var(--radius)] border bg-muted/20 p-[0.75rem]">
          <div className="flex items-center gap-[0.35rem] text-[0.75rem] text-muted-foreground"><Clock3 className="h-[0.8rem] w-[0.8rem]" />Open</div>
          <div className="mt-[0.2rem] text-[1.05rem] font-semibold">{project?.openTasks ?? visibleTasks.length}</div>
        </div>
        <div className="rounded-[var(--radius)] border bg-muted/20 p-[0.75rem]">
          <div className="flex items-center gap-[0.35rem] text-[0.75rem] text-muted-foreground"><Users className="h-[0.8rem] w-[0.8rem]" />Team</div>
          <div className="mt-[0.2rem] text-[1.05rem] font-semibold">{project?.members?.length ?? 0}</div>
        </div>
        <div className="rounded-[var(--radius)] border bg-muted/20 p-[0.75rem]">
          <div className="flex items-center gap-[0.35rem] text-[0.75rem] text-muted-foreground"><FolderKanban className="h-[0.8rem] w-[0.8rem]" />Klant</div>
          <div className="mt-[0.2rem] truncate text-[1.05rem] font-semibold">{project?.contact?.name || 'Nog niet gekoppeld'}</div>
        </div>
      </div>
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-[0.5rem] px-[1rem] py-[0.75rem] border-b shrink-0">
        {/* Search */}
        <div className="relative flex-1 min-w-[10rem] max-w-[18rem]">
          <Search className="absolute left-[0.625rem] top-1/2 -translate-y-1/2 h-[0.875rem] w-[0.875rem] text-muted-foreground" />
          <Input
            placeholder="Zoeken..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-[2rem] h-[2rem] text-[0.8125rem]"
          />
        </div>

        {/* Status filter */}
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="h-[2rem] w-[9rem] text-[0.8125rem]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Alle statussen</SelectItem>
            {statusOptions.map((s) => (
              <SelectItem key={s} value={s}>{s}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Priority filter */}
        <Select value={filterPriority} onValueChange={setFilterPriority}>
          <SelectTrigger className="h-[2rem] w-[9rem] text-[0.8125rem]">
            <SelectValue placeholder="Prioriteit" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Alle prioriteiten</SelectItem>
            <SelectItem value="URGENT">Urgent</SelectItem>
            <SelectItem value="HIGH">Hoog</SelectItem>
            <SelectItem value="MEDIUM">Gemiddeld</SelectItem>
            <SelectItem value="LOW">Laag</SelectItem>
          </SelectContent>
        </Select>

        <div className="flex-1" />

        <Button
          size="sm"
          className="h-[2rem] text-[0.8125rem] gap-[0.375rem]"
          onClick={() => setTaskDialogOpen(true)}
          disabled={!defaultColumnId}
        >
          <Plus className="h-[0.875rem] w-[0.875rem]" />
          Nieuwe taak
        </Button>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-auto px-[1rem] py-[0.75rem]">
        <table className="w-full text-[0.8125rem]">
          <thead>
            <tr className="border-b text-muted-foreground">
              <th
                className={`${thClass} w-[5rem]`}
                onClick={() => toggleSort('taskNumber')}
              >
                <span className="flex items-center">
                  #<SortIcon col="taskNumber" sortKey={sortKey} sortDir={sortDir} />
                </span>
              </th>
              <th className={thClass} onClick={() => toggleSort('title')}>
                <span className="flex items-center">
                  Titel<SortIcon col="title" sortKey={sortKey} sortDir={sortDir} />
                </span>
              </th>
              <th
                className={`${thClass} w-[8rem]`}
                onClick={() => toggleSort('columnName')}
              >
                <span className="flex items-center">
                  Status<SortIcon col="columnName" sortKey={sortKey} sortDir={sortDir} />
                </span>
              </th>
              <th
                className={`${thClass} w-[7rem]`}
                onClick={() => toggleSort('priority')}
              >
                <span className="flex items-center">
                  Prioriteit<SortIcon col="priority" sortKey={sortKey} sortDir={sortDir} />
                </span>
              </th>
              <th className={`${thClass} w-[8rem]`} onClick={() => toggleSort('assignee')}>
                <span className="flex items-center">
                  Toegewezen aan<SortIcon col="assignee" sortKey={sortKey} sortDir={sortDir} />
                </span>
              </th>
              <th className={`${thClass} w-[7rem]`} onClick={() => toggleSort('dueDate')}>
                <span className="flex items-center">
                  Deadline<SortIcon col="dueDate" sortKey={sortKey} sortDir={sortDir} />
                </span>
              </th>
              <th className="pb-[0.5rem] font-medium text-left w-[9rem]">Milestone</th>
              <th className="pb-[0.5rem] font-medium text-left w-[6rem]">Deps</th>
              <th className="pb-[0.5rem] font-medium text-left w-[10rem]">Tags</th>
            </tr>
          </thead>
          <tbody>
            {visibleTasks.map((task) => (
              <tr
                key={task.id}
                className="border-b hover:bg-accent/50 cursor-pointer transition-colors"
                onClick={() => setSelectedTaskId(task.id)}
              >
                <td className="py-[0.5rem] font-mono text-muted-foreground text-[0.75rem]">
                  {task.taskNumber || '—'}
                </td>
                <td className="py-[0.5rem] font-medium pr-[1rem]">{task.title}</td>
                <td className="py-[0.5rem]">
                  <Badge variant="outline" className="text-[0.6875rem]">
                    {task.columnName}
                  </Badge>
                </td>
                <td className="py-[0.5rem]">
                  <Badge
                    variant={priorityBadge[task.priority] || 'secondary'}
                    className="text-[0.6875rem]"
                  >
                    {PRIORITY_LABEL[task.priority] || task.priority}
                  </Badge>
                </td>
                <td className="py-[0.5rem] text-muted-foreground">
                  {assigneeLabel(task.assignee) || '—'}
                </td>
                <td className="py-[0.5rem] text-muted-foreground">
                  {task.dueDate
                    ? new Date(task.dueDate).toLocaleDateString('nl-NL', {
                        day: 'numeric',
                        month: 'short',
                      })
                    : '—'}
                </td>
                <td className="py-[0.5rem]">
                  {task.milestone ? (
                    <Badge variant="secondary" className="text-[0.6875rem]">
                      {task.milestone.name}
                    </Badge>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </td>
                <td className="py-[0.5rem] text-muted-foreground">
                  {task.dependencies ? task.dependencies.split(',').filter(Boolean).length : '—'}
                </td>
                <td className="py-[0.5rem]">
                  {task.labels ? (
                    <div className="flex flex-wrap gap-[0.25rem]">
                      {task.labels
                        .split(',')
                        .filter(Boolean)
                        .map((label) => (
                          <Badge
                            key={label}
                            variant="secondary"
                            className="text-[0.5625rem] px-[0.25rem] py-0"
                          >
                            {label.trim()}
                          </Badge>
                        ))}
                    </div>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </td>
              </tr>
            ))}

            {visibleTasks.length === 0 && (
              <tr>
                <td colSpan={9} className="py-[3rem] text-center text-muted-foreground">
                  {allTasks.length === 0
                    ? 'Nog geen taken. Klik op "Nieuwe taak" om er een aan te maken.'
                    : 'Geen taken gevonden voor deze filters.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Task Detail Panel */}
      <TaskDetailPanel
        taskId={selectedTaskId}
        open={!!selectedTaskId}
        onClose={() => setSelectedTaskId(null)}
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
              onKeyDown={(e) => { if (e.key === 'Enter') handleCreateTask(); }}
              autoFocus
            />
            <Select
              value={taskForm.priority}
              onValueChange={(v) => setTaskForm({ ...taskForm, priority: v })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="LOW">Laag</SelectItem>
                <SelectItem value="MEDIUM">Gemiddeld</SelectItem>
                <SelectItem value="HIGH">Hoog</SelectItem>
                <SelectItem value="URGENT">Urgent</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTaskDialogOpen(false)}>
              Annuleren
            </Button>
            <Button onClick={handleCreateTask} disabled={creating || !taskForm.title}>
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
