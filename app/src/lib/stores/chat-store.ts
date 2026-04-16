import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface ChatSession {
  id: string;
  title: string;
  model: string;
  pinned?: boolean;
  archived?: boolean;
  tags?: string;
  folderId?: string | null;
  createdAt: string;
  updatedAt: string;
}

interface ChatStore {
  sessions: ChatSession[];
  activeSessionId: string | null;
  selectedModel: string;
  setSessions: (sessions: ChatSession[]) => void;
  setActiveSession: (id: string | null) => void;
  setSelectedModel: (model: string) => void;
  addSession: (session: ChatSession) => void;
  removeSession: (id: string) => void;
}

export const useChatStore = create<ChatStore>()(
  persist(
    (set) => ({
      sessions: [],
      activeSessionId: null,
      selectedModel: 'anthropic/claude-sonnet-4-20250514',
      setSessions: (sessions) => set({ sessions }),
      setActiveSession: (id) => set({ activeSessionId: id }),
      setSelectedModel: (model) => set({ selectedModel: model }),
      addSession: (session) =>
        set((state) => ({ sessions: [session, ...state.sessions] })),
      removeSession: (id) =>
        set((state) => ({
          sessions: state.sessions.filter((s) => s.id !== id),
          activeSessionId: state.activeSessionId === id ? null : state.activeSessionId,
        })),
    }),
    {
      name: 'cocreators-chat',
      // Only persist selectedModel — sessions come from the server
      partialize: (state) => ({ selectedModel: state.selectedModel }),
    }
  )
);
