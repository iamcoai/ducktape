'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/card';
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
import { ArrowLeft, Plus, Loader2, GripVertical } from 'lucide-react';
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
  order: number;
  taskNumber: string | null;
  assigneeId: string | null;
  dueDate: string | null;
}

interface ProjectData {
  id: string;
  name: string;
  prefix: string;
  color: string;
  department: { name: string };
  boards: Array<{
    id: string;
    name: string;
    columns: Column[];
  }>;
  progress: number;
  totalTasks: number;
  doneTasks: number;
}

const priorityColors: Record<string, string> = {
  URGENT: 'bg-red-500',
  HIGH: 'bg-orange-500',
  MEDIUM: 'bg-yellow-500',
  LOW: 'bg-blue-500',
};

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
  const [taskForm, setTaskForm] = useState({
    title: '',
    description: '',
    priority: 'MEDIUM',
  });

  const fetchProject = useCallback(async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}`);
      if (res.ok) {
        setProject(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    fetchProject();
  }, [fetchProject]);

  const handleCreateTask = async () => {
    if (!taskForm.title || !selectedColumnId) return;
    setCreating(true);

    try {
      // Get current task count for ordering
      const board = project?.boards[0];
      const column = board?.columns.find(c => c.id === selectedColumnId);
      const order = column?.tasks.length || 0;

      // Increment project task counter for numbering
      const taskNumber = project ? `${project.prefix}-${project.totalTasks + 1}` : undefined;

      const res = await fetch('/api/kanban/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: taskForm.title,
          description: taskForm.description || null,
          priority: taskForm.priority,
          columnId: selectedColumnId,
          order,
          taskNumber,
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

  const board = project.boards[0];

  return (
    <div className="flex flex-col h-full">
      {/* Project Header */}
      <div className="flex items-center gap-[0.75rem] p-[1rem] border-b">
        <Button variant="ghost" size="icon" asChild className="h-[2rem] w-[2rem]">
          <Link href="/projects">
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
            {project.department.name} · {project.prefix} · {project.progress}% voltooid ({project.doneTasks}/{project.totalTasks})
          </p>
        </div>
      </div>

      {/* Board */}
      {board ? (
        <div className="flex-1 overflow-x-auto p-[1rem]">
          <div className="flex gap-[1rem] h-full min-w-max">
            {board.columns.map((column) => (
              <div
                key={column.id}
                className="flex flex-col w-[18rem] bg-muted/30 rounded-[var(--radius)] p-[0.5rem]"
              >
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
                    onClick={() => {
                      setSelectedColumnId(column.id);
                      setTaskDialogOpen(true);
                    }}
                  >
                    <Plus className="h-[0.875rem] w-[0.875rem]" />
                  </Button>
                </div>

                {/* Tasks */}
                <div className="flex flex-col gap-[0.5rem] flex-1 overflow-y-auto">
                  {column.tasks.map((task) => (
                    <Card
                      key={task.id}
                      className="cursor-pointer hover:shadow-sm transition-shadow"
                      onClick={() => {
                        setSelectedTaskId(task.id);
                        setDetailOpen(true);
                      }}
                    >
                      <CardContent className="p-[0.75rem]">
                        <div className="flex items-start gap-[0.5rem]">
                          <GripVertical className="h-[0.875rem] w-[0.875rem] text-muted-foreground shrink-0 mt-[0.125rem]" />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-[0.375rem] mb-[0.25rem]">
                              {task.taskNumber && (
                                <span className="text-[0.6875rem] font-mono text-muted-foreground">
                                  {task.taskNumber}
                                </span>
                              )}
                              <div
                                className={`h-[0.375rem] w-[0.375rem] rounded-full ${priorityColors[task.priority] || 'bg-gray-400'}`}
                              />
                            </div>
                            <p className="text-[0.8125rem] font-medium leading-tight">
                              {task.title}
                            </p>
                            {task.labels && (
                              <div className="flex flex-wrap gap-[0.25rem] mt-[0.375rem]">
                                {task.labels.split(',').filter(Boolean).map((label) => (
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
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            ))}
          </div>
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
              onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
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
            <Button onClick={handleCreateTask} disabled={creating || !taskForm.title}>
              {creating ? <Loader2 className="h-[1rem] w-[1rem] animate-spin" /> : 'Aanmaken'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
