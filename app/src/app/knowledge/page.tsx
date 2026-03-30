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
} from 'lucide-react';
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
  const [searchQuery, setSearchQuery] = useState('');

  // Document editor state
  const [doc, setDoc] = useState<Document | null>(null);
  const [docTitle, setDocTitle] = useState('');
  const [docContent, setDocContent] = useState('');
  const [docTags, setDocTags] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [tagInput, setTagInput] = useState('');

  // Dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogMode, setDialogMode] = useState<
    'new-folder' | 'new-file' | 'rename' | 'delete'
  >('new-file');
  const [dialogTarget, setDialogTarget] = useState<FileNode | null>(null);
  const [dialogValue, setDialogValue] = useState('');

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* ---- Fetch file tree ---- */
  const fetchTree = useCallback(async () => {
    try {
      const res = await fetch('/api/knowledge/files');
      if (res.ok) {
        const data = await res.json();
        setTree(data);
      }
    } catch (err) {
      console.error('Failed to fetch file tree:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTree();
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
        setDocTags(data.tags ?? []);
      }
    } catch (err) {
      console.error('Failed to fetch document:', err);
    }
  }, []);

  /* ---- Auto-save with debounce ---- */
  const saveDocument = useCallback(
    async (id: string, title: string, content: string, tags: string[]) => {
      setSaving(true);
      try {
        await fetch('/api/knowledge/documents', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, name: title, content, tags }),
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
      <aside className="flex w-[18rem] shrink-0 flex-col border-r bg-muted/30">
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
        <div className="px-[0.75rem] py-[0.5rem]">
          <div className="relative">
            <Search className="absolute left-[0.5rem] top-1/2 h-[0.875rem] w-[0.875rem] -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search files..."
              className="h-[2rem] pl-[2rem] text-[0.8125rem]"
            />
          </div>
        </div>

        {/* Tree */}
        <ScrollArea className="flex-1">
          <div className="px-[0.5rem] py-[0.25rem]">
            {loading ? (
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
            )}
          </div>
        </ScrollArea>
      </aside>

      {/* ==================== Right Panel — Document Editor ==================== */}
      <main className="flex flex-1 flex-col overflow-hidden">
        {doc && selectedId ? (
          <>
            {/* Title bar */}
            <div className="flex items-center gap-[0.75rem] border-b px-[1.5rem] py-[0.75rem]">
              <div className="flex-1">
                <Input
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  className="h-auto border-none bg-transparent p-0 text-[1.25rem] font-semibold shadow-none focus-visible:ring-0"
                  placeholder="Untitled Document"
                />
              </div>
              <span className="text-[0.75rem] text-muted-foreground">
                {saving ? 'Saving...' : 'Saved'}
              </span>
            </div>

            {/* Tags */}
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

            {/* Content editor */}
            <ScrollArea className="flex-1">
              <div className="p-[1.5rem]">
                <Textarea
                  value={docContent}
                  onChange={(e) => setDocContent(e.target.value)}
                  placeholder="Start writing in Markdown..."
                  className="min-h-[24rem] w-full resize-none border-none bg-transparent p-0 text-[0.875rem] leading-relaxed shadow-none focus-visible:ring-0"
                />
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
