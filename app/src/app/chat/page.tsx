'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  MessageSquarePlus, MessageSquare, Search, Pin, Archive, MoreHorizontal,
  Pencil, Trash2, Copy, Share2, FolderPlus, Folder, Tag, X, Check,
  ChevronDown, ChevronRight, Download, Upload, BookmarkCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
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

function getTimeGroup(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return 'Last 7 Days';
  if (diffDays < 30) return 'Last 30 Days';
  return 'Older';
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

export default function ChatPage() {
  const router = useRouter();
  const { sessions, activeSessionId, setSessions, setActiveSession, addSession, removeSession } = useChatStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<ChatSession[] | null>(null);
  const [folders, setFolders] = useState<ChatFolderType[]>([]);
  const [allTags, setAllTags] = useState<string[]>([]);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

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

  const searchTimeout = useRef<NodeJS.Timeout>(undefined);

  const fetchSessions = useCallback(async () => {
    const res = await fetch('/api/chat');
    if (res.ok) {
      const data = await res.json();
      setSessions(data.sessions);
    }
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
    fetchSessions();
    fetchFolders();
    fetchTags();
  }, [fetchSessions, fetchFolders, fetchTags]);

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
      body: JSON.stringify({ title: 'New conversation' }),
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
    fetchSessions();
  }

  async function handlePin(id: string) {
    await fetch(`/api/chat/${id}/pin`, { method: 'POST' });
    fetchSessions();
  }

  async function handleArchive(id: string) {
    await fetch(`/api/chat/${id}/archive`, { method: 'POST' });
    removeSession(id);
    fetchSessions();
  }

  async function handleClone(id: string) {
    const res = await fetch(`/api/chat/${id}/clone`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    if (res.ok) fetchSessions();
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
    fetchSessions();
    fetchFolders();
  }

  async function handleUnarchive(id: string) {
    await fetch(`/api/chat/${id}/archive`, { method: 'POST' });
    setArchivedChats((prev) => prev.filter((c) => c.id !== id));
    fetchSessions();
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

  async function handleExport() {
    const res = await fetch('/api/chat/export');
    if (res.ok) {
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `solarif-chats-${Date.now()}.json`; a.click();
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
      fetchSessions();
    };
    input.click();
  }

  const pinnedSessions = sessions.filter((s) => s.pinned && !s.archived);
  const displaySessions = searchResults || sessions;
  const filteredSessions = selectedTag
    ? displaySessions.filter((s) => s.tags?.includes(selectedTag))
    : displaySessions;
  const timeGroups = groupByTime(filteredSessions as ChatSession[]);
  const timeGroupOrder = ['Today', 'Yesterday', 'Last 7 Days', 'Last 30 Days', 'Older'];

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
            <Share2 className="h-[0.875rem] w-[0.875rem] mr-[0.5rem]" /> Share
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => { setRenameId(session.id); setRenameValue(session.title); }}>
            <Pencil className="h-[0.875rem] w-[0.875rem] mr-[0.5rem]" /> Rename
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => handlePin(session.id)}>
            <Pin className="h-[0.875rem] w-[0.875rem] mr-[0.5rem]" /> {session.pinned ? 'Unpin' : 'Pin'}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => handleClone(session.id)}>
            <Copy className="h-[0.875rem] w-[0.875rem] mr-[0.5rem]" /> Clone
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => openTagModal(session.id)}>
            <Tag className="h-[0.875rem] w-[0.875rem] mr-[0.5rem]" /> Tags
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
            <Archive className="h-[0.875rem] w-[0.875rem] mr-[0.5rem]" /> Archive
          </DropdownMenuItem>
          <DropdownMenuItem className="text-destructive" onClick={() => setDeleteId(session.id)}>
            <Trash2 className="h-[0.875rem] w-[0.875rem] mr-[0.5rem]" /> Delete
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
        onClick={() => { setActiveSession(session.id); router.push(`/chat/${session.id}`); }}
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
              <span className="font-medium truncate block">{session.title}</span>
              <span className="text-[0.6875rem] text-muted-foreground">{session.model.split('/').pop()}</span>
            </>
          )}
        </div>
        <ChatContextMenu session={session} />
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-3.5rem)]">
      {/* Enhanced Sidebar */}
      <aside className="hidden md:flex w-[20rem] flex-col border-r bg-muted/30">
        {/* New Chat + Actions */}
        <div className="flex items-center gap-[0.25rem] p-[0.75rem] border-b">
          <Button onClick={handleNewChat} className="flex-1 gap-[0.5rem]" size="sm">
            <MessageSquarePlus className="h-[0.875rem] w-[0.875rem]" /> New Chat
          </Button>
          <Button variant="ghost" size="icon" className="h-[2rem] w-[2rem]" onClick={() => setNewFolderOpen(true)}>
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
                <Archive className="h-[0.875rem] w-[0.875rem] mr-[0.5rem]" /> Archived Chats
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleExport}>
                <Download className="h-[0.875rem] w-[0.875rem] mr-[0.5rem]" /> Export All
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleImport}>
                <Upload className="h-[0.875rem] w-[0.875rem] mr-[0.5rem]" /> Import Chats
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Search */}
        <div className="px-[0.75rem] py-[0.5rem]">
          <div className="relative">
            <Search className="absolute left-[0.625rem] top-1/2 -translate-y-1/2 h-[0.875rem] w-[0.875rem] text-muted-foreground" />
            <Input
              placeholder="Search conversations..."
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

        {/* Tags filter */}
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

        <ScrollArea className="flex-1">
          <div className="flex flex-col gap-[0.125rem] p-[0.5rem]">
            {/* Pinned Section */}
            {pinnedSessions.length > 0 && (
              <div className="mb-[0.5rem]">
                <p className="text-[0.625rem] font-semibold text-muted-foreground uppercase tracking-wider px-[0.75rem] mb-[0.25rem]">Pinned</p>
                {pinnedSessions.map((s) => <SessionItem key={s.id} session={s as ChatSession} />)}
              </div>
            )}

            {/* Folders */}
            {folders.map((folder) => (
              <div key={folder.id} className="mb-[0.25rem]">
                <button
                  className="flex items-center gap-[0.375rem] px-[0.75rem] py-[0.25rem] text-[0.6875rem] font-semibold text-muted-foreground uppercase tracking-wider w-full hover:text-foreground transition-colors"
                  onClick={() => {
                    fetch(`/api/chat/folders/${folder.id}`, {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ isExpanded: !folder.isExpanded }),
                    }).then(() => fetchFolders());
                  }}
                >
                  {folder.isExpanded ? <ChevronDown className="h-[0.625rem] w-[0.625rem]" /> : <ChevronRight className="h-[0.625rem] w-[0.625rem]" />}
                  <Folder className="h-[0.625rem] w-[0.625rem]" />
                  {folder.name}
                  <span className="ml-auto text-[0.5625rem]">{folder.chats.length}</span>
                </button>
                {folder.isExpanded && folder.chats.map((c) => {
                  const full = sessions.find((s) => s.id === c.id);
                  return full ? <SessionItem key={c.id} session={full as ChatSession} /> : null;
                })}
              </div>
            ))}

            {/* Time-grouped sessions */}
            {timeGroupOrder.map((group) => {
              const items = timeGroups[group];
              if (!items?.length) return null;
              return (
                <div key={group} className="mb-[0.5rem]">
                  <p className="text-[0.625rem] font-semibold text-muted-foreground uppercase tracking-wider px-[0.75rem] mb-[0.25rem]">{group}</p>
                  {items.map((s) => <SessionItem key={s.id} session={s} />)}
                </div>
              );
            })}

            {sessions.length === 0 && (
              <p className="text-[0.8125rem] text-muted-foreground text-center py-[2rem]">No conversations yet</p>
            )}
          </div>
        </ScrollArea>
      </aside>

      {/* Main empty state */}
      <main className="flex-1 flex items-center justify-center">
        <div className="flex flex-col items-center gap-[1.5rem] text-center max-w-[24rem] px-[1rem]">
          <div className="rounded-full bg-muted p-[1.5rem]">
            <MessageSquare className="h-[2.5rem] w-[2.5rem] text-muted-foreground" />
          </div>
          <h2 className="text-[1.25rem] font-semibold">Start a new conversation</h2>
          <p className="text-[0.875rem] text-muted-foreground">Select a conversation from the sidebar or create a new one.</p>
          <Button onClick={handleNewChat} size="lg" className="gap-[0.5rem]">
            <MessageSquarePlus className="h-[1rem] w-[1rem]" /> New Chat
          </Button>
        </div>
      </main>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete conversation?</DialogTitle>
            <DialogDescription>This action cannot be undone. The entire conversation and all messages will be permanently deleted.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteId(null)}>Cancel</Button>
            <Button variant="destructive" onClick={() => deleteId && handleDelete(deleteId)}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rename Dialog */}
      {/* Handled inline in SessionItem */}

      {/* Tag Modal */}
      <Dialog open={!!tagModalId} onOpenChange={() => setTagModalId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Manage Tags</DialogTitle>
          </DialogHeader>
          <div className="flex flex-wrap gap-[0.375rem] mb-[0.75rem]">
            {chatTags.map((tag) => (
              <Badge key={tag} variant="secondary" className="gap-[0.25rem]">
                {tag}
                <button onClick={() => removeTag(tag)}><X className="h-[0.625rem] w-[0.625rem]" /></button>
              </Badge>
            ))}
            {chatTags.length === 0 && <p className="text-[0.8125rem] text-muted-foreground">No tags yet</p>}
          </div>
          <div className="flex gap-[0.5rem]">
            <Input
              placeholder="Add tag..."
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') addTag(); }}
              className="h-[2.25rem]"
            />
            <Button size="sm" onClick={addTag}>Add</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Archived Chats Modal */}
      <Dialog open={archivedOpen} onOpenChange={setArchivedOpen}>
        <DialogContent className="max-w-[28rem]">
          <DialogHeader>
            <DialogTitle>Archived Conversations</DialogTitle>
          </DialogHeader>
          <ScrollArea className="max-h-[20rem]">
            {archivedChats.length === 0 && <p className="text-[0.875rem] text-muted-foreground py-[2rem] text-center">No archived conversations</p>}
            {archivedChats.map((c) => (
              <div key={c.id} className="flex items-center justify-between py-[0.5rem] border-b last:border-0">
                <span className="text-[0.875rem] truncate flex-1">{c.title}</span>
                <Button variant="ghost" size="sm" onClick={() => handleUnarchive(c.id)}>Unarchive</Button>
              </div>
            ))}
          </ScrollArea>
        </DialogContent>
      </Dialog>

      {/* Share URL Toast */}
      <Dialog open={!!shareUrl} onOpenChange={() => setShareUrl(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Chat Shared!</DialogTitle>
            <DialogDescription>The share link has been copied to your clipboard.</DialogDescription>
          </DialogHeader>
          <Input value={shareUrl || ''} readOnly className="text-[0.8125rem]" />
          <DialogFooter>
            <Button onClick={() => { navigator.clipboard.writeText(shareUrl || ''); setShareUrl(null); }}>Copy & Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New Folder Dialog */}
      <Dialog open={newFolderOpen} onOpenChange={setNewFolderOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Folder</DialogTitle>
          </DialogHeader>
          <Input
            placeholder="Folder name"
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') createFolder(); }}
            autoFocus
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewFolderOpen(false)}>Cancel</Button>
            <Button onClick={createFolder}>Create</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
