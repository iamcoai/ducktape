'use client';

/**
 * ViewSelector — full Attio-style saved view dropdown:
 *  - search input at the top filters the list
 *  - each row has a per-view ⋯ menu with Hernoemen / Dupliceren /
 *    Verwijderen actions (default views can't be deleted)
 *  - "+ Nieuwe view" entry at the bottom opens CreateViewModal which
 *    asks for a view type (Table or Kanban) plus a name
 *  - rename happens inline in-place by swapping the row label for an input
 *
 * Click-outside is handled by a document mousedown listener (not onBlur)
 * so clicking on inner action buttons doesn't accidentally close.
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  LayoutGrid,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Table2,
  Trash2,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export type SavedViewType = 'table' | 'kanban';

export type SavedView = {
  id: string;
  name: string;
  objectType: string;
  type: SavedViewType;
  groupBy: string | null;
  isDefault: boolean;
  visibleAttributeIds: string;
  filters: string | null;
  sort: string | null;
};

interface Props {
  views: SavedView[];
  activeViewId: string | null;
  onPick: (viewId: string) => void;
  onCreate: (name: string, type: SavedViewType) => Promise<void>;
  onRename: (viewId: string, name: string) => Promise<void>;
  onDuplicate: (viewId: string) => Promise<void>;
  onDelete: (viewId: string) => Promise<void>;
}

export function ViewSelector({
  views,
  activeViewId,
  onPick,
  onCreate,
  onRename,
  onDuplicate,
  onDelete,
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [openMenuFor, setOpenMenuFor] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  const wrapperRef = useRef<HTMLDivElement>(null);
  const active = views.find((v) => v.id === activeViewId) ?? views[0];

  // Click-outside closes the dropdown (and any nested per-row menu)
  useEffect(() => {
    if (!open) return;
    function onPointer(e: MouseEvent) {
      if (!wrapperRef.current) return;
      if (wrapperRef.current.contains(e.target as Node)) return;
      setOpen(false);
      setOpenMenuFor(null);
      setRenamingId(null);
    }
    const id = window.setTimeout(() => {
      document.addEventListener('mousedown', onPointer);
    }, 0);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener('mousedown', onPointer);
    };
  }, [open]);

  const filteredViews = query.trim()
    ? views.filter((v) => v.name.toLowerCase().includes(query.trim().toLowerCase()))
    : views;

  function startRename(v: SavedView) {
    setRenamingId(v.id);
    setRenameValue(v.name);
    setOpenMenuFor(null);
  }

  async function commitRename() {
    if (!renamingId) return;
    const next = renameValue.trim();
    const current = views.find((v) => v.id === renamingId);
    if (next && current && next !== current.name) {
      await onRename(renamingId, next);
    }
    setRenamingId(null);
  }

  return (
    <>
      <div className="relative" ref={wrapperRef}>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-[0.375rem] px-[0.625rem] py-[0.375rem] rounded-md bg-[#f6f5fd] hover:bg-[#ebe9f9] text-[0.8125rem] font-medium text-[#212b36]"
        >
          {active?.type === 'kanban' ? (
            <LayoutGrid className="h-[0.875rem] w-[0.875rem] text-gray-primary" />
          ) : (
            <Table2 className="h-[0.875rem] w-[0.875rem] text-gray-primary" />
          )}
          <span className="truncate max-w-[12rem]">{active?.name ?? 'Views'}</span>
          <ChevronDown className="h-[0.75rem] w-[0.75rem] text-gray-primary" />
        </button>

        {open && (
          <div className="absolute left-0 top-full mt-[0.25rem] z-40 w-[20rem] bg-white border border-gray-third rounded-md shadow-lg py-[0.25rem]">
            {/* Search */}
            <div className="relative px-[0.5rem] py-[0.25rem]">
              <Search className="absolute left-[1rem] top-1/2 -translate-y-1/2 h-[0.875rem] w-[0.875rem] text-gray-primary pointer-events-none" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Zoek views..."
                className="w-full pl-[1.75rem] pr-[0.5rem] py-[0.375rem] text-[0.8125rem] bg-[#f6f5fd] border-0 rounded-md outline-none"
              />
            </div>

            {/* Views list */}
            <div className="max-h-[16rem] overflow-y-auto">
              {filteredViews.length === 0 ? (
                <p className="text-[0.75rem] text-gray-primary text-center py-[0.75rem] m-0">
                  Geen views gevonden.
                </p>
              ) : (
                filteredViews.map((v) => {
                  const isActive = v.id === activeViewId;
                  const isRenaming = renamingId === v.id;
                  const TypeIcon = v.type === 'kanban' ? LayoutGrid : Table2;
                  return (
                    <div
                      key={v.id}
                      className={cn(
                        'group relative flex items-center gap-[0.375rem] px-[0.5rem] py-[0.375rem] text-[0.8125rem] text-[#212b36]',
                        !isRenaming && 'hover:bg-[#f6f5fd]'
                      )}
                    >
                      <Check
                        className={cn(
                          'h-[0.875rem] w-[0.875rem] shrink-0',
                          isActive ? 'text-primary' : 'text-transparent'
                        )}
                      />
                      <TypeIcon className="h-[0.8125rem] w-[0.8125rem] shrink-0 text-gray-primary" />
                      {isRenaming ? (
                        <input
                          autoFocus
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onBlur={commitRename}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              commitRename();
                            }
                            if (e.key === 'Escape') {
                              setRenamingId(null);
                            }
                          }}
                          className="flex-1 min-w-0 bg-white border border-primary rounded-sm px-[0.375rem] py-[0.125rem] text-[0.8125rem] outline-none"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            onPick(v.id);
                            setOpen(false);
                          }}
                          className="flex-1 min-w-0 text-left truncate"
                        >
                          {v.name}
                        </button>
                      )}
                      {v.isDefault && !isRenaming && (
                        <span className="text-[0.5625rem] text-gray-primary uppercase">
                          default
                        </span>
                      )}
                      {!isRenaming && (
                        <button
                          type="button"
                          onClick={() =>
                            setOpenMenuFor((id) => (id === v.id ? null : v.id))
                          }
                          className="text-gray-primary hover:text-[#212b36] opacity-0 group-hover:opacity-100"
                          title="Acties"
                        >
                          <MoreHorizontal className="h-[0.875rem] w-[0.875rem]" />
                        </button>
                      )}
                      {openMenuFor === v.id && (
                        <div className="absolute right-[0.5rem] top-full z-50 mt-[0.125rem] bg-white border border-gray-third rounded-md shadow-lg py-[0.25rem] min-w-[10rem]">
                          <button
                            type="button"
                            onClick={() => startRename(v)}
                            className="w-full px-[0.625rem] py-[0.375rem] text-left text-[0.75rem] hover:bg-[#f6f5fd] flex items-center gap-[0.5rem] text-[#212b36]"
                          >
                            <Pencil className="h-[0.75rem] w-[0.75rem]" />
                            Hernoemen
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuFor(null);
                              void onDuplicate(v.id);
                            }}
                            className="w-full px-[0.625rem] py-[0.375rem] text-left text-[0.75rem] hover:bg-[#f6f5fd] flex items-center gap-[0.5rem] text-[#212b36]"
                          >
                            <Copy className="h-[0.75rem] w-[0.75rem]" />
                            Dupliceren
                          </button>
                          {!v.isDefault && (
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuFor(null);
                                void onDelete(v.id);
                              }}
                              className="w-full px-[0.625rem] py-[0.375rem] text-left text-[0.75rem] hover:bg-red-50 text-destructive flex items-center gap-[0.5rem]"
                            >
                              <Trash2 className="h-[0.75rem] w-[0.75rem]" />
                              Verwijderen
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="border-t border-gray-third my-[0.25rem]" />
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setCreateOpen(true);
              }}
              className="flex items-center gap-[0.5rem] w-full px-[0.75rem] py-[0.5rem] text-[0.8125rem] text-primary hover:bg-[#f6f5fd]"
            >
              <Plus className="h-[0.875rem] w-[0.875rem]" />
              Nieuwe view
            </button>
          </div>
        )}
      </div>

      <CreateViewModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreate={onCreate}
      />
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Create View modal                                                  */
/* ------------------------------------------------------------------ */

function CreateViewModal({
  open,
  onOpenChange,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  onCreate: (name: string, type: SavedViewType) => Promise<void>;
}) {
  const [type, setType] = useState<SavedViewType>('table');
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);

  function reset() {
    setType('table');
    setName('');
    setCreating(false);
  }

  async function submit() {
    if (!name.trim()) return;
    setCreating(true);
    try {
      await onCreate(name.trim(), type);
      onOpenChange(false);
      reset();
    } finally {
      setCreating(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v);
        if (!v) reset();
      }}
    >
      <DialogContent className="max-w-[28rem]">
        <DialogHeader>
          <DialogTitle>Nieuwe view</DialogTitle>
          <DialogDescription>
            Maak een nieuwe perspectief op je companies. Filters, sortering en
            kolommen worden per view bewaard.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-[0.875rem]">
          <div>
            <label className="text-[0.75rem] text-gray-primary">View type</label>
            <div className="grid grid-cols-2 gap-[0.5rem] mt-[0.25rem]">
              <button
                type="button"
                onClick={() => setType('table')}
                className={cn(
                  'border rounded-md px-[0.75rem] py-[0.625rem] flex items-center gap-[0.5rem] text-[0.8125rem] font-medium transition-colors',
                  type === 'table'
                    ? 'border-primary bg-[#f6f5fd] text-primary'
                    : 'border-gray-third text-[#212b36] hover:border-primary'
                )}
              >
                <Table2 className="h-[1rem] w-[1rem]" />
                Tabel
              </button>
              <button
                type="button"
                onClick={() => setType('kanban')}
                className={cn(
                  'border rounded-md px-[0.75rem] py-[0.625rem] flex items-center gap-[0.5rem] text-[0.8125rem] font-medium transition-colors',
                  type === 'kanban'
                    ? 'border-primary bg-[#f6f5fd] text-primary'
                    : 'border-gray-third text-[#212b36] hover:border-primary'
                )}
              >
                <LayoutGrid className="h-[1rem] w-[1rem]" />
                Kanban
              </button>
            </div>
          </div>
          <div>
            <label className="text-[0.75rem] text-gray-primary">Naam</label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="bv. High value SaaS"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') submit();
              }}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Annuleren
          </Button>
          <Button onClick={submit} disabled={creating || !name.trim()}>
            {creating ? 'Aanmaken…' : 'Bevestig'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

