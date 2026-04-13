'use client';

/**
 * Uploader — drag & drop + click-to-upload widget.
 *
 * Adopted from myDrive's Uploader + UploadItem components
 *   mydrive-reference/src/components/Uploader/Uploader.tsx
 *   mydrive-reference/src/components/Uploader/UploadItem.tsx
 *
 * Differences:
 *   - Uses fetch directly instead of myDrive's chunked uploadFileAPI
 *   - One POST per file to /api/knowledge/upload
 *   - Native progress (XHR) so we can show a per-file progress bar
 */

import React, {
  useCallback,
  useImperativeHandle,
  useRef,
  useState,
  forwardRef,
} from 'react';
import { Upload, X, CheckCircle2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';

interface UploadItem {
  id: string;
  file: File;
  progress: number;
  status: 'pending' | 'uploading' | 'complete' | 'error';
  errorMessage?: string;
}

export interface UploaderHandle {
  /** Trigger the hidden file input. */
  openFilePicker: () => void;
}

interface UploaderProps {
  parentId?: string | null;
  onUploadComplete?: (file: { id: string; name: string; type: string }) => void;
  className?: string;
}

export const Uploader = forwardRef<UploaderHandle, UploaderProps>(
  function Uploader(
    { parentId = null, onUploadComplete, className },
    ref
  ) {
    const inputRef = useRef<HTMLInputElement>(null);
    const [items, setItems] = useState<UploadItem[]>([]);
    const [dragOver, setDragOver] = useState(false);

    useImperativeHandle(
      ref,
      () => ({
        openFilePicker: () => inputRef.current?.click(),
      }),
      []
    );

    const handleFiles = useCallback(
      async (fileList: FileList | File[]) => {
        const arr = Array.from(fileList);
        const newItems: UploadItem[] = arr.map((f) => ({
          id: `${f.name}-${f.size}-${Date.now()}-${Math.random()}`,
          file: f,
          progress: 0,
          status: 'pending',
        }));
        setItems((prev) => [...prev, ...newItems]);
        for (const item of newItems) {
          await uploadOne(item);
        }
      },
      [parentId]
    );

    const uploadOne = useCallback(
      async (item: UploadItem) => {
        return new Promise<void>((resolve) => {
          const xhr = new XMLHttpRequest();
          xhr.open('POST', '/api/knowledge/upload');
          xhr.upload.onprogress = (ev) => {
            if (ev.lengthComputable) {
              const pct = Math.round((ev.loaded / ev.total) * 100);
              setItems((prev) =>
                prev.map((it) =>
                  it.id === item.id
                    ? { ...it, status: 'uploading', progress: pct }
                    : it
                )
              );
            }
          };
          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              try {
                const created = JSON.parse(xhr.responseText) as {
                  id: string;
                  name: string;
                  type: string;
                };
                setItems((prev) =>
                  prev.map((it) =>
                    it.id === item.id
                      ? { ...it, status: 'complete', progress: 100 }
                      : it
                  )
                );
                onUploadComplete?.(created);
              } catch {
                markError(item.id, 'Invalid server response');
              }
            } else {
              let msg = `HTTP ${xhr.status}`;
              try {
                const body = JSON.parse(xhr.responseText);
                if (body?.error) msg = body.error;
              } catch {}
              markError(item.id, msg);
            }
            resolve();
          };
          xhr.onerror = () => {
            markError(item.id, 'Netwerkfout');
            resolve();
          };

          const fd = new FormData();
          fd.append('file', item.file, item.file.name);
          if (parentId) fd.append('parentId', parentId);
          xhr.send(fd);
        });
      },
      [onUploadComplete, parentId]
    );

    function markError(id: string, message: string) {
      setItems((prev) =>
        prev.map((it) =>
          it.id === id ? { ...it, status: 'error', errorMessage: message } : it
        )
      );
    }

    function clearCompleted() {
      setItems((prev) => prev.filter((it) => it.status !== 'complete'));
    }

    function dismiss(id: string) {
      setItems((prev) => prev.filter((it) => it.id !== id));
    }

    return (
      <div className={cn('flex flex-col gap-[0.5rem]', className)}>
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            if (e.dataTransfer.files.length > 0) {
              handleFiles(e.dataTransfer.files);
            }
          }}
          className={cn(
            'border-2 border-dashed rounded-[var(--radius)] px-[1rem] py-[1.25rem] text-center transition-colors cursor-pointer',
            dragOver
              ? 'border-primary bg-primary/5'
              : 'border-border hover:border-primary/40'
          )}
          onClick={() => inputRef.current?.click()}
        >
          <Upload className="mx-auto h-[1.25rem] w-[1.25rem] text-muted-foreground" />
          <p className="mt-[0.5rem] text-[0.8125rem] font-medium">
            Sleep bestanden hierheen of klik om te uploaden
          </p>
          <p className="mt-[0.25rem] text-[0.6875rem] text-muted-foreground">
            PDF, afbeeldingen, video, markdown — alles kan
          </p>
          <input
            ref={inputRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files) handleFiles(e.target.files);
              e.target.value = '';
            }}
          />
        </div>

        {items.length > 0 && (
          <div className="space-y-[0.25rem]">
            {items.map((item) => (
              <UploadRow key={item.id} item={item} onDismiss={dismiss} />
            ))}
            {items.some((it) => it.status === 'complete') && (
              <Button
                variant="ghost"
                size="sm"
                className="h-[1.5rem] text-[0.6875rem]"
                onClick={clearCompleted}
              >
                Verberg voltooide
              </Button>
            )}
          </div>
        )}
      </div>
    );
  }
);

function UploadRow({
  item,
  onDismiss,
}: {
  item: UploadItem;
  onDismiss: (id: string) => void;
}) {
  return (
    <div className="flex items-center gap-[0.5rem] rounded-[var(--radius)] border bg-card px-[0.5rem] py-[0.375rem]">
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-[0.5rem]">
          <span className="truncate text-[0.75rem] font-medium">
            {item.file.name}
          </span>
          <span className="text-[0.625rem] text-muted-foreground tabular-nums">
            {formatBytes(item.file.size)}
          </span>
        </div>
        <div className="mt-[0.25rem]">
          <Progress value={item.progress} className="h-[0.25rem]" />
        </div>
        {item.status === 'error' && (
          <p className="mt-[0.125rem] text-[0.625rem] text-destructive">
            {item.errorMessage}
          </p>
        )}
      </div>
      <div className="flex items-center">
        {item.status === 'complete' ? (
          <CheckCircle2 className="h-[0.875rem] w-[0.875rem] text-green-500" />
        ) : item.status === 'error' ? (
          <AlertCircle className="h-[0.875rem] w-[0.875rem] text-destructive" />
        ) : null}
        <button
          type="button"
          onClick={() => onDismiss(item.id)}
          className="ml-[0.25rem] rounded-sm p-[0.125rem] text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <X className="h-[0.75rem] w-[0.75rem]" />
        </button>
      </div>
    </div>
  );
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}
