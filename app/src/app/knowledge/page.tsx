'use client';

import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
} from 'react';
import {
  ChevronRight,
  ChevronDown,
  FileText,
  FolderOpen,
  FolderClosed,
  Plus,
  MoreHorizontal,
  Search,
  Trash2,
  Pencil,
  FolderPlus,
  FilePlus,
  X,
  BookOpen,
  Tag,
  Clock,
  Eye,
  RotateCcw,
  AlignLeft,
  ArrowLeft,
  Bot,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface FileNode {
  id: string;
  name: string;
  path: string;
  type: 'FOLDER' | 'FILE';
  parentId: string | null;
  tags: string[];
  children: FileNode[];
  createdAt: string;
  updatedAt: string;
}

interface Document {
  id: string;
  name: string;
  path: string;
  content: string | null;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

interface DocumentVersion {
  id: string;
  version: number;
  content: string;
  name: string;
  tags: string;
  source: string;
  changeNote: string | null;
  createdAt: string;
  editedBy: { id: string; name: string | null; email: string };
}

interface SearchResult {
  id: string;
  name: string;
  path: string;
  tags: string;
  updatedAt: string;
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function filterTree(nodes: FileNode[], query: string): FileNode[] {
  if (!query.trim()) return nodes;
  const q = query.toLowerCase();

  return nodes.reduce<FileNode[]>((acc, node) => {
    const childMatches = filterTree(node.children, query);
    const nameMatches = node.name.toLowerCase().includes(q);

    if (nameMatches || childMatches.length > 0) {
      acc.push({ ...node, children: childMatches });
    }
    return acc;
  }, []);
}

function formatRelativeTime(dateStr: string): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diffSec = Math.floor((now - then) / 1000);
  if (diffSec < 60) return 'just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

/* ------------------------------------------------------------------ */
/*  FileTreeItem — recursive component                                 */
/* ------------------------------------------------------------------ */

function FileTreeItem({
  node,
  depth,
  selectedId,
  expandedIds,
  onSelect,
  onToggle,
  onContextAction,
}: {
  node: FileNode;
  depth: number;
  selectedId: string | null;
  expandedIds: Set<string>;
  onSelect: (node: FileNode) => void;
  onToggle: (id: string) => void;
  onContextAction: (
    action: 'new-folder' | 'new-file' | 'rename' | 'delete',
    node: FileNode
  ) => void;
}) {
  const isFolder = node.type === 'FOLDER';
  const isExpanded = expandedIds.has(node.id);
  const isSelected = node.id === selectedId;

  return (
    <div>
      <div
        className={`group flex items-center gap-[0.25rem] rounded-[var(--radius)] cursor-pointer select-none
          py-[0.25rem] pr-[0.25rem] hover:bg-accent/50 transition-colors
          ${isSelected ? 'bg-accent text-accent-foreground' : ''}`}
        style={{ paddingLeft: `${depth * 1}rem` }}
        onClick={() => {
          if (isFolder) {
            onToggle(node.id);
          } else {
            onSelect(node);
          }
        }}
      >
        {/* Expand / collapse chevron */}
        {isFolder ? (
          <button
            className="shrink-0 p-[0.125rem] rounded-sm hover:bg-accent"
            onClick={(e) => {
              e.stopPropagation();
              onToggle(node.id);
            }}
          >
            {isExpanded ? (
              <ChevronDown className="h-[0.875rem] w-[0.875rem] text-muted-foreground" />
            ) : (
              <ChevronRight className="h-[0.875rem] w-[0.875rem] text-muted-foreground" />
            )}
          </button>
        ) : (
          <span className="w-[1.125rem] shrink-0" />
        )}

        {/* Icon */}
        {isFolder ? (
          isExpanded ? (
            <FolderOpen className="h-[1rem] w-[1rem] shrink-0 text-blue-500" />
          ) : (
            <FolderClosed className="h-[1rem] w-[1rem] shrink-0 text-blue-500" />
          )
        ) : (
          <FileText className="h-[1rem] w-[1rem] shrink-0 text-muted-foreground" />
        )}

        {/* Name */}
        <span className="flex-1 truncate text-[0.8125rem] ml-[0.25rem]">
          {node.name}
        </span>

        {/* Context menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className="shrink-0 p-[0.25rem] rounded-sm opacity-0 group-hover:opacity-100 hover:bg-accent transition-opacity"
              onClick={(e) => e.stopPropagation()}
            >
              <MoreHorizontal className="h-[0.875rem] w-[0.875rem] text-muted-foreground" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-[10rem]">
            {isFolder && (
              <>
                <DropdownMenuItem
                  onClick={() => onContextAction('new-folder', node)}
                >
                  <FolderPlus className="mr-[0.5rem] h-[0.875rem] w-[0.875rem]" />
                  New Folder
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => onContextAction('new-file', node)}
                >
                  <FilePlus className="mr-[0.5rem] h-[0.875rem] w-[0.875rem]" />
                  New Document
                </DropdownMenuItem>
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuItem
              onClick={() => onContextAction('rename', node)}
            >
              <Pencil className="mr-[0.5rem] h-[0.875rem] w-[0.875rem]" />
              Rename
            </DropdownMenuItem>
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onClick={() => onContextAction('delete', node)}
            >
              <Trash2 className="mr-[0.5rem] h-[0.875rem] w-[0.875rem]" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Children */}
      {isFolder && isExpanded && node.children.length > 0 && (
        <div>
          {node.children.map((child) => (
            <FileTreeItem
              key={child.id}
              node={child}
              depth={depth + 1}
              selectedId={selectedId}
              expandedIds={expandedIds}
              onSelect={onSelect}
              onToggle={onToggle}
              onContextAction={onContextAction}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  KnowledgePage — main component                                     */
/* ------------------------------------------------------------------ */

export default function KnowledgePage() {
  /* ---- State ---- */
  const [tree, setTree] = useState<FileNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showMobileEditor, setShowMobileEditor] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isContentSearch, setIsContentSearch] = useState(false);
  const [contentSearchResults, setContentSearchResults] = useState<SearchResult[]>([]);
  const [contentSearchLoading, setContentSearchLoading] = useState(false);

  // Document editor state
  const [doc, setDoc] = useState<Document | null>(null);
  const [docTitle, setDocTitle] = useState('');
  const [docContent, setDocContent] = useState('');
  const [docTags, setDocTags] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [tagInput, setTagInput] = useState('');

  // Version history state
  const [showHistory, setShowHistory] = useState(false);
  const [versions, setVersions] = useState<DocumentVersion[]>([]);
  const [loadingVersions, setLoadingVersions] = useState(false);
  const [previewVersion, setPreviewVersion] = useState<DocumentVersion | null>(null);

  // Agent usage sidebar state
  const [agentUsage, setAgentUsage] = useState<Array<{
    file: { id: string; name: string; category: string | null; abstract: string | null };
    lastUsedAt: string;
    usageCount: number;
    usedByAgents: string[];
  }>>([]);

  // Dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<
    'new-folder' | 'new-file' | 'rename' | 'delete'
  >('new-file');
  const [dialogTarget, setDialogTarget] = useState<FileNode | null>(null);
  const [dialogValue, setDialogValue] = useState('');

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const contentSearchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* ---- Fetch file tree ---- */
  const fetchTree = useCallback(async () => {
    try {
      const res = await fetch('/api/knowledge/files');
      if (res.ok) {
        const data = await res.json();
        // Convert tags from comma-separated string to array recursively
        const fixTags = (nodes: FileNode[]): FileNode[] =>
          nodes.map(n => ({
            ...n,
            tags: typeof (n.tags as unknown) === 'string'
              ? (n.tags as unknown as string).split(',').filter(Boolean)
              : (n.tags ?? []),
            children: fixTags(n.children || []),
          }));
        setTree(fixTags(data));
      }
    } catch (err) {
      console.error('Failed to fetch file tree:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTree();
    // Fetch agent usage for sidebar
    fetch('/api/knowledge/agent-usage?limit=5')
      .then(r => r.ok ? r.json() : [])
      .then(setAgentUsage)
      .catch(() => {});
  }, [fetchTree]);

  /* ---- Fetch document content ---- */
  const fetchDocument = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/knowledge/documents?id=${id}`);
      if (res.ok) {
        const data: Document = await res.json();
        setDoc(data);
        setDocTitle(data.name);
        setDocContent(data.content ?? '');
        // Tags come as comma-separated string from API, convert to array
        const rawTags = data.tags as unknown;
        const tags = typeof rawTags === 'string'
          ? rawTags.split(',').filter(Boolean)
          : Array.isArray(rawTags) ? rawTags : [];
        setDocTags(tags);
        // Reset history state when switching documents
        setShowHistory(false);
        setVersions([]);
        setPreviewVersion(null);
      }
    } catch (err) {
      console.error('Failed to fetch document:', err);
    }
  }, []);

  /* ---- Fetch version history ---- */
  const fetchVersions = useCallback(async (id: string) => {
    setLoadingVersions(true);
    try {
      const res = await fetch(`/api/knowledge/documents/${id}/versions`);
      if (res.ok) {
        const data: DocumentVersion[] = await res.json();
        setVersions(data);
      }
    } catch (err) {
      console.error('Failed to fetch versions:', err);
    } finally {
      setLoadingVersions(false);
    }
  }, []);

  const handleToggleHistory = useCallback(() => {
    setShowHistory(prev => {
      const next = !prev;
      if (next && doc && versions.length === 0) {
        fetchVersions(doc.id);
      }
      if (!next) {
        setPreviewVersion(null);
      }
      return next;
    });
  }, [doc, versions.length, fetchVersions]);

  /* ---- Restore a previous version ---- */
  const handleRestoreVersion = useCallback(async (version: DocumentVersion) => {
    if (!doc) return;
    setSaving(true);
    try {
      await fetch('/api/knowledge/documents', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: doc.id,
          content: version.content,
          name: version.name,
          tags: version.tags,
        }),
      });
      setDocContent(version.content);
      setDocTitle(version.name);
      const restoredTags = version.tags
        ? version.tags.split(',').filter(Boolean)
        : [];
      setDocTags(restoredTags);
      setPreviewVersion(null);
      setShowHistory(false);
      // Refresh version list after restore
      fetchVersions(doc.id);
    } catch (err) {
      console.error('Failed to restore version:', err);
    } finally {
      setSaving(false);
    }
  }, [doc, fetchVersions]);

  /* ---- Auto-save with debounce ---- */
  const saveDocument = useCallback(
    async (id: string, title: string, content: string, tags: string[]) => {
      setSaving(true);
      try {
        await fetch('/api/knowledge/documents', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, name: title, content, tags: tags.join(',') }),
        });
      } catch (err) {
        console.error('Failed to save document:', err);
      } finally {
        setSaving(false);
      }
    },
    []
  );

  const debouncedSave = useCallback(
    (id: string, title: string, content: string, tags: string[]) => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        saveDocument(id, title, content, tags);
      }, 1500);
    },
    [saveDocument]
  );

  // Trigger auto-save when editor values change
  useEffect(() => {
    if (!doc) return;
    debouncedSave(doc.id, docTitle, docContent, docTags);
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [docTitle, docContent, docTags, doc, debouncedSave]);

  /* ---- Content search with debounce ---- */
  const doContentSearch = useCallback(async (query: string) => {
    if (!query.trim()) {
      setContentSearchResults([]);
      return;
    }
    setContentSearchLoading(true);
    try {
      const res = await fetch(`/api/knowledge/search?q=${encodeURIComponent(query)}`);
      if (res.ok) {
        const data: SearchResult[] = await res.json();
        setContentSearchResults(data);
      }
    } catch (err) {
      console.error('Content search error:', err);
    } finally {
      setContentSearchLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isContentSearch) return;
    if (contentSearchTimerRef.current) clearTimeout(contentSearchTimerRef.current);
    contentSearchTimerRef.current = setTimeout(() => {
      doContentSearch(searchQuery);
    }, 300);
    return () => {
      if (contentSearchTimerRef.current) clearTimeout(contentSearchTimerRef.current);
    };
  }, [searchQuery, isContentSearch, doContentSearch]);

  /* ---- Tree interactions ---- */
  const handleToggle = useCallback((id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleSelect = useCallback(
    (node: FileNode) => {
      if (node.type === 'FILE') {
        setSelectedId(node.id);
        fetchDocument(node.id);
        setShowMobileEditor(true);
        // Switch back to tree mode when a file is selected
        setIsContentSearch(false);
        setSearchQuery('');
        setContentSearchResults([]);
      }
    },
    [fetchDocument]
  );

  /* ---- Context actions ---- */
  const handleContextAction = useCallback(
    (
      action: 'new-folder' | 'new-file' | 'rename' | 'delete',
      node: FileNode
    ) => {
      setDialogTarget(node);
      setDialogMode(action);
      setDialogValue(action === 'rename' ? node.name : '');
      setDialogOpen(true);
    },
    []
  );

  const handleDialogConfirm = useCallback(async () => {
    if (!dialogTarget && dialogMode !== 'new-folder' && dialogMode !== 'new-file')
      return;

    try {
      switch (dialogMode) {
        case 'new-folder':
        case 'new-file': {
          if (!dialogValue.trim()) return;
          await fetch('/api/knowledge/files', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: dialogValue.trim(),
              type: dialogMode === 'new-folder' ? 'FOLDER' : 'FILE',
              parentId: dialogTarget?.id ?? null,
            }),
          });
          // Expand parent so the new item is visible
          if (dialogTarget) {
            setExpandedIds((prev) => new Set(prev).add(dialogTarget.id));
          }
          break;
        }
        case 'rename': {
          if (!dialogValue.trim() || !dialogTarget) return;
          await fetch('/api/knowledge/files', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              id: dialogTarget.id,
              name: dialogValue.trim(),
            }),
          });
          // If renaming the currently open doc, update local title
          if (dialogTarget.id === selectedId) {
            setDocTitle(dialogValue.trim());
          }
          break;
        }
        case 'delete': {
          if (!dialogTarget) return;
          await fetch(`/api/knowledge/files?id=${dialogTarget.id}`, {
            method: 'DELETE',
          });
          // If the deleted item was selected, clear the editor
          if (dialogTarget.id === selectedId) {
            setSelectedId(null);
            setDoc(null);
          }
          break;
        }
      }
    } catch (err) {
      console.error('Dialog action failed:', err);
    } finally {
      setDialogOpen(false);
      fetchTree();
    }
  }, [dialogMode, dialogTarget, dialogValue, selectedId, fetchTree]);

  /* ---- Create at root ---- */
  const handleRootCreate = useCallback(
    (type: 'FOLDER' | 'FILE') => {
      setDialogTarget(null);
      setDialogMode(type === 'FOLDER' ? 'new-folder' : 'new-file');
      setDialogValue('');
      setDialogOpen(true);
    },
    []
  );

  /* ---- Add tag ---- */
  const handleAddTag = useCallback(() => {
    const tag = tagInput.trim();
    if (!tag || docTags.includes(tag)) return;
    setDocTags((prev) => [...prev, tag]);
    setTagInput('');
  }, [tagInput, docTags]);

  const handleRemoveTag = useCallback((tag: string) => {
    setDocTags((prev) => prev.filter((t) => t !== tag));
  }, []);

  /* ---- Filtered tree ---- */
  const filteredTree = useMemo(
    () => filterTree(tree, searchQuery),
    [tree, searchQuery]
  );

  /* ---- Dialog labels ---- */
  const dialogLabels = {
    'new-folder': { title: 'New Folder', description: 'Enter a name for the new folder.' },
    'new-file': { title: 'New Document', description: 'Enter a name for the new document.' },
    rename: { title: 'Rename', description: `Rename "${dialogTarget?.name ?? ''}".` },
    delete: {
      title: 'Delete',
      description: `Are you sure you want to delete "${dialogTarget?.name ?? ''}"? This action cannot be undone.`,
    },
  };

  /* ---------------------------------------------------------------- */
  /*  Render                                                           */
  /* ---------------------------------------------------------------- */

  return (
    <div className="flex h-full">
      {/* ==================== Left Panel — File Tree ==================== */}
      <aside className={cn(
        "flex shrink-0 flex-col border-r bg-muted/30",
        showMobileEditor ? "hidden md:flex md:w-[18rem]" : "w-full md:w-[18rem]"
      )}>
        {/* Header */}
        <div className="flex items-center justify-between border-b px-[0.75rem] py-[0.75rem]">
          <h2 className="text-[0.875rem] font-semibold">Knowledge Base</h2>
          <div className="flex gap-[0.25rem]">
            <Button
              variant="ghost"
              size="icon"
              className="h-[1.75rem] w-[1.75rem]"
              title="New Folder"
              onClick={() => handleRootCreate('FOLDER')}
            >
              <FolderPlus className="h-[0.875rem] w-[0.875rem]" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-[1.75rem] w-[1.75rem]"
              title="New Document"
              onClick={() => handleRootCreate('FILE')}
            >
              <FilePlus className="h-[0.875rem] w-[0.875rem]" />
            </Button>
          </div>
        </div>

        {/* Search */}
        <div className="px-[0.75rem] py-[0.5rem] space-y-[0.375rem]">
          <div className="relative">
            <Search className="absolute left-[0.5rem] top-1/2 h-[0.875rem] w-[0.875rem] -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isContentSearch ? 'Search content...' : 'Search files...'}
              className="h-[2rem] pl-[2rem] pr-[2rem] text-[0.8125rem]"
            />
            {searchQuery && (
              <button
                className="absolute right-[0.5rem] top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                onClick={() => {
                  setSearchQuery('');
                  setContentSearchResults([]);
                }}
              >
                <X className="h-[0.75rem] w-[0.75rem]" />
              </button>
            )}
          </div>
          {/* Search mode toggle */}
          <div className="flex gap-[0.25rem]">
            <button
              onClick={() => { setIsContentSearch(false); setContentSearchResults([]); }}
              className={`flex items-center gap-[0.25rem] rounded-[0.25rem] px-[0.5rem] py-[0.125rem] text-[0.6875rem] transition-colors
                ${!isContentSearch ? 'bg-accent text-accent-foreground' : 'text-muted-foreground hover:text-foreground'}`}
            >
              <FolderClosed className="h-[0.625rem] w-[0.625rem]" />
              Files
            </button>
            <button
              onClick={() => setIsContentSearch(true)}
              className={`flex items-center gap-[0.25rem] rounded-[0.25rem] px-[0.5rem] py-[0.125rem] text-[0.6875rem] transition-colors
                ${isContentSearch ? 'bg-accent text-accent-foreground' : 'text-muted-foreground hover:text-foreground'}`}
            >
              <AlignLeft className="h-[0.625rem] w-[0.625rem]" />
              Content
            </button>
          </div>
        </div>

        {/* Tree or content search results */}
        <ScrollArea className="flex-1">
          <div className="px-[0.5rem] py-[0.25rem]">
            {isContentSearch ? (
              /* Content search results */
              contentSearchLoading ? (
                <p className="px-[0.75rem] py-[2rem] text-center text-[0.8125rem] text-muted-foreground">
                  Searching...
                </p>
              ) : contentSearchResults.length === 0 ? (
                <div className="flex flex-col items-center gap-[0.5rem] px-[0.75rem] py-[2rem] text-center">
                  <Search className="h-[2rem] w-[2rem] text-muted-foreground/50" />
                  <p className="text-[0.8125rem] text-muted-foreground">
                    {searchQuery
                      ? 'No matching documents.'
                      : 'Type to search document content.'}
                  </p>
                </div>
              ) : (
                contentSearchResults.map((result) => (
                  <button
                    key={result.id}
                    className={`w-full flex flex-col gap-[0.125rem] rounded-[var(--radius)] px-[0.5rem] py-[0.375rem] text-left hover:bg-accent/50 transition-colors
                      ${selectedId === result.id ? 'bg-accent text-accent-foreground' : ''}`}
                    onClick={() => {
                      setSelectedId(result.id);
                      fetchDocument(result.id);
                      setShowMobileEditor(true);
                    }}
                  >
                    <div className="flex items-center gap-[0.375rem]">
                      <FileText className="h-[0.875rem] w-[0.875rem] shrink-0 text-muted-foreground" />
                      <span className="truncate text-[0.8125rem] font-medium">{result.name}</span>
                    </div>
                    <span className="text-[0.6875rem] text-muted-foreground truncate pl-[1.25rem]">
                      {result.path}
                    </span>
                  </button>
                ))
              )
            ) : (
              /* File tree */
              loading ? (
                <p className="px-[0.75rem] py-[2rem] text-center text-[0.8125rem] text-muted-foreground">
                  Loading...
                </p>
              ) : filteredTree.length === 0 ? (
                <div className="flex flex-col items-center gap-[0.5rem] px-[0.75rem] py-[2rem] text-center">
                  <FolderOpen className="h-[2rem] w-[2rem] text-muted-foreground/50" />
                  <p className="text-[0.8125rem] text-muted-foreground">
                    {searchQuery
                      ? 'No matching files found.'
                      : 'No files yet. Create one to get started.'}
                  </p>
                </div>
              ) : (
                filteredTree.map((node) => (
                  <FileTreeItem
                    key={node.id}
                    node={node}
                    depth={0}
                    selectedId={selectedId}
                    expandedIds={expandedIds}
                    onSelect={handleSelect}
                    onToggle={handleToggle}
                    onContextAction={handleContextAction}
                  />
                ))
              )
            )}
          </div>
        </ScrollArea>

        {/* ---- Laatst gebruikt door agents ---- */}
        {agentUsage.length > 0 && (
          <div className="border-t shrink-0">
            <div className="flex items-center gap-[0.375rem] px-[0.75rem] py-[0.5rem]">
              <Bot className="h-[0.75rem] w-[0.75rem] text-muted-foreground" />
              <span className="text-[0.6875rem] font-semibold text-muted-foreground uppercase tracking-wide">
                Gebruikt door agents
              </span>
            </div>
            <div className="flex flex-col gap-[0.125rem] px-[0.5rem] pb-[0.5rem]">
              {agentUsage.map(({ file, lastUsedAt, usedByAgents }) => (
                <button
                  key={file.id}
                  className={`w-full flex items-start gap-[0.375rem] rounded-[var(--radius)] px-[0.5rem] py-[0.375rem] text-left hover:bg-accent/50 transition-colors ${
                    selectedId === file.id ? 'bg-accent text-accent-foreground' : ''
                  }`}
                  onClick={() => {
                    setSelectedId(file.id);
                    fetchDocument(file.id);
                    setShowMobileEditor(true);
                  }}
                >
                  <Bot className="h-[0.75rem] w-[0.75rem] shrink-0 text-muted-foreground mt-[0.125rem]" />
                  <div className="flex-1 min-w-0">
                    <p className="text-[0.75rem] truncate">{file.name}</p>
                    <p className="text-[0.625rem] text-muted-foreground truncate">
                      {usedByAgents[0] || 'Agent'} · {formatRelativeTime(lastUsedAt)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </aside>

      {/* ==================== Right Area — Editor + History ==================== */}
      <div className={cn("flex flex-1 overflow-hidden", !showMobileEditor && "hidden md:flex")}>
        {/* ---- Document Editor ---- */}
        <main className="flex flex-1 flex-col overflow-hidden">
          {doc && selectedId ? (
            <>
              {/* Title bar */}
              <div className="flex items-center gap-[0.75rem] border-b px-[1.5rem] py-[0.75rem]">
                <Button
                  variant="ghost"
                  size="icon"
                  className="md:hidden h-[2rem] w-[2rem] shrink-0"
                  onClick={() => setShowMobileEditor(false)}
                >
                  <ArrowLeft className="h-[1rem] w-[1rem]" />
                </Button>
                <div className="flex-1">
                  <Input
                    value={previewVersion ? previewVersion.name : docTitle}
                    onChange={(e) => !previewVersion && setDocTitle(e.target.value)}
                    readOnly={!!previewVersion}
                    className="h-auto border-none bg-transparent p-0 text-[1.25rem] font-semibold shadow-none focus-visible:ring-0"
                    placeholder="Untitled Document"
                  />
                </div>
                {previewVersion && (
                  <Badge variant="secondary" className="text-[0.75rem] gap-[0.25rem]">
                    <Eye className="h-[0.625rem] w-[0.625rem]" />
                    Version {previewVersion.version}
                  </Badge>
                )}
                <span className="text-[0.75rem] text-muted-foreground">
                  {saving ? 'Saving...' : previewVersion ? 'Preview' : 'Saved'}
                </span>
                <Button
                  variant={showHistory ? 'secondary' : 'ghost'}
                  size="icon"
                  className="h-[1.75rem] w-[1.75rem]"
                  title="Version History"
                  onClick={handleToggleHistory}
                >
                  <Clock className="h-[0.875rem] w-[0.875rem]" />
                </Button>
              </div>

              {/* Tags */}
              {!previewVersion && (
                <div className="flex flex-wrap items-center gap-[0.375rem] border-b px-[1.5rem] py-[0.5rem]">
                  <Tag className="h-[0.875rem] w-[0.875rem] text-muted-foreground" />
                  {docTags.map((tag) => (
                    <Badge
                      key={tag}
                      variant="secondary"
                      className="gap-[0.25rem] text-[0.75rem]"
                    >
                      {tag}
                      <button
                        onClick={() => handleRemoveTag(tag)}
                        className="ml-[0.125rem] rounded-full hover:bg-muted-foreground/20"
                      >
                        <X className="h-[0.625rem] w-[0.625rem]" />
                      </button>
                    </Badge>
                  ))}
                  <form
                    className="flex items-center gap-[0.25rem]"
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAddTag();
                    }}
                  >
                    <Input
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      placeholder="Add tag..."
                      className="h-[1.5rem] w-[6rem] border-dashed text-[0.75rem]"
                    />
                    <Button
                      type="submit"
                      variant="ghost"
                      size="icon"
                      className="h-[1.5rem] w-[1.5rem]"
                      disabled={!tagInput.trim()}
                    >
                      <Plus className="h-[0.75rem] w-[0.75rem]" />
                    </Button>
                  </form>
                </div>
              )}

              {/* Content editor or version preview */}
              <ScrollArea className="flex-1">
                <div className="p-[1.5rem]">
                  {previewVersion ? (
                    <>
                      {/* Read-only preview of historical version */}
                      <div className="mb-[1rem] flex items-center justify-between rounded-[0.375rem] bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-[1rem] py-[0.625rem]">
                        <div className="text-[0.8125rem] text-amber-700 dark:text-amber-400">
                          Viewing version {previewVersion.version} — saved by{' '}
                          <span className="font-medium">
                            {previewVersion.editedBy.name ?? previewVersion.editedBy.email}
                          </span>{' '}
                          {formatRelativeTime(previewVersion.createdAt)}
                        </div>
                        <div className="flex gap-[0.5rem]">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-[1.75rem] text-[0.75rem]"
                            onClick={() => setPreviewVersion(null)}
                          >
                            Back to current
                          </Button>
                          <Button
                            size="sm"
                            className="h-[1.75rem] text-[0.75rem] gap-[0.375rem]"
                            onClick={() => handleRestoreVersion(previewVersion)}
                          >
                            <RotateCcw className="h-[0.75rem] w-[0.75rem]" />
                            Restore
                          </Button>
                        </div>
                      </div>
                      <pre className="whitespace-pre-wrap font-sans text-[0.875rem] leading-relaxed text-foreground">
                        {previewVersion.content || (
                          <span className="text-muted-foreground italic">Empty document</span>
                        )}
                      </pre>
                    </>
                  ) : (
                    <Textarea
                      value={docContent}
                      onChange={(e) => setDocContent(e.target.value)}
                      placeholder="Start writing in Markdown..."
                      className="min-h-[24rem] w-full resize-none border-none bg-transparent p-0 text-[0.875rem] leading-relaxed shadow-none focus-visible:ring-0"
                    />
                  )}
                </div>
              </ScrollArea>
            </>
          ) : (
            /* Empty state */
            <div className="flex flex-1 flex-col items-center justify-center gap-[1rem] text-muted-foreground">
              <BookOpen className="h-[3rem] w-[3rem] opacity-30" />
              <p className="text-[0.9375rem]">
                Select a document or create a new one
              </p>
              <div className="flex gap-[0.5rem]">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleRootCreate('FOLDER')}
                >
                  <FolderPlus className="mr-[0.375rem] h-[0.875rem] w-[0.875rem]" />
                  New Folder
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleRootCreate('FILE')}
                >
                  <FilePlus className="mr-[0.375rem] h-[0.875rem] w-[0.875rem]" />
                  New Document
                </Button>
              </div>
            </div>
          )}
        </main>

        {/* ==================== History Panel ==================== */}
        {showHistory && doc && (
          <aside className="flex w-[16rem] shrink-0 flex-col border-l bg-muted/20">
            <div className="flex items-center justify-between border-b px-[0.75rem] py-[0.75rem]">
              <div className="flex items-center gap-[0.375rem]">
                <Clock className="h-[0.875rem] w-[0.875rem] text-muted-foreground" />
                <h3 className="text-[0.8125rem] font-semibold">Version History</h3>
              </div>
              <button
                className="rounded-sm p-[0.125rem] hover:bg-accent text-muted-foreground hover:text-foreground"
                onClick={() => { setShowHistory(false); setPreviewVersion(null); }}
              >
                <X className="h-[0.875rem] w-[0.875rem]" />
              </button>
            </div>

            <ScrollArea className="flex-1">
              <div className="px-[0.5rem] py-[0.5rem] space-y-[0.25rem]">
                {loadingVersions ? (
                  <p className="px-[0.5rem] py-[2rem] text-center text-[0.8125rem] text-muted-foreground">
                    Loading...
                  </p>
                ) : versions.length === 0 ? (
                  <div className="flex flex-col items-center gap-[0.5rem] py-[2rem] text-center">
                    <Clock className="h-[1.5rem] w-[1.5rem] text-muted-foreground/40" />
                    <p className="text-[0.8125rem] text-muted-foreground px-[0.5rem]">
                      No history yet. Versions are saved automatically when you edit.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Current version */}
                    <button
                      className={`w-full text-left rounded-[0.375rem] px-[0.5rem] py-[0.5rem] transition-colors hover:bg-accent/50
                        ${!previewVersion ? 'bg-accent text-accent-foreground' : ''}`}
                      onClick={() => setPreviewVersion(null)}
                    >
                      <div className="text-[0.8125rem] font-medium">Current version</div>
                      <div className="text-[0.6875rem] text-muted-foreground mt-[0.125rem]">
                        Now editing
                      </div>
                    </button>

                    <div className="h-[1px] bg-border mx-[0.25rem] my-[0.25rem]" />

                    {/* Past versions */}
                    {versions.map((v) => (
                      <button
                        key={v.id}
                        className={`w-full text-left rounded-[0.375rem] px-[0.5rem] py-[0.5rem] transition-colors hover:bg-accent/50
                          ${previewVersion?.id === v.id ? 'bg-accent text-accent-foreground' : ''}`}
                        onClick={() => setPreviewVersion(v)}
                      >
                        <div className="flex items-center justify-between gap-[0.25rem]">
                          <span className="text-[0.8125rem] font-medium">
                            Version {v.version}
                          </span>
                          <Badge variant="outline" className="text-[0.625rem] h-[1rem] px-[0.25rem]">
                            {v.source === 'CHAT' ? 'Chat' : 'Editor'}
                          </Badge>
                        </div>
                        <div className="text-[0.6875rem] text-muted-foreground mt-[0.125rem]">
                          {formatRelativeTime(v.createdAt)}
                        </div>
                        <div className="text-[0.6875rem] text-muted-foreground truncate">
                          {v.editedBy.name ?? v.editedBy.email}
                        </div>
                      </button>
                    ))}
                  </>
                )}
              </div>
            </ScrollArea>
          </aside>
        )}
      </div>

      {/* ==================== Dialog ==================== */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dialogLabels[dialogMode].title}</DialogTitle>
            <DialogDescription>
              {dialogLabels[dialogMode].description}
            </DialogDescription>
          </DialogHeader>

          {dialogMode !== 'delete' && (
            <Input
              value={dialogValue}
              onChange={(e) => setDialogValue(e.target.value)}
              placeholder={
                dialogMode === 'new-folder'
                  ? 'Folder name'
                  : dialogMode === 'new-file'
                    ? 'Document name'
                    : 'New name'
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleDialogConfirm();
              }}
              autoFocus
            />
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant={dialogMode === 'delete' ? 'destructive' : 'default'}
              onClick={handleDialogConfirm}
              disabled={
                dialogMode !== 'delete' && !dialogValue.trim()
              }
            >
              {dialogMode === 'delete' ? 'Delete' : 'Confirm'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
