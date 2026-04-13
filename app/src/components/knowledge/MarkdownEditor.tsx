'use client';

/**
 * MarkdownEditor — WYSIWYG markdown editor for the Knowledge / Drive viewer.
 *
 * Built on @mdxeditor/editor (MIT, Petyo Ivanov), the best open-source
 * Notion / Google Docs style markdown editor for React. We deliberately do
 * not roll our own — MDXEditor round-trips through real markdown source
 * and ships a polished toolbar plugin set.
 *
 * Wiring:
 *   - GET  /api/knowledge/documents?id=...   -> initial content
 *   - PUT  /api/knowledge/documents          -> debounced auto-save
 *
 * The PUT endpoint already handles both legacy inline-content rows and
 * storage-backed uploaded markdown files (it writes the new bytes back
 * to the same storage key).
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import '@mdxeditor/editor/style.css';

// MDXEditor pulls in heavy code (Lexical, ProseMirror plugins).
// Load it client-only via dynamic import so the page bundle stays small.
const MDXEditorClient = dynamic(() => import('./MarkdownEditorClient'), {
  ssr: false,
  loading: () => (
    <div className="text-[0.8125rem] text-gray-primary p-[1rem]">
      Editor laden...
    </div>
  ),
});

export interface MarkdownEditorProps {
  fileId: string;
  initialName?: string;
}

interface DocResponse {
  id: string;
  name: string;
  content: string | null;
  tags: string;
  mimeType: string | null;
}

export function MarkdownEditor({ fileId, initialName }: MarkdownEditorProps) {
  const [doc, setDoc] = useState<DocResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>(
    'idle'
  );
  const [error, setError] = useState<string | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedContent = useRef<string>('');

  // Load
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(`/api/knowledge/documents?id=${fileId}`)
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error ?? `HTTP ${res.status}`);
        }
        return (await res.json()) as DocResponse;
      })
      .then((data) => {
        if (cancelled) return;
        setDoc(data);
        lastSavedContent.current = data.content ?? '';
      })
      .catch((err) => {
        if (cancelled) return;
        setError((err as Error).message);
      })
      .finally(() => {
        if (cancelled) return;
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fileId]);

  // Debounced save
  const scheduleSave = useCallback(
    (content: string, name?: string) => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(async () => {
        if (content === lastSavedContent.current && !name) return;
        setSaveStatus('saving');
        try {
          const res = await fetch('/api/knowledge/documents', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              id: fileId,
              content,
              ...(name ? { name } : {}),
            }),
          });
          if (!res.ok) {
            const body = await res.json().catch(() => ({}));
            throw new Error(body.error ?? `HTTP ${res.status}`);
          }
          lastSavedContent.current = content;
          setSaveStatus('saved');
        } catch (err) {
          console.error('[MarkdownEditor] save failed:', err);
          setSaveStatus('error');
          setError((err as Error).message);
        }
      }, 1200);
    },
    [fileId]
  );

  if (loading) {
    return (
      <div className="text-[0.8125rem] text-gray-primary p-[1rem]">
        Document laden...
      </div>
    );
  }
  if (error) {
    return (
      <div className="text-[0.8125rem] text-red-500 p-[1rem]">
        Fout: {error}
      </div>
    );
  }
  if (!doc) return null;

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between border-b border-gray-third px-[1rem] py-[0.5rem] bg-white">
        <div className="flex items-center gap-[0.5rem] text-[0.8125rem]">
          <span className="font-medium">{doc.name ?? initialName}</span>
        </div>
        {/* Save status only — close button is the native Dialog X. */}
        <div className="flex items-center gap-[0.75rem] text-[0.75rem] text-gray-primary pr-[2rem]">
          <span
            className={
              saveStatus === 'saving'
                ? 'text-primary'
                : saveStatus === 'error'
                  ? 'text-red-500'
                  : 'text-gray-primary'
            }
          >
            {saveStatus === 'saving'
              ? 'Opslaan…'
              : saveStatus === 'saved'
                ? 'Opgeslagen'
                : saveStatus === 'error'
                  ? 'Opslaan mislukt'
                  : 'Klaar om te bewerken'}
          </span>
        </div>
      </div>
      <div className="flex-1 overflow-auto bg-white">
        <MDXEditorClient
          markdown={doc.content ?? ''}
          onChange={(md: string) => scheduleSave(md)}
        />
      </div>
    </div>
  );
}
