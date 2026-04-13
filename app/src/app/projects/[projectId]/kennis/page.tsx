'use client';

/**
 * /projects/[projectId]/kennis — link KnowledgeFiles to a project.
 *
 * Backend: /api/projects/[id]/knowledge GET/POST/DELETE,
 *          /api/knowledge/search-for-mention GET (used as picker source)
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import {
  BookOpen,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import {
  formatBytes,
  formatRelativeTime,
  getFileColor,
  getFileExtension,
} from '@/lib/knowledge/file-utils';

interface ProjectKnowledgeLink {
  id: string;
  priority: number;
  visibility: string;
  knowledgeFile: {
    id: string;
    name: string;
    path: string;
    type: string;
    mimeType: string | null;
    sizeBytes: number | null;
    updatedAt: string;
  };
  addedBy?: { id: string; name: string | null; email: string } | null;
  createdAt: string;
}

interface MentionResult {
  id: string;
  name: string;
  path: string;
  tags: string;
  mimeType?: string | null;
}

export default function ProjectKnowledgePage() {
  const params = useParams();
  const projectId = params.projectId as string;
  const [links, setLinks] = useState<ProjectKnowledgeLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');
  const [pickerResults, setPickerResults] = useState<MentionResult[]>([]);

  const fetchLinks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/knowledge`);
      if (res.ok) setLinks(await res.json());
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    fetchLinks();
  }, [fetchLinks]);

  // Live search the picker
  useEffect(() => {
    if (!pickerOpen) return;
    const t = setTimeout(async () => {
      const res = await fetch(
        `/api/knowledge/search-for-mention?q=${encodeURIComponent(pickerQuery)}`
      );
      if (res.ok) {
        const data = (await res.json()) as MentionResult[];
        setPickerResults(data);
      }
    }, 200);
    return () => clearTimeout(t);
  }, [pickerOpen, pickerQuery]);

  async function linkFile(fileId: string) {
    await fetch(`/api/projects/${projectId}/knowledge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ knowledgeFileId: fileId }),
    });
    await fetchLinks();
  }

  async function unlinkFile(fileId: string) {
    await fetch(
      `/api/projects/${projectId}/knowledge?fileId=${fileId}`,
      { method: 'DELETE' }
    );
    await fetchLinks();
  }

  const linkedIds = useMemo(
    () => new Set(links.map((l) => l.knowledgeFile.id)),
    [links]
  );

  return (
    <div className="h-full overflow-auto px-[1.5rem] py-[1.25rem]">
      <div className="flex items-center justify-between mb-[1rem]">
        <div>
          <h2 className="text-xl font-semibold m-0">Project kennis</h2>
          <p className="text-[0.8125rem] text-gray-primary m-0 mt-[0.125rem]">
            Documenten die agents en medewerkers mogen gebruiken bij dit project.
          </p>
        </div>
        <Button onClick={() => setPickerOpen(true)}>
          <Plus className="h-[0.875rem] w-[0.875rem] mr-[0.25rem]" />
          Document koppelen
        </Button>
      </div>

      {loading ? (
        <p className="text-[0.875rem] text-gray-primary py-[2rem] text-center">
          Laden…
        </p>
      ) : links.length === 0 ? (
        <div className="border-2 border-dashed border-gray-third rounded-md py-[3rem] text-center">
          <BookOpen className="mx-auto h-[2rem] w-[2rem] text-gray-primary opacity-60" />
          <p className="mt-[0.75rem] text-[0.875rem] text-gray-primary">
            Nog geen documenten gekoppeld. Klik op{' '}
            <strong>Document koppelen</strong> om er een uit de kennisbank te
            selecteren.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-[1rem]">
          {links.map((link) => (
            <KnowledgeCard
              key={link.id}
              link={link}
              onUnlink={() => unlinkFile(link.knowledgeFile.id)}
            />
          ))}
        </div>
      )}

      {/* Picker dialog */}
      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent className="max-w-[36rem]">
          <DialogHeader>
            <DialogTitle>Document koppelen</DialogTitle>
            <DialogDescription>
              Zoek in de kennisbank en kies welke documenten dit project mag
              gebruiken.
            </DialogDescription>
          </DialogHeader>
          <div className="relative">
            <Search className="absolute left-[0.75rem] top-1/2 -translate-y-1/2 h-[0.875rem] w-[0.875rem] text-gray-primary" />
            <Input
              autoFocus
              value={pickerQuery}
              onChange={(e) => setPickerQuery(e.target.value)}
              placeholder="Zoek op naam of tag…"
              className="pl-[2rem]"
            />
          </div>
          <div className="max-h-[20rem] overflow-y-auto space-y-[0.25rem] mt-[0.5rem]">
            {pickerResults.length === 0 ? (
              <p className="text-[0.75rem] text-gray-primary text-center py-[1.5rem]">
                {pickerQuery
                  ? 'Geen documenten gevonden.'
                  : 'Type om te zoeken in de kennisbank.'}
              </p>
            ) : (
              pickerResults.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => linkFile(r.id)}
                  disabled={linkedIds.has(r.id)}
                  className={cn(
                    'w-full text-left flex items-center gap-[0.5rem] px-[0.5rem] py-[0.5rem] rounded-md transition-colors',
                    linkedIds.has(r.id)
                      ? 'opacity-40 cursor-not-allowed'
                      : 'hover:bg-white-hover cursor-pointer'
                  )}
                >
                  <span
                    className="h-[1.5rem] w-[1.5rem] rounded shrink-0 flex items-center justify-center text-white text-[0.6rem] font-bold"
                    style={{ background: getFileColor(r.name) }}
                  >
                    {getFileExtension(r.name, 3)}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="text-[0.8125rem] font-medium truncate">
                      {r.name}
                    </div>
                    <div className="text-[0.6875rem] text-gray-primary truncate">
                      {r.path}
                    </div>
                  </div>
                  {linkedIds.has(r.id) && (
                    <span className="text-[0.625rem] text-primary">
                      Gekoppeld
                    </span>
                  )}
                </button>
              ))
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPickerOpen(false)}>
              Sluiten
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function KnowledgeCard({
  link,
  onUnlink,
}: {
  link: ProjectKnowledgeLink;
  onUnlink: () => void;
}) {
  const file = link.knowledgeFile;
  const ext = getFileExtension(file.name, 4);
  const color = getFileColor(file.name);
  return (
    <div className="border border-gray-third rounded-md bg-white p-[0.75rem] flex flex-col gap-[0.5rem]">
      <div className="flex items-start justify-between gap-[0.25rem]">
        <span
          className="h-[2rem] w-[2rem] rounded-md flex items-center justify-center text-white text-[0.625rem] font-bold"
          style={{ background: color }}
        >
          {ext}
        </span>
        <button
          type="button"
          onClick={onUnlink}
          className="text-gray-primary hover:text-destructive p-[0.125rem]"
          title="Loskoppelen"
        >
          <Trash2 className="h-[0.75rem] w-[0.75rem]" />
        </button>
      </div>
      <div>
        <a
          href={`/knowledge`}
          className="text-[0.8125rem] font-medium line-clamp-2 hover:text-primary"
        >
          {file.name}
        </a>
        <div className="text-[0.6875rem] text-gray-primary truncate mt-[0.125rem]">
          {file.path}
        </div>
      </div>
      <div className="flex items-center justify-between text-[0.625rem] text-gray-primary mt-auto pt-[0.25rem] border-t">
        <span>{formatBytes(file.sizeBytes)}</span>
        <span>{formatRelativeTime(file.updatedAt)}</span>
      </div>
    </div>
  );
}
