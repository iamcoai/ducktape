'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Loader2, ChevronLeft, ChevronRight } from 'lucide-react';
import { TaskDetailPanel } from '@/components/tasks/task-detail-panel';

interface Task {
  id: string;
  title: string;
  taskNumber: string | null;
  priority: string;
  dueDate: string | null;
}

interface Column {
  id: string;
  name: string;
  tasks: Task[];
}

interface ProjectData {
  boards: Array<{
    columns: Column[];
  }>;
}

const priorityDot: Record<string, string> = {
  URGENT: 'bg-red-500',
  HIGH: 'bg-orange-500',
  MEDIUM: 'bg-blue-500',
  LOW: 'bg-gray-400',
};

export default function CalendarViewPage() {
  const params = useParams();
  const projectId = params.projectId as string;
  const [project, setProject] = useState<ProjectData | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [createDialogDate, setCreateDialogDate] = useState<string | null>(null);
  const [createTitle, setCreateTitle] = useState('');
  const [creating, setCreating] = useState(false);

  const defaultColumnId = useMemo(() => {
    return project?.boards?.[0]?.columns?.[0]?.id ?? null;
  }, [project]);

  const fetchProject = useCallback(async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}`);
      if (res.ok) setProject(await res.json());
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => { fetchProject(); }, [fetchProject]);

  const handleCreateTask = async () => {
    if (!createTitle.trim() || !defaultColumnId || !createDialogDate) return;
    setCreating(true);
    try {
      const res = await fetch('/api/kanban/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: createTitle.trim(),
          priority: 'MEDIUM',
          columnId: defaultColumnId,
          dueDate: createDialogDate,
        }),
      });
      if (res.ok) {
        setCreateDialogDate(null);
        setCreateTitle('');
        await fetchProject();
      }
    } finally {
      setCreating(false);
    }
  };

  if (loading) return <div className="flex items-center justify-center h-[20rem]"><Loader2 className="h-[2rem] w-[2rem] animate-spin text-muted-foreground" /></div>;

  // Collect tasks with due dates
  const tasksByDate = new Map<string, Task[]>();
  for (const board of project?.boards || []) {
    for (const col of board.columns) {
      for (const task of col.tasks) {
        if (task.dueDate) {
          const dateKey = new Date(task.dueDate).toISOString().split('T')[0];
          if (!tasksByDate.has(dateKey)) tasksByDate.set(dateKey, []);
          tasksByDate.get(dateKey)!.push(task);
        }
      }
    }
  }

  // Build calendar grid
  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const startOffset = (firstDay.getDay() + 6) % 7; // Monday start
  const totalDays = lastDay.getDate();

  const days: Array<{ date: Date | null; dateKey: string }> = [];
  for (let i = 0; i < startOffset; i++) days.push({ date: null, dateKey: '' });
  for (let d = 1; d <= totalDays; d++) {
    const date = new Date(year, month, d);
    days.push({ date, dateKey: date.toISOString().split('T')[0] });
  }

  const prevMonth = () => setCurrentMonth(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrentMonth(new Date(year, month + 1, 1));
  const today = new Date().toISOString().split('T')[0];

  const monthLabel = currentMonth.toLocaleDateString('nl-NL', { month: 'long', year: 'numeric' });

  return (
    <div className="p-[1rem]">
      {/* Month navigation */}
      <div className="flex items-center justify-between mb-[1rem]">
        <Button variant="ghost" size="icon" onClick={prevMonth} className="h-[2rem] w-[2rem]">
          <ChevronLeft className="h-[1rem] w-[1rem]" />
        </Button>
        <h2 className="text-[1rem] font-semibold capitalize">{monthLabel}</h2>
        <Button variant="ghost" size="icon" onClick={nextMonth} className="h-[2rem] w-[2rem]">
          <ChevronRight className="h-[1rem] w-[1rem]" />
        </Button>
      </div>

      {/* Day headers */}
      <div className="grid grid-cols-7 gap-[0.125rem] mb-[0.25rem]">
        {['Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za', 'Zo'].map((day) => (
          <div key={day} className="text-center text-[0.75rem] font-medium text-muted-foreground py-[0.25rem]">
            {day}
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7 gap-[0.125rem]">
        {days.map((day, i) => {
          if (!day.date) {
            return <div key={`empty-${i}`} className="min-h-[5rem]" />;
          }

          const dayTasks = tasksByDate.get(day.dateKey) || [];
          const isToday = day.dateKey === today;

          return (
            <div
              key={day.dateKey}
              onClick={() => setCreateDialogDate(day.dateKey)}
              className={`min-h-[5rem] rounded-[var(--radius)] border p-[0.25rem] cursor-pointer ${
                isToday ? 'border-primary bg-primary/5' : 'border-transparent hover:bg-accent/50'
              }`}
            >
              <div className={`text-[0.75rem] font-medium mb-[0.25rem] ${isToday ? 'text-primary' : 'text-muted-foreground'}`}>
                {day.date.getDate()}
              </div>
              <div className="flex flex-col gap-[0.125rem]">
                {dayTasks.slice(0, 3).map((task) => (
                  <button
                    key={task.id}
                    onClick={(e) => { e.stopPropagation(); setSelectedTaskId(task.id); }}
                    className="flex items-center gap-[0.25rem] text-left text-[0.625rem] rounded px-[0.25rem] py-[0.0625rem] hover:bg-accent cursor-pointer truncate"
                  >
                    <div className={`h-[0.375rem] w-[0.375rem] rounded-full shrink-0 ${priorityDot[task.priority] || 'bg-gray-400'}`} />
                    <span className="truncate">{task.taskNumber ? `${task.taskNumber} ` : ''}{task.title}</span>
                  </button>
                ))}
                {dayTasks.length > 3 && (
                  <span className="text-[0.5625rem] text-muted-foreground pl-[0.25rem]">
                    +{dayTasks.length - 3} meer
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <Dialog open={!!createDialogDate} onOpenChange={(open) => { if (!open) { setCreateDialogDate(null); setCreateTitle(''); } }}>
        <DialogContent className="sm:max-w-[26rem]">
          <DialogHeader>
            <DialogTitle>Nieuwe taak aanmaken</DialogTitle>
          </DialogHeader>
          {createDialogDate && (
            <p className="text-[0.8125rem] text-muted-foreground -mt-[0.25rem]">
              Deadline: {new Date(createDialogDate + 'T00:00:00').toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' })}
            </p>
          )}
          <Input
            placeholder="Taaknaam..."
            value={createTitle}
            onChange={(e) => setCreateTitle(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') handleCreateTask(); }}
            autoFocus
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => { setCreateDialogDate(null); setCreateTitle(''); }}>
              Annuleren
            </Button>
            <Button onClick={handleCreateTask} disabled={!createTitle.trim() || creating}>
              {creating ? <Loader2 className="h-[0.875rem] w-[0.875rem] animate-spin mr-[0.375rem]" /> : null}
              Aanmaken
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <TaskDetailPanel
        taskId={selectedTaskId}
        open={!!selectedTaskId}
        onClose={() => setSelectedTaskId(null)}
        onUpdate={fetchProject}
      />
    </div>
  );
}
