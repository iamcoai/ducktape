'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { FileText, Search, Loader2 } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';

interface MentionDoc {
  id: string;
  name: string;
  path: string;
  tags: string;
}

interface Props {
  query: string;
  visible: boolean;
  onSelect: (doc: MentionDoc) => void;
  onClose: () => void;
}

export function DocumentMentionPopover({ query, visible, onSelect, onClose }: Props) {
  const [results, setResults] = useState<MentionDoc[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const fetchDocs = useCallback(async (q: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/knowledge/search-for-mention?q=${encodeURIComponent(q)}`);
      if (res.ok) {
        const data = await res.json();
        setResults(data);
        setSelectedIndex(0);
      }
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (visible) {
      fetchDocs(query);
    }
  }, [query, visible, fetchDocs]);

  useEffect(() => {
    if (!visible) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((i) => Math.min(i + 1, results.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((i) => Math.max(i - 1, 0));
      } else if (e.key === 'Enter' && results.length > 0) {
        e.preventDefault();
        onSelect(results[selectedIndex]);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [visible, results, selectedIndex, onSelect, onClose]);

  if (!visible) return null;

  return (
    <div
      ref={containerRef}
      className="absolute bottom-full left-0 mb-[0.5rem] w-[20rem] rounded-[var(--radius)] border bg-popover text-popover-foreground shadow-lg z-50"
    >
      <div className="flex items-center gap-[0.375rem] px-[0.75rem] py-[0.5rem] border-b text-[0.75rem] text-muted-foreground">
        <Search className="h-[0.75rem] w-[0.75rem]" />
        <span>Tag a document with @</span>
      </div>

      <ScrollArea className="max-h-[15rem]">
        {loading && (
          <div className="flex items-center justify-center py-[1.5rem]">
            <Loader2 className="h-[1rem] w-[1rem] animate-spin text-muted-foreground" />
          </div>
        )}

        {!loading && results.length === 0 && (
          <div className="text-center py-[1.5rem] text-[0.8125rem] text-muted-foreground">
            No documents found
          </div>
        )}

        {!loading && results.map((doc, i) => (
          <button
            key={doc.id}
            className={cn(
              'flex items-center gap-[0.5rem] w-full px-[0.75rem] py-[0.5rem] text-left text-[0.8125rem] transition-colors',
              i === selectedIndex ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/50'
            )}
            onClick={() => onSelect(doc)}
            onMouseEnter={() => setSelectedIndex(i)}
          >
            <FileText className="h-[0.875rem] w-[0.875rem] shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <div className="font-medium truncate">{doc.name}</div>
              <div className="text-[0.6875rem] text-muted-foreground truncate">{doc.path}</div>
            </div>
          </button>
        ))}
      </ScrollArea>
    </div>
  );
}
