'use client';

import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { useParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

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

const PRIORITY_COLORS: Record<string, string> = {
  URGENT: 'bg-red-400',
  HIGH: 'bg-orange-400',
  MEDIUM: 'bg-blue-400',
  LOW: 'bg-slate-400',
};

type ZoomLevel = 'week' | 'month';

// Day width in rem for each zoom level
const DAY_WIDTH: Record<ZoomLevel, number> = {
  week: 3.5,
  month: 1.5,
};

const LABEL_COL_WIDTH_REM = 13;
const ROW_HEIGHT_REM = 2.25;
const BASE_FONT_SIZE = 16; // px — used for rem→px conversion in drag math

function remToPx(rem: number) {
  return rem * BASE_FONT_SIZE;
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function addDays(d: Date, n: number): Date {
  const result = new Date(d);
  result.setDate(result.getDate() + n);
  return result;
}

function diffDays(a: Date, b: Date): number {
  return Math.round((startOfDay(a).getTime() - startOfDay(b).getTime()) / 86400000);
}

function formatDate(d: Date): string {
  return d.toISOString().split('T')[0];
}

export default function TimelineViewPage() {
  const params = useParams();
  const projectId = params.projectId as string;
  const [project, setProject] = useState<ProjectData | null>(null);
  const [loading, setLoading] = useState(true);
  const [zoom, setZoom] = useState<ZoomLevel>('month');
  // taskDates: local overrides while dragging + after PATCH
  const [taskDates, setTaskDates] = useState<Record<string, { startDate: string; dueDate: string }>>({});

  const fetchProject = useCallback(async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}`);
      if (res.ok) setProject(await res.json());
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => { fetchProject(); }, [fetchProject]);

  // Collect tasks that have BOTH dates
  const tasksWithDates = useMemo(() => {
    const result: Array<Task & { columnName: string }> = [];
    for (const board of project?.boards || []) {
      for (const col of board.columns) {
        for (const task of col.tasks) {
          const override = taskDates[task.id];
          const start = override?.startDate ?? task.startDate;
          const due = override?.dueDate ?? task.dueDate;
          if (start && due) {
            result.push({
              ...task,
              startDate: start,
              dueDate: due,
              columnName: col.name,
            });
          }
        }
      }
    }
    return result;
  }, [project, taskDates]);

  // Timeline range: earliest start − 3 days … latest due + 7 days
  const { minDate, totalDays } = useMemo(() => {
    const now = startOfDay(new Date());
    if (tasksWithDates.length === 0) {
      const min = addDays(now, -7);
      const max = addDays(now, 30);
      return { minDate: min, maxDate: max, totalDays: 37 };
    }
    const allDates = tasksWithDates.flatMap(t => [
      new Date(t.startDate!),
      new Date(t.dueDate!),
    ]);
    const rawMin = new Date(Math.min(...allDates.map(d => d.getTime())));
    const rawMax = new Date(Math.max(...allDates.map(d => d.getTime())));
    const min = addDays(startOfDay(rawMin), -3);
    const max = addDays(startOfDay(rawMax), 7);
    return { minDate: min, maxDate: max, totalDays: diffDays(max, min) + 1 };
  }, [tasksWithDates]);

  const dayWidth = DAY_WIDTH[zoom];

  // Generate day array for header
  const days = useMemo(() => {
    const result: Date[] = [];
    for (let i = 0; i < totalDays; i++) result.push(addDays(minDate, i));
    return result;
  }, [minDate, totalDays]);

  // Month groups for the top header row
  const monthGroups = useMemo(() => {
    const groups: Array<{ label: string; startIdx: number; count: number }> = [];
    let current = '';
    for (let i = 0; i < days.length; i++) {
      const d = days[i];
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      if (key !== current) {
        current = key;
        groups.push({
          label: d.toLocaleDateString('nl-NL', { month: 'long', year: 'numeric' }),
          startIdx: i,
          count: 1,
        });
      } else {
        groups[groups.length - 1].count++;
      }
    }
    return groups;
  }, [days]);

  const todayOffset = useMemo(
    () => diffDays(startOfDay(new Date()), minDate),
    [minDate],
  );

  // ─── Drag-to-resize logic ─────────────────────────────────────────────────
  const dragRef = useRef<{
    taskId: string;
    edge: 'left' | 'right';
    startX: number;
    origStartDate: string;
    origDueDate: string;
  } | null>(null);

  const onEdgeMouseDown = useCallback(
    (
      e: React.MouseEvent,
      task: Task & { columnName: string },
      edge: 'left' | 'right',
    ) => {
      e.preventDefault();
      e.stopPropagation();
      dragRef.current = {
        taskId: task.id,
        edge,
        startX: e.clientX,
        origStartDate: task.startDate!,
        origDueDate: task.dueDate!,
      };
    },
    [],
  );

  useEffect(() => {
    const dayPx = remToPx(DAY_WIDTH[zoom]);

    const onMouseMove = (e: MouseEvent) => {
      if (!dragRef.current) return;
      const { taskId, edge, startX, origStartDate, origDueDate } = dragRef.current;
      const deltaPx = e.clientX - startX;
      const deltaDays = Math.round(deltaPx / dayPx);

      if (deltaDays === 0) return;

      if (edge === 'right') {
        const newDue = addDays(new Date(origDueDate), deltaDays);
        const start = new Date(origStartDate);
        if (newDue >= start) {
          setTaskDates(prev => ({
            ...prev,
            [taskId]: {
              startDate: origStartDate,
              dueDate: formatDate(newDue),
            },
          }));
        }
      } else {
        const newStart = addDays(new Date(origStartDate), deltaDays);
        const due = new Date(origDueDate);
        if (newStart <= due) {
          setTaskDates(prev => ({
            ...prev,
            [taskId]: {
              startDate: formatDate(newStart),
              dueDate: origDueDate,
            },
          }));
        }
      }
    };

    const onMouseUp = async () => {
      if (!dragRef.current) return;
      const { taskId } = dragRef.current;
      dragRef.current = null;
      const dates = taskDates[taskId];
      if (!dates) return;
      // Persist to server
      await fetch('/api/kanban/tasks', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: taskId,
          startDate: dates.startDate,
          dueDate: dates.dueDate,
        }),
      });
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [zoom, taskDates]);

  // ─── Render ───────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[20rem]">
        <Loader2 className="h-[2rem] w-[2rem] animate-spin text-muted-foreground" />
      </div>
    );
  }

  const totalGridWidth = totalDays * dayWidth;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Toolbar */}
      <div className="flex items-center gap-[0.5rem] px-[1rem] py-[0.5rem] border-b shrink-0">
        <span className="text-[0.8125rem] text-muted-foreground">Zoom:</span>
        <div className="flex rounded-[var(--radius)] border overflow-hidden">
          <Button
            variant="ghost"
            size="sm"
            className={`h-[1.75rem] px-[0.75rem] text-[0.75rem] rounded-none ${zoom === 'week' ? 'bg-primary text-primary-foreground hover:bg-primary/90' : ''}`}
            onClick={() => setZoom('week')}
          >
            Week
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className={`h-[1.75rem] px-[0.75rem] text-[0.75rem] rounded-none border-l ${zoom === 'month' ? 'bg-primary text-primary-foreground hover:bg-primary/90' : ''}`}
            onClick={() => setZoom('month')}
          >
            Maand
          </Button>
        </div>
        <span className="text-[0.75rem] text-muted-foreground ml-[0.5rem]">
          Alleen taken met een start- en einddatum worden getoond
        </span>
      </div>

      {/* Timeline grid */}
      <div className="flex-1 overflow-auto">
        {tasksWithDates.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-[16rem] gap-[0.5rem] text-muted-foreground">
            <p className="text-[0.875rem]">Geen taken met start- en einddatum</p>
            <p className="text-[0.75rem]">Voeg een startdatum én einddatum toe aan taken om ze hier te zien</p>
          </div>
        ) : (
          <div
            className="relative"
            style={{ minWidth: `${LABEL_COL_WIDTH_REM + totalGridWidth}rem` }}
          >
            {/* ── Header: month row ── */}
            <div className="sticky top-0 z-20 bg-background border-b">
              {/* Month labels */}
              <div
                className="flex border-b"
                style={{ paddingLeft: `${LABEL_COL_WIDTH_REM}rem` }}
              >
                {monthGroups.map((group, i) => (
                  <div
                    key={i}
                    className="text-[0.6875rem] font-medium text-foreground px-[0.5rem] py-[0.25rem] border-r capitalize overflow-hidden whitespace-nowrap"
                    style={{ width: `${group.count * dayWidth}rem` }}
                  >
                    {group.label}
                  </div>
                ))}
              </div>
              {/* Day numbers */}
              <div
                className="flex"
                style={{ paddingLeft: `${LABEL_COL_WIDTH_REM}rem` }}
              >
                {days.map((day, i) => {
                  const isToday = i === todayOffset;
                  const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                  return (
                    <div
                      key={i}
                      className={`text-[0.5625rem] text-center py-[0.25rem] border-r select-none shrink-0 ${
                        isToday
                          ? 'text-primary font-bold'
                          : isWeekend
                          ? 'text-muted-foreground/50'
                          : 'text-muted-foreground'
                      }`}
                      style={{ width: `${dayWidth}rem` }}
                    >
                      {day.getDate()}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ── Body rows ── */}
            <div className="relative">
              {/* Column stripes for weekends */}
              <div
                className="absolute inset-0 pointer-events-none"
                style={{ marginLeft: `${LABEL_COL_WIDTH_REM}rem` }}
              >
                {days.map((day, i) => {
                  const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                  return isWeekend ? (
                    <div
                      key={i}
                      className="absolute top-0 bottom-0 bg-muted/30"
                      style={{
                        left: `${i * dayWidth}rem`,
                        width: `${dayWidth}rem`,
                      }}
                    />
                  ) : null;
                })}
              </div>

              {/* Today line */}
              {todayOffset >= 0 && todayOffset < totalDays && (
                <div
                  className="absolute top-0 bottom-0 w-[0.125rem] bg-primary/60 pointer-events-none z-10"
                  style={{
                    left: `${LABEL_COL_WIDTH_REM + todayOffset * dayWidth + dayWidth / 2}rem`,
                  }}
                />
              )}

              {/* Task rows */}
              {tasksWithDates.map((task) => {
                const startD = startOfDay(new Date(task.startDate!));
                const dueD = startOfDay(new Date(task.dueDate!));
                const offsetDays = diffDays(startD, minDate);
                const spanDays = Math.max(1, diffDays(dueD, startD) + 1);
                const colorClass = PRIORITY_COLORS[task.priority] || 'bg-blue-400';

                return (
                  <div
                    key={task.id}
                    className="flex items-center border-b hover:bg-accent/30 transition-colors"
                    style={{ height: `${ROW_HEIGHT_REM}rem` }}
                  >
                    {/* Label */}
                    <div
                      className="shrink-0 flex items-center gap-[0.375rem] px-[0.75rem] overflow-hidden"
                      style={{ width: `${LABEL_COL_WIDTH_REM}rem` }}
                    >
                      {task.taskNumber && (
                        <span className="text-[0.625rem] font-mono text-muted-foreground shrink-0">
                          {task.taskNumber}
                        </span>
                      )}
                      <span className="text-[0.75rem] truncate">{task.title}</span>
                    </div>

                    {/* Gantt bar area */}
                    <div
                      className="relative flex-1 h-full"
                      style={{ width: `${totalGridWidth}rem` }}
                    >
                      <div
                        className={`absolute top-1/2 -translate-y-1/2 h-[1.375rem] rounded-[0.25rem] ${colorClass} flex items-center select-none`}
                        style={{
                          left: `${offsetDays * dayWidth}rem`,
                          width: `${spanDays * dayWidth}rem`,
                        }}
                      >
                        {/* Left drag handle */}
                        <div
                          className="absolute left-0 top-0 bottom-0 w-[0.5rem] cursor-ew-resize rounded-l-[0.25rem] hover:bg-black/20 flex items-center justify-center"
                          onMouseDown={(e) => onEdgeMouseDown(e, task, 'left')}
                        >
                          <div className="w-[0.125rem] h-[0.75rem] bg-white/60 rounded-full" />
                        </div>

                        {/* Title */}
                        <span className="flex-1 text-[0.5625rem] text-white font-medium truncate px-[0.625rem]">
                          {task.title}
                        </span>

                        {/* Right drag handle */}
                        <div
                          className="absolute right-0 top-0 bottom-0 w-[0.5rem] cursor-ew-resize rounded-r-[0.25rem] hover:bg-black/20 flex items-center justify-center"
                          onMouseDown={(e) => onEdgeMouseDown(e, task, 'right')}
                        >
                          <div className="w-[0.125rem] h-[0.75rem] bg-white/60 rounded-full" />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
