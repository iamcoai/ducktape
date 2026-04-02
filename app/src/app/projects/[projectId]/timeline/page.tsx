'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';

interface Task {
  id: string;
  title: string;
  taskNumber: string | null;
  priority: string;
  startDate: string | null;
  dueDate: string | null;
}

interface ProjectData {
  boards: Array<{
    columns: Array<{
      name: string;
      tasks: Task[];
    }>;
  }>;
}

const priorityColors: Record<string, string> = {
  URGENT: 'bg-red-400',
  HIGH: 'bg-orange-400',
  MEDIUM: 'bg-blue-400',
  LOW: 'bg-gray-400',
};

export default function TimelineViewPage() {
  const params = useParams();
  const projectId = params.projectId as string;
  const [project, setProject] = useState<ProjectData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProject = useCallback(async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}`);
      if (res.ok) setProject(await res.json());
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => { fetchProject(); }, [fetchProject]);

  if (loading) return <div className="flex items-center justify-center h-[20rem]"><Loader2 className="h-[2rem] w-[2rem] animate-spin text-muted-foreground" /></div>;

  // Collect tasks with dates
  const tasksWithDates: Array<Task & { columnName: string }> = [];
  for (const board of project?.boards || []) {
    for (const col of board.columns) {
      for (const task of col.tasks) {
        if (task.startDate || task.dueDate) {
          tasksWithDates.push({ ...task, columnName: col.name });
        }
      }
    }
  }

  // Calculate timeline range
  const now = new Date();
  const dates = tasksWithDates.flatMap(t => [
    t.startDate ? new Date(t.startDate) : null,
    t.dueDate ? new Date(t.dueDate) : null,
  ]).filter(Boolean) as Date[];

  const minDate = dates.length > 0 ? new Date(Math.min(...dates.map(d => d.getTime()))) : new Date(now.getFullYear(), now.getMonth(), 1);
  const maxDate = dates.length > 0 ? new Date(Math.max(...dates.map(d => d.getTime()))) : new Date(now.getFullYear(), now.getMonth() + 1, 0);

  // Add padding
  minDate.setDate(minDate.getDate() - 3);
  maxDate.setDate(maxDate.getDate() + 7);

  const totalDays = Math.ceil((maxDate.getTime() - minDate.getTime()) / (1000 * 60 * 60 * 24));
  const dayWidth = 2.5; // rem per day

  const getOffset = (date: Date) => {
    const days = Math.ceil((date.getTime() - minDate.getTime()) / (1000 * 60 * 60 * 24));
    return days * dayWidth;
  };

  // Generate day headers
  const dayHeaders: Array<{ date: Date; label: string }> = [];
  for (let i = 0; i < totalDays; i++) {
    const d = new Date(minDate);
    d.setDate(d.getDate() + i);
    dayHeaders.push({ date: d, label: d.getDate().toString() });
  }

  return (
    <div className="p-[1rem] overflow-auto">
      {tasksWithDates.length === 0 ? (
        <div className="text-center text-muted-foreground py-[2rem]">
          <p className="text-[0.875rem]">Geen taken met start- of einddatum</p>
          <p className="text-[0.75rem]">Voeg datums toe aan taken om ze in de timeline te zien</p>
        </div>
      ) : (
        <div className="min-w-max">
          {/* Day headers */}
          <div className="flex border-b mb-[0.5rem]" style={{ paddingLeft: '12rem' }}>
            {dayHeaders.map((day, i) => (
              <div
                key={i}
                className="text-[0.625rem] text-muted-foreground text-center border-r"
                style={{ width: `${dayWidth}rem` }}
              >
                {day.label}
              </div>
            ))}
          </div>

          {/* Task bars */}
          <div className="flex flex-col gap-[0.5rem]">
            {tasksWithDates.map((task) => {
              const start = task.startDate ? new Date(task.startDate) : (task.dueDate ? new Date(task.dueDate) : now);
              const end = task.dueDate ? new Date(task.dueDate) : start;
              const offsetLeft = getOffset(start);
              const width = Math.max(dayWidth, getOffset(end) - offsetLeft + dayWidth);

              return (
                <div key={task.id} className="flex items-center h-[2rem]">
                  <div className="w-[12rem] shrink-0 flex items-center gap-[0.375rem] pr-[0.5rem]">
                    {task.taskNumber && (
                      <span className="text-[0.625rem] font-mono text-muted-foreground">
                        {task.taskNumber}
                      </span>
                    )}
                    <span className="text-[0.75rem] truncate">{task.title}</span>
                  </div>
                  <div className="relative flex-1" style={{ minWidth: `${totalDays * dayWidth}rem` }}>
                    <div
                      className={`absolute h-[1.25rem] rounded-[0.25rem] ${priorityColors[task.priority] || 'bg-blue-400'} opacity-80 flex items-center px-[0.375rem]`}
                      style={{
                        left: `${offsetLeft}rem`,
                        width: `${width}rem`,
                      }}
                    >
                      <span className="text-[0.5625rem] text-white font-medium truncate">
                        {task.title}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
