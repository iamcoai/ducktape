'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { X, Save, FileText, History, Loader2, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';

interface Version {
  id: string;
  version: number;
  name: string;
  editedBy: { name: string | null; email: string };
  source: string;
  createdAt: string;
}

interface Props {
  documentId: string;
  sessionId: string;
  onClose: () => void;
}

export function DocumentSidePanel({ documentId, sessionId, onClose }: Props) {
  const [doc, setDoc] = useState<{
    id: string; name: string; content: string; tags: string; path: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [editName, setEditName] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editTags, setEditTags] = useState('');
  const [showVersions, setShowVersions] = useState(false);
  const [versions, setVersions] = useState<Version[]>([]);
  const [versionsLoading, setVersionsLoading] = useState(false);

  const saveTimer = useRef<NodeJS.Timeout>(undefined);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`/api/knowledge/documents?id=${documentId}`);
        if (res.ok) {
          const data = await res.json();
          setDoc(data);
          setEditName(data.name);
          setEditContent(data.content || '');
          setEditTags(data.tags || '');
        }
      } catch {
        // error
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [documentId]);

  const handleSave = useCallback(async () => {
    if (!doc) return;
    setSaving(true);
    try {
      const res = await fetch('/api/knowledge/documents', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: doc.id,
          name: editName,
          content: editContent,
          tags: editTags,
          source: 'CHAT',
          sessionId,
        }),
      });
      if (res.ok) {
        const updated = await res.json();
        setDoc(updated);
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
      }
    } catch {
      // error
    } finally {
      setSaving(false);
    }
  }, [doc, editName, editContent, editTags, sessionId]);

  // Auto-save with debounce
  useEffect(() => {
    if (!doc) return;
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      if (editContent !== (doc.content || '') || editName !== doc.name || editTags !== (doc.tags || '')) {
        handleSave();
      }
    }, 2000);
    return () => clearTimeout(saveTimer.current);
  }, [editContent, editName, editTags, doc, handleSave]);

  async function loadVersions() {
    setShowVersions(true);
    setVersionsLoading(true);
    try {
      const res = await fetch(`/api/knowledge/documents/${documentId}/versions`);
      if (res.ok) setVersions(await res.json());
    } catch {
      // error
    } finally {
      setVersionsLoading(false);
    }
  }

  return (
    <div className="w-[22rem] border-l bg-background flex flex-col h-full shrink-0">
      {/* Header */}
      <div className="flex items-center justify-between px-[0.75rem] py-[0.5rem] border-b">
        <div className="flex items-center gap-[0.375rem] text-[0.875rem] font-medium">
          <FileText className="h-[0.875rem] w-[0.875rem]" />
          Document
        </div>
        <div className="flex items-center gap-[0.25rem]">
          <Button variant="ghost" size="icon" className="h-[1.75rem] w-[1.75rem]" onClick={loadVersions} title="Version history">
            <History className="h-[0.75rem] w-[0.75rem]" />
          </Button>
          <Button variant="ghost" size="icon" className="h-[1.75rem] w-[1.75rem]" onClick={onClose}>
            <X className="h-[0.75rem] w-[0.75rem]" />
          </Button>
        </div>
      </div>

      {loading && (
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="h-[1.25rem] w-[1.25rem] animate-spin text-muted-foreground" />
        </div>
      )}

      {!loading && doc && !showVersions && (
        <ScrollArea className="flex-1">
          <div className="p-[0.75rem] flex flex-col gap-[0.75rem]">
            {/* Name */}
            <div>
              <label className="text-[0.6875rem] text-muted-foreground font-medium mb-[0.25rem] block">Name</label>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="h-[2rem] text-[0.8125rem]"
              />
            </div>

            {/* Tags */}
            <div>
              <label className="text-[0.6875rem] text-muted-foreground font-medium mb-[0.25rem] block">Tags</label>
              <div className="flex flex-wrap gap-[0.25rem] mb-[0.25rem]">
                {editTags.split(',').filter(Boolean).map((tag) => (
                  <Badge key={tag} variant="outline" className="text-[0.625rem]">{tag.trim()}</Badge>
                ))}
              </div>
              <Input
                value={editTags}
                onChange={(e) => setEditTags(e.target.value)}
                placeholder="tag1, tag2, ..."
                className="h-[1.75rem] text-[0.75rem]"
              />
            </div>

            {/* Content */}
            <div>
              <label className="text-[0.6875rem] text-muted-foreground font-medium mb-[0.25rem] block">Content</label>
              <Textarea
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                className="min-h-[16rem] text-[0.8125rem] font-mono"
                placeholder="Document content..."
              />
            </div>

            {/* Save button */}
            <Button onClick={handleSave} disabled={saving} size="sm" className="gap-[0.375rem]">
              {saving ? <Loader2 className="h-[0.75rem] w-[0.75rem] animate-spin" /> :
               saved ? <CheckCircle2 className="h-[0.75rem] w-[0.75rem] text-green-400" /> :
               <Save className="h-[0.75rem] w-[0.75rem]" />}
              {saving ? 'Saving...' : saved ? 'Saved!' : 'Save'}
            </Button>

            <p className="text-[0.625rem] text-muted-foreground">
              Auto-saves after 2 seconds of inactivity. Edits are versioned.
            </p>
          </div>
        </ScrollArea>
      )}

      {/* Version history */}
      {!loading && showVersions && (
        <ScrollArea className="flex-1">
          <div className="p-[0.75rem]">
            <div className="flex items-center justify-between mb-[0.75rem]">
              <h3 className="text-[0.875rem] font-medium">Version History</h3>
              <Button variant="ghost" size="sm" onClick={() => setShowVersions(false)}>Back</Button>
            </div>

            {versionsLoading && (
              <div className="flex justify-center py-[2rem]">
                <Loader2 className="h-[1rem] w-[1rem] animate-spin text-muted-foreground" />
              </div>
            )}

            {!versionsLoading && versions.length === 0 && (
              <p className="text-[0.8125rem] text-muted-foreground text-center py-[2rem]">No version history yet</p>
            )}

            {versions.map((v) => (
              <div key={v.id} className="border rounded-[var(--radius)] p-[0.5rem] mb-[0.5rem]">
                <div className="flex items-center justify-between">
                  <span className="text-[0.8125rem] font-medium">v{v.version}</span>
                  <Badge variant="outline" className="text-[0.5625rem]">{v.source}</Badge>
                </div>
                <div className="text-[0.6875rem] text-muted-foreground mt-[0.125rem]">
                  {v.editedBy.name || v.editedBy.email} &middot; {new Date(v.createdAt).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      )}
    </div>
  );
}
