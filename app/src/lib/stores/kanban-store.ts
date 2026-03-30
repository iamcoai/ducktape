import { create } from 'zustand';

interface KanbanTask {
  id: string;
  title: string;
  description: string | null;
  order: number;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  labels: string[];
  columnId: string;
  assigneeId: string | null;
  agentId: string | null;
}

interface KanbanColumn {
  id: string;
  name: string;
  order: number;
  tasks: KanbanTask[];
}

interface KanbanStore {
  columns: KanbanColumn[];
  filterPriority: string | null;
  filterLabel: string | null;
  setColumns: (columns: KanbanColumn[]) => void;
  moveTask: (taskId: string, fromCol: string, toCol: string, newOrder: number) => void;
  setFilterPriority: (priority: string | null) => void;
  setFilterLabel: (label: string | null) => void;
}

export const useKanbanStore = create<KanbanStore>((set) => ({
  columns: [],
  filterPriority: null,
  filterLabel: null,
  setColumns: (columns) => set({ columns }),
  moveTask: (taskId, fromCol, toCol, newOrder) =>
    set((state) => {
      const columns = state.columns.map((col) => ({
        ...col,
        tasks: [...col.tasks],
      }));

      const fromColumn = columns.find((c) => c.id === fromCol);
      const toColumn = columns.find((c) => c.id === toCol);
      if (!fromColumn || !toColumn) return state;

      const taskIndex = fromColumn.tasks.findIndex((t) => t.id === taskId);
      if (taskIndex === -1) return state;

      const [task] = fromColumn.tasks.splice(taskIndex, 1);
      task.columnId = toCol;
      task.order = newOrder;
      toColumn.tasks.splice(newOrder, 0, task);

      return { columns };
    }),
  setFilterPriority: (priority) => set({ filterPriority: priority }),
  setFilterLabel: (label) => set({ filterLabel: label }),
}));
