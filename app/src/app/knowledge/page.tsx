'use client';

/**
 * Knowledge / Drive page — COCREATORS Fortnite Design System
 *
 * Complete redesign: sf-* glass morphism, angled cards, gradient mesh,
 * Fortnite sidebar nav, stagger animations, branded empty states.
 *
 * All logic/state/handlers preserved from myDrive port; only visual layer changed.
 */

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Plus,
  Home as HomeIcon,
  Trash2,
  Image as ImageIcon,
  Sparkles,
  BookOpen,
  LayoutGrid,
  List as ListIcon,
  Upload as UploadIcon,
  FolderPlus,
  Share2,
  Download,
  Pencil,
  RotateCcw,
  Search,
  X,
  HardDrive,
  FileText,
  Zap,
  CloudUpload,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ShareModal } from '@/components/knowledge/ShareModal';
import { MediaViewer } from '@/components/knowledge/MediaViewer';
import { FileItem, type DriveFile } from '@/components/knowledge/FileItem';
import { FolderItem, type DriveFolder } from '@/components/knowledge/FolderItem';
import { ParentBar, type BreadcrumbCrumb } from '@/components/knowledge/ParentBar';
import { MultiSelectBar } from '@/components/knowledge/MultiSelectBar';
import {
  ContextMenu,
  type ContextMenuItem,
} from '@/components/knowledge/ContextMenu';
import { useContextMenu } from '@/lib/knowledge/use-context-menu';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface FileNode extends DriveFile {
  type: 'FOLDER' | 'FILE';
  parentId: string | null;
  path: string;
  tags: string;
  children: FileNode[];
  deletedAt: string | null;
}

type View = 'home' | 'folder' | 'media' | 'trash' | 'indexed' | 'wiki';

interface SelectedItem {
  id: string;
  type: 'file' | 'folder';
  file?: FileNode;
  folder?: FileNode;
}

/* ------------------------------------------------------------------ */
/*  Nav items config                                                    */
/* ------------------------------------------------------------------ */

const NAV_ITEMS: {
  view: View;
  icon: React.ReactNode;
  label: string;
  color: string;
  matchAlso?: View;
}[] = [
  {
    view: 'home',
    icon: <HomeIcon className="sf-nav-icon" />,
    label: 'HOME',
    color: '#2563EB',
    matchAlso: 'folder',
  },
  {
    view: 'media',
    icon: <ImageIcon className="sf-nav-icon" />,
    label: 'MEDIA',
    color: '#F59E0B',
  },
  {
    view: 'indexed',
    icon: <Sparkles className="sf-nav-icon" />,
    label: 'AI INDEXED',
    color: '#8B5CF6',
  },
  {
    view: 'wiki',
    icon: <BookOpen className="sf-nav-icon" />,
    label: 'WIKI',
    color: '#22C55E',
  },
];

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function KnowledgeDrivePage() {
  // Tree (full) — single fetch, then filter client-side per view.
  const [tree, setTree] = useState<FileNode[]>([]);
  const [trashed, setTrashed] = useState<FileNode[]>([]);
  const [loading, setLoading] = useState(true);

  // Active view + folder navigation
  const [view, setView] = useState<View>('home');
  const [folderId, setFolderId] = useState<string | null>(null);

  // Selection
  const [mainSelected, setMainSelected] = useState<SelectedItem | null>(null);
  const [multiSelect, setMultiSelect] = useState<Map<string, SelectedItem>>(
    new Map()
  );
  const multiSelectMode = multiSelect.size > 0;

  // Display options
  const [listView, setListView] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Modals & overlays
  const [shareModalFile, setShareModalFile] = useState<DriveFile | null>(null);
  const [viewerFile, setViewerFile] = useState<DriveFile | null>(null);
  const [renameTarget, setRenameTarget] = useState<FileNode | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [addNewOpen, setAddNewOpen] = useState(false);

  // Upload progress
  interface UploadItem {
    id: string;
    file: File;
    progress: number;
    status: 'uploading' | 'done' | 'error';
    error?: string;
  }
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const uploadAutoHideRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (uploadAutoHideRef.current) {
      clearTimeout(uploadAutoHideRef.current);
      uploadAutoHideRef.current = null;
    }
    if (uploads.length === 0) return;
    const stillUploading = uploads.some((u) => u.status === 'uploading');
    if (stillUploading) return;
    uploadAutoHideRef.current = setTimeout(() => {
      setUploads([]);
      uploadAutoHideRef.current = null;
    }, 3000);
    return () => {
      if (uploadAutoHideRef.current) {
        clearTimeout(uploadAutoHideRef.current);
        uploadAutoHideRef.current = null;
      }
    };
  }, [uploads]);

  // Drag & drop overlay
  const [dragOverlay, setDragOverlay] = useState(false);
  const dragCounter = useRef(0);

  // Context menu (cursor-positioned)
  const ctxMenu = useContextMenu<FileNode>();

  // Indexing banner
  const [indexBanner, setIndexBanner] = useState<string | null>(null);

  // Hidden file input
  const fileInputRef = useRef<HTMLInputElement>(null);

  /* ---- Fetch tree ---- */
  const fetchTrees = useCallback(async () => {
    try {
      const [activeRes, trashRes] = await Promise.all([
        fetch('/api/knowledge/files'),
        fetch('/api/knowledge/files?trash=1'),
      ]);
      if (activeRes.ok) {
        const data = (await activeRes.json()) as FileNode[];
        setTree(normalizeTree(data));
      }
      if (trashRes.ok) {
        const data = (await trashRes.json()) as FileNode[];
        setTrashed(normalizeTree(data));
      }
    } catch (err) {
      console.error('Failed to fetch knowledge tree', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTrees();
  }, [fetchTrees]);

  /* ---- Helpers ---- */
  function flatten(nodes: FileNode[]): FileNode[] {
    const out: FileNode[] = [];
    function walk(ns: FileNode[]) {
      for (const n of ns) {
        out.push(n);
        if (n.children?.length) walk(n.children);
      }
    }
    walk(nodes);
    return out;
  }

  function findNode(id: string, nodes: FileNode[] = tree): FileNode | null {
    for (const n of nodes) {
      if (n.id === id) return n;
      const c = findNode(id, n.children ?? []);
      if (c) return c;
    }
    return null;
  }

  function buildTrail(id: string | null): BreadcrumbCrumb[] {
    if (!id) return [];
    const trail: BreadcrumbCrumb[] = [];
    let current = findNode(id);
    while (current) {
      trail.unshift({ id: current.id, name: current.name });
      current = current.parentId ? findNode(current.parentId) : null;
    }
    return trail;
  }

  /* ---- Compute current view's items ---- */
  const { folders, files } = useMemo(() => {
    let pool: FileNode[] = [];
    if (view === 'home' || view === 'folder') {
      pool =
        folderId == null
          ? tree
          : findNode(folderId, tree)?.children ?? [];
    } else if (view === 'wiki') {
      const wikiRoot = tree.find(
        (n) => n.type === 'FOLDER' && n.name === 'Wiki' && n.parentId === null
      );
      pool =
        folderId == null
          ? wikiRoot?.children ?? []
          : findNode(folderId, tree)?.children ?? [];
    } else if (view === 'trash') {
      pool = flatten(trashed);
    } else if (view === 'media') {
      pool = flatten(tree).filter(
        (n) =>
          n.type === 'FILE' &&
          (n.mimeType?.startsWith('image/') ||
            n.mimeType?.startsWith('video/'))
      );
    } else if (view === 'indexed') {
      pool = flatten(tree).filter(
        (n) =>
          n.type === 'FILE' &&
          (!n.mimeType || n.mimeType.startsWith('text/'))
      );
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      pool = pool.filter((n) => n.name.toLowerCase().includes(q));
    }

    return {
      folders: pool.filter((n) => n.type === 'FOLDER'),
      files: pool.filter((n) => n.type === 'FILE'),
    };
  }, [view, folderId, tree, trashed, searchQuery]);

  const trail = useMemo(() => buildTrail(folderId), [folderId, tree]);

  /* ---- Selection handlers ---- */
  const handleClickItem = useCallback(
    (item: FileNode, modifierKey: boolean) => {
      const sel: SelectedItem = {
        id: item.id,
        type: item.type === 'FILE' ? 'file' : 'folder',
        file: item.type === 'FILE' ? item : undefined,
        folder: item.type === 'FOLDER' ? item : undefined,
      };
      if (modifierKey || multiSelectMode) {
        setMultiSelect((prev) => {
          const next = new Map(prev);
          if (next.has(item.id)) next.delete(item.id);
          else next.set(item.id, sel);
          return next;
        });
        return;
      }
      setMainSelected(sel);
    },
    [multiSelectMode]
  );

  const handleDoubleClickFile = useCallback((file: FileNode) => {
    if (file.type === 'FILE') {
      setViewerFile(file);
    }
  }, []);

  const handleDoubleClickFolder = useCallback(
    (folder: FileNode) => {
      if (folder.type === 'FOLDER') {
        setFolderId(folder.id);
        if (view !== 'wiki') {
          setView(folder.id ? 'folder' : 'home');
        }
        setMainSelected(null);
        setMultiSelect(new Map());
      }
    },
    [view]
  );

  /* ---- Context menu actions ---- */
  const handleAction = useCallback(
    async (
      action:
        | 'rename'
        | 'share'
        | 'download'
        | 'trash'
        | 'restore'
        | 'delete'
        | 'index'
        | 'open',
      node: FileNode
    ) => {
      if (action === 'rename') {
        setRenameTarget(node);
        setRenameValue(node.name);
        return;
      }
      if (action === 'share') {
        setShareModalFile(node);
        return;
      }
      if (action === 'open') {
        if (node.type === 'FILE') setViewerFile(node);
        return;
      }
      if (action === 'download') {
        window.location.href = `/api/knowledge/download/${node.id}?download=1`;
        return;
      }
      if (action === 'trash') {
        await fetch(`/api/knowledge/files/${node.id}/trash`, { method: 'POST' });
        await fetchTrees();
        return;
      }
      if (action === 'restore') {
        await fetch(`/api/knowledge/files/${node.id}/restore`, { method: 'POST' });
        await fetchTrees();
        return;
      }
      if (action === 'delete') {
        if (
          !confirm(
            `Definitief verwijderen "${node.name}"? Dit kan niet ongedaan worden gemaakt.`
          )
        )
          return;
        await fetch(`/api/knowledge/files?id=${node.id}`, { method: 'DELETE' });
        await fetchTrees();
        return;
      }
      if (action === 'index') {
        setIndexBanner(`${node.name}: indexeren...`);
        try {
          const res = await fetch(`/api/knowledge/files/${node.id}/index`, {
            method: 'POST',
          });
          const body = await res.json().catch(() => ({}));
          if (res.ok) {
            setIndexBanner(`${node.name}: ${body.inserted ?? 0} nodes geindexeerd`);
          } else {
            setIndexBanner(`Indexeren mislukt: ${body.error ?? res.status}`);
          }
        } catch (err) {
          setIndexBanner(`Indexeren mislukt: ${(err as Error).message}`);
        }
        setTimeout(() => setIndexBanner(null), 4000);
      }
    },
    [fetchTrees]
  );

  /* ---- Rename submit ---- */
  async function submitRename() {
    if (!renameTarget || !renameValue.trim()) return;
    await fetch('/api/knowledge/files', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: renameTarget.id, name: renameValue.trim() }),
    });
    setRenameTarget(null);
    setRenameValue('');
    fetchTrees();
  }

  /* ---- New folder submit ---- */
  async function submitNewFolder() {
    if (!newFolderName.trim()) return;
    await fetch('/api/knowledge/files', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: newFolderName.trim(),
        type: 'FOLDER',
        parentId: folderId,
      }),
    });
    setNewFolderOpen(false);
    setNewFolderName('');
    fetchTrees();
  }

  /* ---- Upload ---- */
  const uploadFile = useCallback(
    async (file: File) => {
      const id = `${file.name}-${Date.now()}-${Math.random()}`;
      setUploads((prev) => [
        ...prev,
        { id, file, progress: 0, status: 'uploading' },
      ]);
      return new Promise<void>((resolve) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/knowledge/upload');
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) {
            const pct = Math.round((ev.loaded / ev.total) * 100);
            setUploads((prev) =>
              prev.map((u) => (u.id === id ? { ...u, progress: pct } : u))
            );
          }
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            setUploads((prev) =>
              prev.map((u) =>
                u.id === id ? { ...u, status: 'done', progress: 100 } : u
              )
            );
            fetchTrees();
          } else {
            let msg = `HTTP ${xhr.status}`;
            try {
              const body = JSON.parse(xhr.responseText);
              if (body?.error) msg = body.error;
            } catch {}
            setUploads((prev) =>
              prev.map((u) =>
                u.id === id ? { ...u, status: 'error', error: msg } : u
              )
            );
          }
          resolve();
        };
        xhr.onerror = () => {
          setUploads((prev) =>
            prev.map((u) =>
              u.id === id ? { ...u, status: 'error', error: 'Netwerkfout' } : u
            )
          );
          resolve();
        };
        const fd = new FormData();
        fd.append('file', file, file.name);
        if (folderId) fd.append('parentId', folderId);
        xhr.send(fd);
      });
    },
    [folderId, fetchTrees]
  );

  function handleFileInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (!e.target.files) return;
    Array.from(e.target.files).forEach(uploadFile);
    e.target.value = '';
  }

  /* ---- Drag-drop ---- */
  function onDragEnter(e: React.DragEvent) {
    e.preventDefault();
    dragCounter.current++;
    if (e.dataTransfer.types.includes('Files')) setDragOverlay(true);
  }
  function onDragLeave(e: React.DragEvent) {
    e.preventDefault();
    dragCounter.current--;
    if (dragCounter.current <= 0) {
      dragCounter.current = 0;
      setDragOverlay(false);
    }
  }
  function onDragOver(e: React.DragEvent) {
    e.preventDefault();
  }
  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    dragCounter.current = 0;
    setDragOverlay(false);
    if (e.dataTransfer.files.length > 0) {
      Array.from(e.dataTransfer.files).forEach(uploadFile);
    }
  }

  /* ---- Bulk actions ---- */
  async function bulkTrash() {
    for (const item of multiSelect.values()) {
      await fetch(`/api/knowledge/files/${item.id}/trash`, { method: 'POST' });
    }
    setMultiSelect(new Map());
    fetchTrees();
  }
  async function bulkRestore() {
    for (const item of multiSelect.values()) {
      await fetch(`/api/knowledge/files/${item.id}/restore`, { method: 'POST' });
    }
    setMultiSelect(new Map());
    fetchTrees();
  }
  async function bulkDelete() {
    if (
      !confirm(
        `${multiSelect.size} items definitief verwijderen? Dit kan niet ongedaan worden gemaakt.`
      )
    )
      return;
    for (const item of multiSelect.values()) {
      await fetch(`/api/knowledge/files?id=${item.id}`, { method: 'DELETE' });
    }
    setMultiSelect(new Map());
    fetchTrees();
  }
  function bulkDownload() {
    for (const item of multiSelect.values()) {
      if (item.type === 'file') {
        window.open(
          `/api/knowledge/download/${item.id}?download=1`,
          '_blank'
        );
      }
    }
  }

  /* ---- Sidebar nav ---- */
  function nav(target: View) {
    setView(target);
    setFolderId(null);
    setMainSelected(null);
    setMultiSelect(new Map());
    setSearchQuery('');
  }

  const title = useMemo(() => {
    if (view === 'home') return 'Mijn Bestanden';
    if (view === 'media') return 'Media';
    if (view === 'trash') return 'Prullenbak';
    if (view === 'indexed') return 'Geindexeerd voor AI';
    if (view === 'wiki') {
      if (folderId) return findNode(folderId ?? '')?.name ?? 'Wiki';
      return 'Company Wiki';
    }
    if (view === 'folder')
      return findNode(folderId ?? '')?.name ?? 'Map';
    return 'Bestanden';
  }, [view, folderId, tree]);

  /* ---- Stats ---- */
  const totalFiles = useMemo(
    () => flatten(tree).filter((n) => n.type === 'FILE').length,
    [tree]
  );
  const totalFolders = useMemo(
    () => flatten(tree).filter((n) => n.type === 'FOLDER').length,
    [tree]
  );

  /* ================================================================ */
  /*  RENDER                                                           */
  /* ================================================================ */
  return (
    <div
      className="flex h-full relative"
      onDragEnter={onDragEnter}
      onDragLeave={onDragLeave}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      {/* ============ LEFT SIDEBAR — Fortnite Nav ============ */}
      <aside className="w-[14rem] shrink-0 border-r border-slate-100 bg-white/60 backdrop-blur-md p-[0.75rem] flex flex-col gap-[0.75rem]">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={handleFileInputChange}
        />

        {/* NIEUW button — Fortnite angled */}
        <DropdownMenu open={addNewOpen} onOpenChange={setAddNewOpen}>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className={[
                'relative flex items-center justify-center gap-[0.375rem] w-full',
                'py-[0.625rem] px-[0.75rem]',
                'bg-[#2563EB] hover:bg-[#1D4ED8] text-white',
                'font-bold text-[0.75rem] tracking-[0.06em] uppercase',
                'transition-all duration-200',
                'shadow-[0_4px_16px_rgba(37,99,235,0.3)]',
                'hover:shadow-[0_6px_24px_rgba(37,99,235,0.4)]',
                'hover:translate-y-[-1px]',
                '[clip-path:polygon(0_0,100%_0,100%_calc(100%-0.5rem),calc(100%-0.5rem)_100%,0_100%)]',
              ].join(' ')}
              style={{ fontFamily: 'var(--font-space-grotesk, Space Grotesk, sans-serif)' }}
            >
              <Plus className="h-[1rem] w-[1rem]" strokeWidth={3} />
              NIEUW
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-[12rem] bg-white/90 backdrop-blur-xl border-white/60 shadow-xl">
            <DropdownMenuItem
              onClick={() => {
                setAddNewOpen(false);
                fileInputRef.current?.click();
              }}
              className="gap-[0.5rem] text-[0.8125rem] font-medium cursor-pointer"
            >
              <UploadIcon className="h-[0.875rem] w-[0.875rem] text-[#2563EB]" />
              Bestand uploaden
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => {
                setAddNewOpen(false);
                setNewFolderOpen(true);
              }}
              className="gap-[0.5rem] text-[0.8125rem] font-medium cursor-pointer"
            >
              <FolderPlus className="h-[0.875rem] w-[0.875rem] text-[#2563EB]" />
              Nieuwe map
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Divider */}
        <div className="sf-sidebar-divider" />

        {/* Navigation — Fortnite sf-nav-item style */}
        <nav className="flex flex-col gap-[0.25rem]">
          {NAV_ITEMS.map((item) => {
            const isActive =
              view === item.view || (item.matchAlso && view === item.matchAlso);
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => nav(item.view)}
                className={cn('sf-nav-item', isActive && 'sf-nav-active')}
                style={{ '--nav-color': item.color } as React.CSSProperties}
              >
                <span className="sf-nav-icon-wrap">{item.icon}</span>
                <span>{item.label}</span>
              </button>
            );
          })}

          {/* Divider before trash */}
          <div className="h-[1px] bg-slate-100 my-[0.25rem]" />

          {/* Trash — special destructive red */}
          <button
            type="button"
            onClick={() => nav('trash')}
            className={cn('sf-nav-item', view === 'trash' && 'sf-nav-active')}
            style={{ '--nav-color': '#EF4444' } as React.CSSProperties}
          >
            <span className="sf-nav-icon-wrap">
              <Trash2 className="sf-nav-icon" />
            </span>
            <span>PRULLENBAK</span>
          </button>
        </nav>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Stats footer */}
        <div className="space-y-[0.375rem]">
          <div className="sf-sidebar-divider" />
          <div className="flex items-center justify-between px-[0.25rem]">
            <div className="flex items-center gap-[0.375rem]">
              <FileText className="w-[0.75rem] h-[0.75rem] text-[#2563EB]" />
              <span className="sf-label text-slate-400" style={{ fontSize: '0.5625rem' }}>BESTANDEN</span>
            </div>
            <span className="sf-mono text-[0.75rem] font-bold text-slate-600">{totalFiles}</span>
          </div>
          <div className="flex items-center justify-between px-[0.25rem]">
            <div className="flex items-center gap-[0.375rem]">
              <HardDrive className="w-[0.75rem] h-[0.75rem] text-[#2563EB]" />
              <span className="sf-label text-slate-400" style={{ fontSize: '0.5625rem' }}>MAPPEN</span>
            </div>
            <span className="sf-mono text-[0.75rem] font-bold text-slate-600">{totalFolders}</span>
          </div>
        </div>
      </aside>

      {/* ============ MAIN CONTENT ============ */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">

        {/* Top bar — glass morphism */}
        <div className="sf-header-glass px-[1.25rem] py-[0.625rem] flex items-center gap-[0.75rem] border-b border-white/40">
          {/* Page title */}
          <h1 className="sf-heading text-[1rem] text-slate-800 shrink-0 hidden md:block">
            {title}
          </h1>

          {/* Search — glass input */}
          <div className="relative flex-1 max-w-[28rem]">
            <Search className="absolute left-[0.75rem] top-1/2 -translate-y-1/2 h-[0.875rem] w-[0.875rem] text-slate-400" />
            <input
              type="text"
              placeholder={`Zoeken in ${title.toLowerCase()}...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={[
                'w-full pl-[2.25rem] pr-[2rem] h-[2.25rem]',
                'bg-white/50 backdrop-blur-sm',
                'border border-white/60 rounded-[0.5rem]',
                'text-[0.8125rem] text-slate-700 placeholder:text-slate-400',
                'focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]/30',
                'transition-all duration-200',
              ].join(' ')}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-[0.625rem] top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="h-[0.75rem] w-[0.75rem]" />
              </button>
            )}
          </div>

          {/* View toggle — angled buttons */}
          <div className="flex items-center gap-[0.25rem] ml-auto shrink-0">
            <button
              type="button"
              onClick={() => setListView(false)}
              className={cn(
                'p-[0.375rem] rounded-[0.375rem] transition-all duration-200',
                !listView
                  ? 'text-[#2563EB] bg-[var(--brand-primary-15)] shadow-sm'
                  : 'text-slate-400 hover:text-[#2563EB] hover:bg-[var(--brand-primary-5)]'
              )}
              title="Rasterweergave"
            >
              <LayoutGrid className="h-[1rem] w-[1rem]" />
            </button>
            <button
              type="button"
              onClick={() => setListView(true)}
              className={cn(
                'p-[0.375rem] rounded-[0.375rem] transition-all duration-200',
                listView
                  ? 'text-[#2563EB] bg-[var(--brand-primary-15)] shadow-sm'
                  : 'text-slate-400 hover:text-[#2563EB] hover:bg-[var(--brand-primary-5)]'
              )}
              title="Lijstweergave"
            >
              <ListIcon className="h-[1rem] w-[1rem]" />
            </button>
          </div>
        </div>

        {/* Multi-select bar */}
        {multiSelectMode && (
          <MultiSelectBar
            count={multiSelect.size}
            isTrash={view === 'trash'}
            onClose={() => setMultiSelect(new Map())}
            onTrash={bulkTrash}
            onDelete={bulkDelete}
            onRestore={bulkRestore}
            onDownload={bulkDownload}
          />
        )}

        {/* Index banner — glass style */}
        {indexBanner && (
          <div className="mx-[1.25rem] mt-[0.75rem] sf-animate-in">
            <div className="flex items-center gap-[0.5rem] px-[1rem] py-[0.5rem] bg-[var(--brand-primary-8)] backdrop-blur-sm border border-[var(--brand-primary-15)] rounded-[0.5rem]">
              <Zap className="w-[0.875rem] h-[0.875rem] text-[#2563EB] shrink-0" />
              <span className="text-[0.8125rem] font-medium text-[#2563EB]">
                {indexBanner}
              </span>
            </div>
          </div>
        )}

        {/* Content scroll area */}
        <div className="flex-1 overflow-auto px-[1.25rem] py-[1rem]">
          {/* Breadcrumb */}
          {(view === 'folder' || (view === 'wiki' && folderId)) && trail.length > 0 && (
            <ParentBar
              trail={trail}
              onNavigate={(id) => {
                setFolderId(id);
                if (id == null && view === 'folder') setView('home');
                setMainSelected(null);
                setMultiSelect(new Map());
              }}
            />
          )}

          {loading ? (
            /* Loading — skeleton shimmer */
            <div className="sf-stagger">
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-[0.75rem]">
                {Array.from({ length: 12 }).map((_, i) => (
                  <div
                    key={i}
                    className="sf-skeleton h-[10.5rem] rounded-[0.625rem]"
                  />
                ))}
              </div>
            </div>
          ) : (
            <>
              {/* Folders section */}
              {folders.length > 0 && view !== 'media' && view !== 'indexed' && (
                <section className="mb-[1.5rem] select-none sf-animate-in">
                  <div className="flex items-center gap-[0.5rem] mb-[0.75rem]">
                    <h2 className="sf-heading text-[0.875rem] text-slate-700 m-0">
                      Mappen
                    </h2>
                    <span className="sf-label text-slate-400" style={{ fontSize: '0.5625rem' }}>
                      {folders.length}
                    </span>
                  </div>
                  <div className="sf-stagger grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-[0.625rem]">
                    {folders.map((f) => (
                      <FolderItem
                        key={f.id}
                        folder={f as DriveFolder}
                        selected={mainSelected?.id === f.id}
                        multiSelected={multiSelect.has(f.id)}
                        onClick={(folder, m) =>
                          handleClickItem(folder as FileNode, m)
                        }
                        onDoubleClick={(folder) =>
                          handleDoubleClickFolder(folder as FileNode)
                        }
                        onContextMenu={(folder, e) => ctxMenu.open(e, folder as FileNode)}
                      />
                    ))}
                  </div>
                </section>
              )}

              {/* Files section */}
              <section className="select-none sf-animate-in">
                <div className="flex items-center justify-between mb-[0.75rem]">
                  <div className="flex items-center gap-[0.5rem]">
                    <h2 className="sf-heading text-[0.875rem] text-slate-700 m-0">
                      {view === 'media'
                        ? 'Media'
                        : view === 'indexed'
                          ? 'Geindexeerde documenten'
                          : 'Bestanden'}
                    </h2>
                    {files.length > 0 && (
                      <span className="sf-label text-slate-400" style={{ fontSize: '0.5625rem' }}>
                        {files.length}
                      </span>
                    )}
                  </div>
                </div>

                {files.length === 0 && folders.length === 0 ? (
                  /* Empty state — branded */
                  <div className="sf-animate-in flex flex-col items-center justify-center py-[4rem]">
                    <div
                      className="relative w-[5rem] h-[5rem] rounded-[1rem] flex items-center justify-center mb-[1.25rem]"
                      style={{
                        background: 'linear-gradient(135deg, rgba(37,99,235,0.08), rgba(139,92,246,0.06))',
                      }}
                    >
                      <CloudUpload className="w-[2.5rem] h-[2.5rem] text-[#2563EB]/50" />
                      <div className="absolute inset-0 rounded-[1rem] border-2 border-dashed border-[#2563EB]/20" />
                    </div>
                    <p className="sf-heading text-[0.9375rem] text-slate-600 mb-[0.25rem]">
                      {searchQuery ? 'Geen resultaten' : 'Nog geen bestanden'}
                    </p>
                    <p className="text-[0.8125rem] text-slate-400 max-w-[20rem] text-center">
                      {searchQuery
                        ? `Geen bestanden gevonden voor "${searchQuery}"`
                        : 'Sleep bestanden hierheen of klik op NIEUW om te beginnen'}
                    </p>
                  </div>
                ) : !listView ? (
                  /* Grid view — staggered angled cards */
                  <div className="sf-stagger grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-[0.75rem]">
                    {files.map((f) => (
                      <FileItem
                        key={f.id}
                        file={f}
                        selected={mainSelected?.id === f.id}
                        multiSelected={multiSelect.has(f.id)}
                        listView={false}
                        onClick={(file, m) =>
                          handleClickItem(file as FileNode, m)
                        }
                        onDoubleClick={(file) =>
                          handleDoubleClickFile(file as FileNode)
                        }
                        onContextMenu={(file, e) =>
                          ctxMenu.open(e, file as FileNode)
                        }
                        onActionsClick={(file, e) =>
                          ctxMenu.open(e, file as FileNode)
                        }
                      />
                    ))}
                  </div>
                ) : (
                  /* List view — glass table */
                  <div className="bg-white/60 backdrop-blur-md border border-white/50 rounded-[0.625rem] overflow-hidden shadow-sm">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-slate-100">
                          <th className="text-left py-[0.5rem] px-[1rem]">
                            <span className="sf-label text-slate-400" style={{ fontSize: '0.5625rem' }}>NAAM</span>
                          </th>
                          <th className="hidden md:table-cell text-center py-[0.5rem] px-[1rem]">
                            <span className="sf-label text-slate-400" style={{ fontSize: '0.5625rem' }}>GROOTTE</span>
                          </th>
                          <th className="hidden md:table-cell text-center py-[0.5rem] px-[1rem]">
                            <span className="sf-label text-slate-400" style={{ fontSize: '0.5625rem' }}>GEWIJZIGD</span>
                          </th>
                          <th className="text-center py-[0.5rem] px-[0.5rem]">
                            <span className="sf-label text-slate-400" style={{ fontSize: '0.5625rem' }}>ACTIES</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {files.map((f) => (
                          <FileItem
                            key={f.id}
                            file={f}
                            selected={mainSelected?.id === f.id}
                            multiSelected={multiSelect.has(f.id)}
                            listView={true}
                            onClick={(file, m) =>
                              handleClickItem(file as FileNode, m)
                            }
                            onDoubleClick={(file) =>
                              handleDoubleClickFile(file as FileNode)
                            }
                            onContextMenu={(file, e) =>
                              ctxMenu.open(e, file as FileNode)
                            }
                            onActionsClick={(file, e) =>
                              ctxMenu.open(e, file as FileNode)
                            }
                          />
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </div>

        {/* ============ UPLOAD PROGRESS WIDGET — Glass float ============ */}
        {uploads.length > 0 && (
          <div className="fixed bottom-[1rem] right-[1rem] w-[20rem] z-30 sf-animate-in">
            <div
              className={[
                'bg-white/85 backdrop-blur-xl',
                'border border-white/60',
                'shadow-[0_8px_32px_rgba(37,99,235,0.12),0_2px_8px_rgba(0,0,0,0.06)]',
                'overflow-hidden',
                '[clip-path:polygon(0_0,100%_0,100%_calc(100%-0.75rem),calc(100%-0.75rem)_100%,0_100%)]',
              ].join(' ')}
            >
              {/* Top accent */}
              <div className="h-[0.125rem] bg-gradient-to-r from-[#2563EB] via-[#8B5CF6] to-transparent" />

              <div className="flex items-center justify-between px-[0.75rem] py-[0.5rem] border-b border-slate-100">
                <div className="flex items-center gap-[0.375rem]">
                  <CloudUpload className="w-[0.875rem] h-[0.875rem] text-[#2563EB]" />
                  <span className="sf-label text-slate-600" style={{ fontSize: '0.5625rem' }}>
                    UPLOADS
                  </span>
                  <span className="sf-mono text-[0.75rem] font-bold text-[#2563EB]">
                    {uploads.filter((u) => u.status === 'done').length}/{uploads.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setUploads([])}
                  className="text-slate-400 hover:text-slate-600 transition-colors p-[0.125rem]"
                >
                  <X className="h-[0.75rem] w-[0.75rem]" />
                </button>
              </div>

              <div className="max-h-[10rem] overflow-y-auto p-[0.5rem] space-y-[0.375rem]">
                {uploads.map((u) => (
                  <div key={u.id} className="px-[0.25rem]">
                    <div className="flex justify-between gap-[0.5rem] mb-[0.25rem]">
                      <span className="text-[0.6875rem] text-slate-600 truncate font-medium">
                        {u.file.name}
                      </span>
                      <span className="sf-mono text-[0.625rem] text-slate-400 tabular-nums shrink-0">
                        {u.progress}%
                      </span>
                    </div>
                    {/* Progress bar */}
                    <div className="h-[0.1875rem] bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all duration-300',
                          u.status === 'error'
                            ? 'bg-red-500'
                            : u.status === 'done'
                              ? 'bg-[#22C55E]'
                              : 'bg-gradient-to-r from-[#2563EB] to-[#8B5CF6]'
                        )}
                        style={{ width: `${u.progress}%` }}
                      />
                    </div>
                    {u.error && (
                      <p className="text-red-500 text-[0.625rem] mt-[0.125rem] font-medium">
                        {u.error}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ============ DRAG OVERLAY — Dramatic glass ============ */}
      {dragOverlay && (
        <div className="fixed inset-0 z-40 flex items-center justify-center pointer-events-none">
          {/* Background blur + gradient mesh */}
          <div className="absolute inset-0 bg-[#2563EB]/5 backdrop-blur-md" />
          <div
            className="absolute inset-0"
            style={{
              background: 'radial-gradient(ellipse 60% 50% at 50% 50%, rgba(37,99,235,0.08), transparent 70%)',
            }}
          />

          {/* Drop zone card — angled */}
          <div
            className={[
              'relative z-10',
              'bg-white/85 backdrop-blur-xl',
              'border-2 border-dashed border-[#2563EB]/40',
              'px-[3rem] py-[2.5rem]',
              'shadow-[0_16px_48px_rgba(37,99,235,0.15)]',
              '[clip-path:polygon(0_0,100%_0,100%_calc(100%-1.5rem),calc(100%-1.5rem)_100%,0_100%)]',
              'sf-animate-in',
            ].join(' ')}
          >
            <div className="flex flex-col items-center">
              <div className="w-[4rem] h-[4rem] rounded-[0.75rem] bg-[var(--brand-primary-8)] flex items-center justify-center mb-[1rem]">
                <CloudUpload className="w-[2rem] h-[2rem] text-[#2563EB]" />
              </div>
              <p className="sf-heading text-[1.125rem] text-[#2563EB] mb-[0.25rem]">
                Sleep om te uploaden
              </p>
              <p className="text-[0.8125rem] text-slate-400">
                Bestanden worden toegevoegd aan {title.toLowerCase()}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ============ MODALS ============ */}
      <ShareModal
        file={shareModalFile}
        open={!!shareModalFile}
        onOpenChange={(open) => !open && setShareModalFile(null)}
      />
      <MediaViewer
        file={viewerFile}
        open={!!viewerFile}
        onOpenChange={(open) => !open && setViewerFile(null)}
      />

      {/* New folder dialog */}
      <Dialog open={newFolderOpen} onOpenChange={setNewFolderOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="sf-heading">Nieuwe map</DialogTitle>
            <DialogDescription>
              Geef een naam voor de nieuwe map in{' '}
              {folderId
                ? findNode(folderId)?.name ?? 'huidige map'
                : 'Home'}.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            placeholder="Mapnaam"
            onKeyDown={(e) => {
              if (e.key === 'Enter') submitNewFolder();
            }}
            autoFocus
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewFolderOpen(false)}>
              Annuleren
            </Button>
            <Button
              onClick={submitNewFolder}
              disabled={!newFolderName.trim()}
              className="bg-[#2563EB] hover:bg-[#1D4ED8]"
            >
              Aanmaken
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rename dialog */}
      <Dialog open={!!renameTarget} onOpenChange={(open) => !open && setRenameTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="sf-heading">Hernoemen</DialogTitle>
            <DialogDescription>
              Hernoem &quot;{renameTarget?.name ?? ''}&quot;.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            placeholder="Nieuwe naam"
            onKeyDown={(e) => {
              if (e.key === 'Enter') submitRename();
            }}
            autoFocus
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameTarget(null)}>
              Annuleren
            </Button>
            <Button
              onClick={submitRename}
              disabled={!renameValue.trim()}
              className="bg-[#2563EB] hover:bg-[#1D4ED8]"
            >
              Bevestigen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ============ CURSOR-POSITIONED CONTEXT MENU ============ */}
      <ContextMenu
        open={ctxMenu.state.open}
        x={ctxMenu.state.x}
        y={ctxMenu.state.y}
        onClose={ctxMenu.close}
        items={
          ctxMenu.state.target
            ? buildContextMenuItems(
                ctxMenu.state.target,
                view === 'trash',
                handleAction
              )
            : []
        }
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Context menu items builder                                          */
/* ------------------------------------------------------------------ */

function buildContextMenuItems(
  node: FileNode,
  isTrashView: boolean,
  handleAction: (
    action:
      | 'rename'
      | 'share'
      | 'download'
      | 'trash'
      | 'restore'
      | 'delete'
      | 'index'
      | 'open',
    node: FileNode
  ) => void
): ContextMenuItem[] {
  const isFolder = node.type === 'FOLDER';
  const items: ContextMenuItem[] = [];

  if (!isFolder) {
    items.push({
      key: 'open',
      label: 'Openen',
      icon: <ImageIcon className="h-[0.875rem] w-[0.875rem]" />,
      onClick: () => handleAction('open', node),
    });
    if (!isTrashView) {
      items.push({
        key: 'share',
        label: 'Delen',
        icon: <Share2 className="h-[0.875rem] w-[0.875rem]" />,
        onClick: () => handleAction('share', node),
      });
    }
    items.push({
      key: 'download',
      label: 'Download',
      icon: <Download className="h-[0.875rem] w-[0.875rem]" />,
      onClick: () => handleAction('download', node),
    });
    if (!isTrashView) {
      items.push({
        key: 'index',
        label: 'Indexeren voor AI',
        icon: <Sparkles className="h-[0.875rem] w-[0.875rem]" />,
        onClick: () => handleAction('index', node),
      });
    }
  }

  if (!isTrashView) {
    items.push({
      key: 'rename',
      label: 'Hernoemen',
      icon: <Pencil className="h-[0.875rem] w-[0.875rem]" />,
      onClick: () => handleAction('rename', node),
    });
    items.push({
      key: 'trash',
      label: 'Naar prullenbak',
      icon: <Trash2 className="h-[0.875rem] w-[0.875rem]" />,
      destructive: true,
      onClick: () => handleAction('trash', node),
    });
  } else {
    items.push({
      key: 'restore',
      label: 'Herstellen',
      icon: <RotateCcw className="h-[0.875rem] w-[0.875rem]" />,
      onClick: () => handleAction('restore', node),
    });
    items.push({
      key: 'delete',
      label: 'Definitief verwijderen',
      icon: <Trash2 className="h-[0.875rem] w-[0.875rem]" />,
      destructive: true,
      onClick: () => handleAction('delete', node),
    });
  }

  return items;
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                             */
/* ------------------------------------------------------------------ */

function normalizeTree(nodes: FileNode[]): FileNode[] {
  return nodes.map((n) => ({
    ...n,
    tags: typeof n.tags === 'string' ? n.tags : '',
    children: n.children ? normalizeTree(n.children) : [],
  }));
}
