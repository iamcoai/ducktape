'use client';

/**
 * MediaViewer — adapted from myDrive's PhotoViewerPopup
 *   mydrive-reference/src/components/PhotoViewerPopup/PhotoViewerPopup.tsx
 *
 * Differences:
 *   - Uses ShadCN Dialog
 *   - Switches between <img>, <video>, <audio>, <iframe> based on mimeType
 *   - All content streamed via /api/knowledge/download/[id] (range-aware)
 */

import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Download, ExternalLink } from 'lucide-react';
import { MarkdownEditor } from './MarkdownEditor';

interface MediaFile {
  id: string;
  name: string;
  mimeType?: string | null;
}

const MARKDOWN_NAME = /\.(md|markdown|txt)$/i;
function isMarkdownLike(file: MediaFile): boolean {
  const mt = file.mimeType ?? '';
  if (mt.startsWith('text/markdown')) return true;
  if (mt === 'text/plain') return true;
  if (mt === 'text/x-markdown') return true;
  return MARKDOWN_NAME.test(file.name);
}

interface MediaViewerProps {
  file: MediaFile | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function MediaViewer({ file, open, onOpenChange }: MediaViewerProps) {
  if (!file) return null;
  const url = `/api/knowledge/download/${file.id}`;
  const downloadUrl = `${url}?download=1`;
  const mime = file.mimeType ?? '';
  const isImage = mime.startsWith('image/');
  const isVideo = mime.startsWith('video/');
  const isAudio = mime.startsWith('audio/');
  const isPdf = mime === 'application/pdf';
  const isMarkdown = isMarkdownLike(file);
  const isOtherText =
    !isMarkdown &&
    (mime.startsWith('text/') ||
      mime === 'application/json' ||
      mime === 'application/xml');

  // Markdown gets a full-screen WYSIWYG editor (Google Docs / Notion style)
  // via @mdxeditor/editor. No iframe, no preview-only mode.
  if (isMarkdown) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-[72rem] w-[92vw] h-[88vh] p-0 overflow-hidden flex flex-col gap-0">
          <DialogTitle className="sr-only">{file.name}</DialogTitle>
          <MarkdownEditor fileId={file.id} initialName={file.name} />
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[64rem] max-h-[90vh] overflow-hidden">
        <DialogTitle className="text-[0.875rem]">{file.name}</DialogTitle>
        <div className="flex items-center justify-end gap-[0.5rem]">
          <Button asChild variant="ghost" size="sm">
            <a href={url} target="_blank" rel="noreferrer">
              <ExternalLink className="mr-[0.25rem] h-[0.875rem] w-[0.875rem]" />
              Open in tab
            </a>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <a href={downloadUrl}>
              <Download className="mr-[0.25rem] h-[0.875rem] w-[0.875rem]" />
              Download
            </a>
          </Button>
        </div>
        <div className="flex max-h-[70vh] items-center justify-center overflow-auto rounded-[var(--radius)] bg-black/5 dark:bg-white/5 p-[1rem]">
          {isImage && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt={file.name} className="max-h-[68vh] max-w-full" />
          )}
          {isVideo && (
            <video controls className="max-h-[68vh] max-w-full" src={url} />
          )}
          {isAudio && <audio controls src={url} className="w-full" />}
          {isPdf && (
            <iframe
              src={url}
              className="h-[68vh] w-full rounded border bg-white"
              title={file.name}
            />
          )}
          {isOtherText && (
            <iframe
              src={url}
              className="h-[68vh] w-full rounded border bg-white"
              title={file.name}
            />
          )}
          {!isImage && !isVideo && !isAudio && !isPdf && !isOtherText && (
            <div className="text-center text-[0.8125rem] text-muted-foreground">
              Geen voorvertoning beschikbaar voor dit bestandstype.
              <br />
              <a className="underline" href={downloadUrl}>
                Download
              </a>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
