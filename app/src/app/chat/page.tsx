'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  MessageSquarePlus, MessageSquare, Search, Pin, Archive, MoreHorizontal,
  Pencil, Trash2, Copy, Share2, FolderPlus, Folder, Tag, X, Check,
  ChevronDown, ChevronRight, Download, Upload, BookmarkCheck, Loader2,
  FolderOpen,
} from 'lucide-react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  useDroppable,
  useDraggable,
  type DragStartEvent,
  type DragEndEvent,
} from '@dnd-kit/core';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
  DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { useChatStore } from '@/lib/stores/chat-store';
import { cn } from '@/lib/utils';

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

interface ChatFolderType {
  id: string;
  name: string;
  isExpanded: boolean;
  chats: { id: string; title: string; updatedAt: string }[];
}

const TIME_GROUP_ORDER = ['Vandaag', 'Gisteren', 'Afgelopen 7 dagen', 'Afgelopen 30 dagen', 'Ouder'];

function getTimeGroup(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return 'Vandaag';
  if (diffDays === 1) return 'Gisteren';
  if (diffDays < 7) return 'Afgelopen 7 dagen';
  if (diffDays < 30) return 'Afgelopen 30 dagen';
  return 'Ouder';
}

function groupByTime(sessions: ChatSession[]): Record<string, ChatSession[]> {
  const groups: Record<string, ChatSession[]> = {};
  for (const s of sessions) {
    if (s.pinned || s.folderId) continue;
    const group = getTimeGroup(s.updatedAt);
    if (!groups[group]) groups[group] = [];
    groups[group].push(s);
  }
  return groups;
}

const PAGE_SIZE = 20;

const TAG_COLORS = [
  'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
  'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
  'bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-400',
  'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
  'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400',
  'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
];

function getTagColor(tag: string): string {
  let hash = 0;
  for (const char of tag) hash = (hash * 31 + char.charCodeAt(0)) % TAG_COLORS.length;
  return TAG_COLORS[Math.abs(hash)];
}

export default function ChatPage() {
  const router = useRouter();
  const { sessions, activeSessionId, setSessions, setActiveSession, addSession, removeSession } = useChatStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<ChatSession[] | null>(null);
  const [folders, setFolders] = useState<ChatFolderType[]>([]);
  const [allTags, setAllTags] = useState<string[]>([]);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  // Modals
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [archivedOpen, setArchivedOpen] = useState(false);
  const [archivedChats, setArchivedChats] = useState<ChatSession[]>([]);
  const [tagModalId, setTagModalId] = useState<string | null>(null);
  const [tagInput, setTagInput] = useState('');
  const [chatTags, setChatTags] = useState<string[]>([]);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [renameFolderId, setRenameFolderId] = useState<string | null>(null);
  const [renameFolderValue, setRenameFolderValue] = useState('');
  const [deleteFolderId, setDeleteFolderId] = useState<string | null>(null);
  const [draggedSessionId, setDraggedSessionId] = useState<string | null>(null);
  const dndSensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  const searchTimeout = useRef<NodeJS.Timeout>(undefined);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const skipRef = useRef(0);

  const fetchSessions = useCallback(async (reset = true) => {
    if (reset) {
      setIsLoading(true);
      skipRef.current = 0;
    } else {
      setIsLoadingMore(true);
    }
    const res = await fetch(`/api/chat?skip=${skipRef.current}&take=${PAGE_SIZE}`);
    if (res.ok) {
      const data = await res.json();
      if (reset) {
        setSessions(data.sessions);
      } else {
        setSessions([...sessions, ...data.sessions]);
      }
      setHasMore(data.hasMore ?? false);
      skipRef.current += data.sessions.length;
    }
    setIsLoading(false);
    setIsLoadingMore(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setSessions]);

  const fetchFolders = useCallback(async () => {
    const res = await fetch('/api/chat/folders');
    if (res.ok) setFolders(await res.json());
  }, []);

  const fetchTags = useCallback(async () => {
    const res = await fetch('/api/chat/tags');
    if (res.ok) setAllTags(await res.json());
  }, []);

  useEffect(() => {
    fetchSessions(true);
    fetchFolders();
    fetchTags();
  }, [fetchSessions, fetchFolders, fetchTags]);

  // Infinite scroll via IntersectionObserver
  useEffect(() => {
    if (!sentinelRef.current || !hasMore || isLoadingMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) fetchSessions(false);
      },
      { threshold: 0.1 }
    );
    observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [hasMore, isLoadingMore, fetchSessions]);

  // Search with debounce
  useEffect(() => {
    if (!searchQuery.trim()) { setSearchResults(null); return; }
    clearTimeout(searchTimeout.current);
    searchTimeout.current = setTimeout(async () => {
      const res = await fetch(`/api/chat/search?text=${encodeURIComponent(searchQuery)}`);
      if (res.ok) setSearchResults(await res.json());
    }, 300);
    return () => clearTimeout(searchTimeout.current);
  }, [searchQuery]);

  async function handleNewChat() {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Nieuw gesprek' }),
    });
    if (res.ok) {
      const { session } = await res.json();
      addSession(session);
      setActiveSession(session.id);
      router.push(`/chat/${session.id}`);
    }
  }

  async function handleDelete(id: string) {
    await fetch(`/api/chat/${id}`, { method: 'DELETE' });
    removeSession(id);
    setDeleteId(null);
    if (activeSessionId === id) setActiveSession(null);
  }

  async function handleRename(id: string) {
    if (!renameValue.trim()) return;
    await fetch(`/api/chat/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: renameValue }),
    });
    setRenameId(null);
    fetchSessions(true);
  }

  async function handlePin(id: string) {
    await fetch(`/api/chat/${id}/pin`, { method: 'POST' });
    fetchSessions(true);
  }

  async function handleArchive(id: string) {
    await fetch(`/api/chat/${id}/archive`, { method: 'POST' });
    removeSession(id);
    fetchSessions(true);
  }

  async function handleClone(id: string) {
    const res = await fetch(`/api/chat/${id}/clone`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    if (res.ok) fetchSessions(true);
  }

  async function handleShare(id: string) {
    const res = await fetch(`/api/chat/${id}/share`, { method: 'POST' });
    if (res.ok) {
      const data = await res.json();
      setShareUrl(data.shareUrl);
      navigator.clipboard.writeText(data.shareUrl);
    }
  }

  async function handleMoveToFolder(chatId: string, folderId: string) {
    await fetch(`/api/chat/${chatId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ folderId }),
    });
    fetchSessions(true);
    fetchFolders();
  }

  async function handleUnarchive(id: string) {
    await fetch(`/api/chat/${id}/archive`, { method: 'POST' });
    setArchivedChats((prev) => prev.filter((c) => c.id !== id));
    fetchSessions(true);
  }

  async function openArchived() {
    setArchivedOpen(true);
    const res = await fetch('/api/chat/archived');
    if (res.ok) setArchivedChats(await res.json());
  }

  async function openTagModal(id: string) {
    setTagModalId(id);
    const res = await fetch(`/api/chat/${id}/tags`);
    if (res.ok) setChatTags(await res.json());
  }

  async function addTag() {
    if (!tagInput.trim() || !tagModalId) return;
    const res = await fetch(`/api/chat/${tagModalId}/tags`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: tagInput }),
    });
    if (res.ok) { setChatTags(await res.json()); setTagInput(''); fetchTags(); }
  }

  async function removeTag(name: string) {
    if (!tagModalId) return;
    const res = await fetch(`/api/chat/${tagModalId}/tags`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });
    if (res.ok) { setChatTags(await res.json()); fetchTags(); }
  }

  async function createFolder() {
    if (!newFolderName.trim()) return;
    await fetch('/api/chat/folders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newFolderName, userId: 'system' }),
    });
    setNewFolderOpen(false);
    setNewFolderName('');
    fetchFolders();
  }

  async function handleRenameFolder(id: string) {
    if (!renameFolderValue.trim()) return;
    await fetch(`/api/chat/folders/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: renameFolderValue }),
    });
    setRenameFolderId(null);
    fetchFolders();
  }

  async function handleDeleteFolder(id: string) {
    await fetch(`/api/chat/folders/${id}`, { method: 'DELETE' });
    setDeleteFolderId(null);
    fetchFolders();
    fetchSessions(true);
  }

  function handleDragStart(event: DragStartEvent) {
    setDraggedSessionId(event.active.id as string);
  }

  async function handleDragEnd(event: DragEndEvent) {
    setDraggedSessionId(null);
    const { active, over } = event;
    if (!over) return;
    const sessionId = active.id as string;
    const folderId = over.id as string;
    // Only move to folder targets (prefixed with 'folder-')
    if (!folderId.startsWith('folder-')) return;
    const realFolderId = folderId.replace('folder-', '');
    await handleMoveToFolder(sessionId, realFolderId);
  }

  async function handleExport() {
    const res = await fetch('/api/chat/export');
    if (res.ok) {
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `solarif-gesprekken-${Date.now()}.json`; a.click();
      URL.revokeObjectURL(url);
    }
  }

  async function handleImport() {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = '.json';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const text = await file.text();
      const chats = JSON.parse(text);
      await fetch('/api/chat/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chats: Array.isArray(chats) ? chats : [chats] }),
      });
      fetchSessions(true);
    };
    input.click();
  }

  const pinnedSessions = sessions.filter((s) => s.pinned && !s.archived);
  const displaySessions = searchResults || sessions;
  const filteredSessions = selectedTag
    ? displaySessions.filter((s) => (s as ChatSession).tags?.includes(selectedTag))
    : displaySessions;
  const timeGroups = groupByTime(filteredSessions as ChatSession[]);

  function DroppableFolder({ folder }: { folder: ChatFolderType }) {
    const { setNodeRef, isOver } = useDroppable({ id: `folder-${folder.id}` });
    const isRenaming = renameFolderId === folder.id;

    return (
      <div
        ref={setNodeRef}
        className={cn('mb-[0.25rem] rounded-[var(--radius)] transition-colors', isOver && 'bg-primary/10 ring-1 ring-primary/30')}
      >
        <div className="group flex items-center gap-[0.375rem] px-[0.75rem] py-[0.25rem] text-[0.6875rem] font-semibold text-muted-foreground uppercase tracking-wider w-full hover:text-foreground transition-colors">
          <button
            className="flex items-center gap-[0.375rem] flex-1 min-w-0"
            onClick={() => {
              fetch(`/api/chat/folders/${folder.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ isExpanded: !folder.isExpanded }),
              }).then(() => fetchFolders());
            }}
          >
            {folder.isExpanded ? <ChevronDown className="h-[0.625rem] w-[0.625rem] shrink-0" /> : <ChevronRight className="h-[0.625rem] w-[0.625rem] shrink-0" />}
            {isOver ? <FolderOpen className="h-[0.625rem] w-[0.625rem] text-primary shrink-0" /> : <Folder className="h-[0.625rem] w-[0.625rem] shrink-0" />}
            {isRenaming ? (
              <div className="flex items-center gap-[0.25rem] flex-1" onClick={(e) => e.stopPropagation()}>
                <Input
                  value={renameFolderValue}
                  onChange={(e) => setRenameFolderValue(e.target.value)}
                  className="h-[1.25rem] text-[0.75rem] py-0 px-[0.25rem]"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleRenameFolder(folder.id);
                    if (e.key === 'Escape') setRenameFolderId(null);
                  }}
                />
                <button onClick={() => handleRenameFolder(folder.id)}><Check className="h-[0.625rem] w-[0.625rem]" /></button>
                <button onClick={() => setRenameFolderId(null)}><X className="h-[0.625rem] w-[0.625rem]" /></button>
              </div>
            ) : (
              <span className="truncate">{folder.name}</span>
            )}
          </button>
          <span className="ml-auto text-[0.5625rem] shrink-0">{folder.chats.length}</span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className="opacity-0 group-hover:opacity-100 p-[0.125rem] rounded hover:bg-accent transition-opacity"
                onClick={(e) => e.stopPropagation()}
              >
                <MoreHorizontal className="h-[0.625rem] w-[0.625rem]" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-[10rem]">
              <DropdownMenuItem onClick={() => { setRenameFolderId(folder.id); setRenameFolderValue(folder.name); }}>
                <Pencil className="h-[0.75rem] w-[0.75rem] mr-[0.5rem]" /> Map hernoemen
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-destructive" onClick={() => setDeleteFolderId(folder.id)}>
                <Trash2 className="h-[0.75rem] w-[0.75rem] mr-[0.5rem]" /> Map verwijderen
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {folder.isExpanded && folder.chats.map((c) => {
          const full = sessions.find((s) => s.id === c.id);
          return full ? <DraggableSession key={c.id} session={full as ChatSession} /> : null;
        })}
        {folder.isExpanded && folder.chats.length === 0 && (
          <p className="text-[0.6875rem] text-muted-foreground px-[1.75rem] py-[0.5rem] italic">Sleep gesprekken hierheen</p>
        )}
      </div>
    );
  }

  function DraggableSession({ session }: { session: ChatSession }) {
    const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: session.id });
    return (
      <div
        ref={setNodeRef}
        style={transform ? { transform: `translate(${transform.x}px, ${transform.y}px)` } : undefined}
        className={cn(isDragging && 'opacity-50')}
        {...attributes}
        {...listeners}
      >
        <SessionItem session={session} />
      </div>
    );
  }

  function ChatContextMenu({ session }: { session: ChatSession }) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button className="opacity-0 group-hover:opacity-100 p-[0.25rem] rounded hover:bg-accent transition-opacity" onClick={(e) => e.stopPropagation()}>
            <MoreHorizontal className="h-[0.875rem] w-[0.875rem]" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-[12rem]">
          <DropdownMenuItem onClick={() => handleShare(session.id)}>
            <Share2 className="h-[0.875rem] w-[0.875rem] mr-[0.5rem]" /> Delen
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => { setRenameId(session.id); setRenameValue(session.title); }}>
            <Pencil className="h-[0.875rem] w-[0.875rem] mr-[0.5rem]" /> Hernoemen
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => handlePin(session.id)}>
            <Pin className="h-[0.875rem] w-[0.875rem] mr-[0.5rem]" /> {session.pinned ? 'Losmaken' : 'Vastmaken'}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => handleClone(session.id)}>
            <Copy className="h-[0.875rem] w-[0.875rem] mr-[0.5rem]" /> Kopiëren
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => openTagModal(session.id)}>
            <Tag className="h-[0.875rem] w-[0.875rem] mr-[0.5rem]" /> Labels
          </DropdownMenuItem>
          {folders.length > 0 && (
            <>
              <DropdownMenuSeparator />
              {folders.map((f) => (
                <DropdownMenuItem key={f.id} onClick={() => handleMoveToFolder(session.id, f.id)}>
                  <Folder className="h-[0.875rem] w-[0.875rem] mr-[0.5rem]" /> {f.name}
                </DropdownMenuItem>
              ))}
            </>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => handleArchive(session.id)}>
            <Archive className="h-[0.875rem] w-[0.875rem] mr-[0.5rem]" /> Archiveren
          </DropdownMenuItem>
          <DropdownMenuItem className="text-destructive" onClick={() => setDeleteId(session.id)}>
            <Trash2 className="h-[0.875rem] w-[0.875rem] mr-[0.5rem]" /> Verwijderen
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  function SessionItem({ session }: { session: ChatSession }) {
    const isRenaming = renameId === session.id;
    return (
      <div
        className={cn(
          'group flex items-center gap-[0.5rem] rounded-[var(--radius)] px-[0.75rem] py-[0.5rem] text-[0.875rem] transition-colors hover:bg-accent cursor-pointer',
          activeSessionId === session.id && 'bg-accent'
        )}
        onClick={() => { if (!isRenaming) { setActiveSession(session.id); router.push(`/chat/${session.id}`); } }}
      >
        {session.pinned && <BookmarkCheck className="h-[0.75rem] w-[0.75rem] text-primary shrink-0" />}
        <div className="flex-1 min-w-0">
          {isRenaming ? (
            <div className="flex items-center gap-[0.25rem]" onClick={(e) => e.stopPropagation()}>
              <Input
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                className="h-[1.5rem] text-[0.8125rem]"
                autoFocus
                onKeyDown={(e) => { if (e.key === 'Enter') handleRename(session.id); if (e.key === 'Escape') setRenameId(null); }}
              />
              <button onClick={() => handleRename(session.id)} className="p-[0.125rem]"><Check className="h-[0.75rem] w-[0.75rem]" /></button>
              <button onClick={() => setRenameId(null)} className="p-[0.125rem]"><X className="h-[0.75rem] w-[0.75rem]" /></button>
            </div>
          ) : (
            <>
              <span
                className="font-medium truncate block"
                onDoubleClick={(e) => { e.stopPropagation(); setRenameId(session.id); setRenameValue(session.title); }}
              >
                {session.title}
              </span>
              <div className="flex items-center gap-[0.375rem] flex-wrap mt-[0.125rem]">
                <span className="text-[0.6875rem] text-muted-foreground">{session.model.split('/').pop()}</span>
                {session.tags && session.tags.split(',').filter(Boolean).map((tag, i) => i < 2 ? (
                  <span key={tag} className={cn('text-[0.5625rem] px-[0.3125rem] py-0 rounded-full leading-[1.25rem]', getTagColor(tag))}>
                    {tag}
                  </span>
                ) : null)}
                {session.tags && session.tags.split(',').filter(Boolean).length > 2 && (
                  <span className="text-[0.5625rem] text-muted-foreground">
                    +{session.tags.split(',').filter(Boolean).length - 2}
                  </span>
                )}
              </div>
            </>
          )}
        </div>
        <ChatContextMenu session={session} />
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-3.5rem)]">
      {/* Sidebar */}
      <aside className="hidden md:flex w-[20rem] flex-col border-r bg-muted/30">
        {/* Nieuwe chat + acties */}
        <div className="flex items-center gap-[0.25rem] p-[0.75rem] border-b">
          <Button onClick={handleNewChat} className="flex-1 gap-[0.5rem]" size="sm">
            <MessageSquarePlus className="h-[0.875rem] w-[0.875rem]" /> Nieuw gesprek
          </Button>
          <Button variant="ghost" size="icon" className="h-[2rem] w-[2rem]" onClick={() => setNewFolderOpen(true)} title="Nieuwe map">
            <FolderPlus className="h-[0.875rem] w-[0.875rem]" />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-[2rem] w-[2rem]">
                <MoreHorizontal className="h-[0.875rem] w-[0.875rem]" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={openArchived}>
                <Archive className="h-[0.875rem] w-[0.875rem] mr-[0.5rem]" /> Gearchiveerd
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleExport}>
                <Download className="h-[0.875rem] w-[0.875rem] mr-[0.5rem]" /> Alles exporteren
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleImport}>
                <Upload className="h-[0.875rem] w-[0.875rem] mr-[0.5rem]" /> Importeren
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Zoeken */}
        <div className="px-[0.75rem] py-[0.5rem]">
          <div className="relative">
            <Search className="absolute left-[0.625rem] top-1/2 -translate-y-1/2 h-[0.875rem] w-[0.875rem] text-muted-foreground" />
            <Input
              placeholder="Zoek gesprekken..."
              className="pl-[2rem] h-[2rem] text-[0.8125rem]"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button className="absolute right-[0.5rem] top-1/2 -translate-y-1/2" onClick={() => setSearchQuery('')}>
                <X className="h-[0.75rem] w-[0.75rem] text-muted-foreground" />
              </button>
            )}
          </div>
        </div>

        {/* Labels filter */}
        {allTags.length > 0 && (
          <div className="flex flex-wrap gap-[0.25rem] px-[0.75rem] pb-[0.5rem]">
            {allTags.map((tag) => (
              <Badge
                key={tag}
                variant={selectedTag === tag ? 'default' : 'outline'}
                className="cursor-pointer text-[0.625rem] px-[0.375rem] py-0"
                onClick={() => setSelectedTag(selectedTag === tag ? null : tag)}
              >
                {tag}
              </Badge>
            ))}
          </div>
        )}

        <DndContext
          sensors={dndSensors}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
        <ScrollArea className="flex-1">
          <div className="flex flex-col gap-[0.125rem] p-[0.5rem]">
            {/* Skeleton loading */}
            {isLoading && (
              <div className="flex flex-col gap-[0.5rem] px-[0.75rem] py-[0.5rem]">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-[2.5rem] w-full rounded-[var(--radius)]" />
                ))}
              </div>
            )}

            {/* Vastgemaakte gesprekken */}
            {!isLoading && pinnedSessions.length > 0 && (
              <div className="mb-[0.5rem]">
                <p className="text-[0.625rem] font-semibold text-muted-foreground uppercase tracking-wider px-[0.75rem] mb-[0.25rem]">Vastgemaakt</p>
                {pinnedSessions.map((s) => <SessionItem key={s.id} session={s as ChatSession} />)}
              </div>
            )}

            {/* Mappen */}
            {!isLoading && folders.map((folder) => (
              <DroppableFolder key={folder.id} folder={folder} />
            ))}

            {/* Tijdgroepen */}
            {!isLoading && TIME_GROUP_ORDER.map((group) => {
              const items = timeGroups[group];
              if (!items?.length) return null;
              return (
                <div key={group} className="mb-[0.5rem]">
                  <p className="text-[0.625rem] font-semibold text-muted-foreground uppercase tracking-wider px-[0.75rem] mb-[0.25rem]">{group}</p>
                  {items.map((s) => <DraggableSession key={s.id} session={s as ChatSession} />)}
                </div>
              );
            })}

            {/* Lege staat */}
            {!isLoading && sessions.length === 0 && (
              <div className="flex flex-col items-center gap-[0.75rem] py-[2rem] px-[1rem] text-center">
                <MessageSquare className="h-[2rem] w-[2rem] text-muted-foreground" />
                <p className="text-[0.8125rem] text-muted-foreground">Nog geen gesprekken. Start een nieuw gesprek.</p>
              </div>
            )}

            {/* Meer laden sentinel */}
            {!isLoading && hasMore && (
              <div ref={sentinelRef} className="flex justify-center py-[0.75rem]">
                {isLoadingMore && <Loader2 className="h-[1rem] w-[1rem] animate-spin text-muted-foreground" />}
              </div>
            )}
          </div>
        </ScrollArea>
        <DragOverlay>
          {draggedSessionId && (() => {
            const s = sessions.find((s) => s.id === draggedSessionId);
            return s ? (
              <div className="flex items-center gap-[0.5rem] rounded-[var(--radius)] px-[0.75rem] py-[0.5rem] text-[0.875rem] bg-background border shadow-lg opacity-90 w-[18rem]">
                <Folder className="h-[0.75rem] w-[0.75rem] text-primary shrink-0" />
                <span className="font-medium truncate">{s.title}</span>
              </div>
            ) : null;
          })()}
        </DragOverlay>
        </DndContext>
      </aside>

      {/* Hoofd — lege staat */}
      <main className="flex-1 flex items-center justify-center">
        <div className="flex flex-col items-center gap-[1.5rem] text-center max-w-[24rem] px-[1rem]">
          <div className="rounded-full bg-muted p-[1.5rem]">
            <MessageSquare className="h-[2.5rem] w-[2.5rem] text-muted-foreground" />
          </div>
          <h2 className="text-[1.25rem] font-semibold">Start een gesprek</h2>
          <p className="text-[0.875rem] text-muted-foreground">Kies een gesprek uit de lijst of start een nieuw gesprek.</p>
          <Button onClick={handleNewChat} size="lg" className="gap-[0.5rem]">
            <MessageSquarePlus className="h-[1rem] w-[1rem]" /> Nieuw gesprek
          </Button>
        </div>
      </main>

      {/* Verwijder bevestiging */}
      <Dialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Gesprek verwijderen?</DialogTitle>
            <DialogDescription>Weet je het zeker? Dit gesprek wordt permanent verwijderd. Dit kan niet ongedaan worden gemaakt.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>Annuleren</Button>
            <Button variant="destructive" onClick={() => deleteId && handleDelete(deleteId)}>Verwijderen</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Labels beheren */}
      <Dialog open={!!tagModalId} onOpenChange={() => { setTagModalId(null); setTagInput(''); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Labels beheren</DialogTitle>
          </DialogHeader>

          {/* Huidige labels */}
          <div className="flex flex-wrap gap-[0.375rem] min-h-[2rem]">
            {chatTags.map((tag) => (
              <span key={tag} className={cn('inline-flex items-center gap-[0.25rem] text-[0.75rem] px-[0.5rem] py-[0.125rem] rounded-full font-medium', getTagColor(tag))}>
                {tag}
                <button onClick={() => removeTag(tag)} className="hover:opacity-70">
                  <X className="h-[0.625rem] w-[0.625rem]" />
                </button>
              </span>
            ))}
            {chatTags.length === 0 && <p className="text-[0.8125rem] text-muted-foreground self-center">Nog geen labels</p>}
          </div>

          {/* Input met autocomplete */}
          <div className="relative">
            <div className="flex gap-[0.5rem]">
              <Input
                placeholder="Label toevoegen..."
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') { addTag(); }
                  if (e.key === 'Escape') setTagInput('');
                }}
                className="h-[2.25rem]"
                autoComplete="off"
              />
              <Button size="sm" onClick={addTag} disabled={!tagInput.trim()}>Toevoegen</Button>
            </div>
            {/* Autocomplete dropdown */}
            {tagInput.trim() && (() => {
              const suggestions = allTags.filter(
                (t) => t.includes(tagInput.toLowerCase()) && !chatTags.includes(t)
              );
              return suggestions.length > 0 ? (
                <div className="absolute top-full mt-[0.25rem] left-0 right-[5.5rem] z-50 bg-popover border rounded-[var(--radius)] shadow-md overflow-hidden">
                  {suggestions.map((t) => (
                    <button
                      key={t}
                      className="w-full text-left px-[0.75rem] py-[0.5rem] text-[0.8125rem] hover:bg-accent flex items-center gap-[0.5rem]"
                      onMouseDown={(e) => { e.preventDefault(); setTagInput(t); }}
                    >
                      <span className={cn('rounded-full h-[0.5rem] w-[0.5rem] shrink-0', getTagColor(t).split(' ')[0])} />
                      {t}
                    </button>
                  ))}
                </div>
              ) : null;
            })()}
          </div>

          {/* Snel toevoegen — bestaande labels die dit gesprek nog niet heeft */}
          {!tagInput.trim() && (() => {
            const available = allTags.filter((t) => !chatTags.includes(t));
            return available.length > 0 ? (
              <div>
                <p className="text-[0.6875rem] font-medium text-muted-foreground uppercase tracking-wider mb-[0.375rem]">Snel toevoegen</p>
                <div className="flex flex-wrap gap-[0.375rem]">
                  {available.map((t) => (
                    <button
                      key={t}
                      onClick={() => { setTagInput(t); }}
                      className={cn('inline-flex items-center text-[0.75rem] px-[0.5rem] py-[0.125rem] rounded-full font-medium opacity-70 hover:opacity-100 transition-opacity', getTagColor(t))}
                    >
                      + {t}
                    </button>
                  ))}
                </div>
              </div>
            ) : null;
          })()}
        </DialogContent>
      </Dialog>

      {/* Gearchiveerde gesprekken */}
      <Dialog open={archivedOpen} onOpenChange={setArchivedOpen}>
        <DialogContent className="max-w-[28rem]">
          <DialogHeader>
            <DialogTitle>Gearchiveerde gesprekken</DialogTitle>
          </DialogHeader>
          <ScrollArea className="max-h-[20rem]">
            {archivedChats.length === 0 && <p className="text-[0.875rem] text-muted-foreground py-[2rem] text-center">Geen gearchiveerde gesprekken</p>}
            {archivedChats.map((c) => (
              <div key={c.id} className="flex items-center justify-between py-[0.5rem] border-b last:border-0">
                <span className="text-[0.875rem] truncate flex-1">{c.title}</span>
                <Button variant="ghost" size="sm" onClick={() => handleUnarchive(c.id)}>Herstellen</Button>
              </div>
            ))}
          </ScrollArea>
        </DialogContent>
      </Dialog>

      {/* Gedeeld gesprek */}
      <Dialog open={!!shareUrl} onOpenChange={() => setShareUrl(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Gesprek gedeeld!</DialogTitle>
            <DialogDescription>De link is gekopieerd naar je klembord.</DialogDescription>
          </DialogHeader>
          <Input value={shareUrl || ''} readOnly className="text-[0.8125rem]" />
          <DialogFooter>
            <Button onClick={() => { navigator.clipboard.writeText(shareUrl || ''); setShareUrl(null); }}>Kopiëren &amp; sluiten</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Nieuwe map */}
      <Dialog open={newFolderOpen} onOpenChange={setNewFolderOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nieuwe map aanmaken</DialogTitle>
          </DialogHeader>
          <Input
            placeholder="Mapnaam"
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') createFolder(); }}
            autoFocus
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewFolderOpen(false)}>Annuleren</Button>
            <Button onClick={createFolder}>Aanmaken</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Map verwijderen */}
      <Dialog open={!!deleteFolderId} onOpenChange={() => setDeleteFolderId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Map verwijderen?</DialogTitle>
            <DialogDescription>Weet je het zeker? De gesprekken in deze map worden teruggezet naar de hoofdlijst. De map zelf wordt permanent verwijderd.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteFolderId(null)}>Annuleren</Button>
            <Button variant="destructive" onClick={() => deleteFolderId && handleDeleteFolder(deleteFolderId)}>Verwijderen</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
