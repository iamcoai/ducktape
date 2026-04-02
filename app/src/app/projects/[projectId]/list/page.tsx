'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { Loader2 } from 'lucide-react';
import { TaskDetailPanel } from '@/components/tasks/task-detail-panel';

interface Task {
  id: string;
  title: string;
  taskNumber: string | null;
  priority: string;
  dueDate: string | null;
  order: number;
  assignee: { name: string | null } | null;
}

interface Column {
  id: string;
  name: string;
  tasks: Task[];
}

interface ProjectData {
  boards: Array<{ columns: Column[] }>;
}

const priorityBadge: Record<string, 'destructive' | 'default' | 'secondary' | 'outline'> = {
  URGENT: 'destructive',
  HIGH: 'default',
  MEDIUM: 'secondary',
  LOW: 'outline',
};

export default function ListViewPage() {
  const params = useParams();
  const projectId = params.projectId as string;
  const [project, setProject] = useState<ProjectData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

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

  const allTasks: Array<Task & { columnName: string }> = [];
  for (const board of project?.boards || []) {
    for (const col of board.columns) {
      for (const task of col.tasks) {
        allTasks.push({ ...task, columnName: col.name });
      }
    }
  }

  return (
    <div className="p-[1rem] overflow-auto">
      <table className="w-full text-[0.8125rem]">
        <thead>
          <tr className="border-b text-left text-muted-foreground">
            <th className="pb-[0.5rem] font-medium w-[5rem]">#</th>
            <th className="pb-[0.5rem] font-medium">Titel</th>
            <th className="pb-[0.5rem] font-medium w-[7rem]">Status</th>
            <th className="pb-[0.5rem] font-medium w-[6rem]">Prioriteit</th>
            <th className="pb-[0.5rem] font-medium w-[8rem]">Assignee</th>
            <th className="pb-[0.5rem] font-medium w-[7rem]">Deadline</th>
          </tr>
        </thead>
        <tbody>
          {allTasks.map((task) => (
            <tr
              key={task.id}
              className="border-b hover:bg-accent/50 cursor-pointer transition-colors"
              onClick={() => setSelectedTaskId(task.id)}
            >
              <td className="py-[0.5rem] font-mono text-muted-foreground text-[0.75rem]">
                {task.taskNumber || '—'}
              </td>
              <td className="py-[0.5rem] font-medium">{task.title}</td>
              <td className="py-[0.5rem]">
                <Badge variant="outline" className="text-[0.6875rem]">{task.columnName}</Badge>
              </td>
              <td className="py-[0.5rem]">
                <Badge variant={priorityBadge[task.priority] || 'secondary'} className="text-[0.6875rem]">
                  {task.priority}
                </Badge>
              </td>
              <td className="py-[0.5rem] text-muted-foreground">
                {task.assignee?.name || '—'}
              </td>
              <td className="py-[0.5rem] text-muted-foreground">
                {task.dueDate ? new Date(task.dueDate).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' }) : '—'}
              </td>
            </tr>
          ))}
          {allTasks.length === 0 && (
            <tr><td colSpan={6} className="py-[2rem] text-center text-muted-foreground">Geen taken</td></tr>
          )}
        </tbody>
      </table>

      <TaskDetailPanel
        taskId={selectedTaskId}
        open={!!selectedTaskId}
        onClose={() => setSelectedTaskId(null)}
        onUpdate={fetchProject}
      />
    </div>
  );
}
