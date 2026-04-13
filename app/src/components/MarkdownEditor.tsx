'use client';

import {
  forwardRef,
  useImperativeHandle,
  useRef,
  useState,
  type DragEvent,
} from 'react';
import { cn } from '@/lib/utils';

export interface MentionOption {
  id: string;
  name: string;
  kind?: 'agent' | 'project';
  agentId?: string;
  agentIcon?: string | null;
  projectId?: string;
  projectColor?: string | null;
}

interface MarkdownEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  contentClassName?: string;
  onBlur?: () => void;
  imageUploadHandler?: (file: File) => Promise<string>;
  bordered?: boolean;
  mentions?: MentionOption[];
  onSubmit?: () => void;
}

export interface MarkdownEditorRef {
  focus: () => void;
}

async function insertImage(
  file: File,
  imageUploadHandler: (file: File) => Promise<string>,
  current: string,
  setValue: (value: string) => void,
) {
  const url = await imageUploadHandler(file);
  const safeName = file.name.replace(/[[\]]/g, '\\$&');
  const markdown = `![${safeName}](${url})`;
  setValue(current ? `${current}\n\n${markdown}` : markdown);
}

export const MarkdownEditor = forwardRef<MarkdownEditorRef, MarkdownEditorProps>(function MarkdownEditor({
  value,
  onChange,
  placeholder,
  className,
  contentClassName,
  onBlur,
  imageUploadHandler,
  bordered = true,
  onSubmit,
}: MarkdownEditorProps, forwardedRef) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  useImperativeHandle(forwardedRef, () => ({
    focus: () => {
      textareaRef.current?.focus();
    },
  }));

  const handleFile = async (file: File) => {
    if (!imageUploadHandler) return;
    try {
      setUploadError(null);
      await insertImage(file, imageUploadHandler, value, onChange);
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : 'Upload failed');
    }
  };

  return (
    <div
      className={cn(
        'rounded-md',
        bordered && 'border border-border',
        isDragOver && 'border-primary bg-primary/5',
        className,
      )}
      onDragOver={(event: DragEvent<HTMLDivElement>) => {
        if (!imageUploadHandler) return;
        event.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={(event) => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
        setIsDragOver(false);
      }}
      onDrop={async (event: DragEvent<HTMLDivElement>) => {
        if (!imageUploadHandler) return;
        event.preventDefault();
        setIsDragOver(false);
        const file = event.dataTransfer.files?.[0];
        if (file) {
          await handleFile(file);
        }
      }}
    >
      <textarea
        ref={textareaRef}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        onBlur={onBlur}
        onKeyDown={(event) => {
          if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
            event.preventDefault();
            onSubmit?.();
          }
        }}
        onPaste={async (event) => {
          if (!imageUploadHandler) return;
          const item = Array.from(event.clipboardData.items).find((entry) => entry.type.startsWith('image/'));
          if (item) {
            const file = item.getAsFile();
            if (file) {
              event.preventDefault();
              await handleFile(file);
            }
          }
        }}
        className={cn(
          'w-full min-h-[4rem] bg-transparent px-3 py-2 text-sm outline-none resize-y',
          contentClassName,
        )}
      />
      {uploadError && (
        <div className="px-3 pb-2 text-xs text-destructive">{uploadError}</div>
      )}
    </div>
  );
});
