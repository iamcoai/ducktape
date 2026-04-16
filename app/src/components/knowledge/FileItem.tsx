'use client';

/**
 * FileItem — COCREATORS Fortnite Design System
 *
 * Angled glass card with diagonal cut, sweep flash on hover,
 * file-extension color accent line, sf-* typography.
 */

import React, { memo, useMemo, useRef, useState } from 'react';
import { Clock, Play, MoreVertical, FileText } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  capitalize,
  formatBytes,
  formatRelativeTime,
  getFileColor,
  getFileExtension,
} from '@/lib/knowledge/file-utils';

export interface DriveFile {
  id: string;
  name: string;
  mimeType: string | null;
  sizeBytes: number | null;
  storageKey: string | null;
  thumbnailKey: string | null;
  createdAt: string;
  updatedAt: string;
}

interface FileItemProps {
  file: DriveFile;
  selected: boolean;
  multiSelected: boolean;
  listView: boolean;
  onClick: (file: DriveFile, modifierKey: boolean) => void;
  onContextMenu: (file: DriveFile, e: React.MouseEvent) => void;
  onDoubleClick?: (file: DriveFile) => void;
  onActionsClick?: (file: DriveFile, e: React.MouseEvent) => void;
}

export const FileItem = memo(function FileItem({
  file,
  selected,
  multiSelected,
  listView,
  onClick,
  onContextMenu,
  onDoubleClick,
  onActionsClick,
}: FileItemProps) {
  const [thumbLoaded, setThumbLoaded] = useState(false);
  const fileExtension = getFileExtension(file.name, listView ? 3 : 4);
  const imageColor = getFileColor(file.name);
  const formattedFilename = capitalize(file.name);
  const formattedDate = useMemo(
    () => formatRelativeTime(file.updatedAt),
    [file.updatedAt]
  );
  const lastClickRef = useRef(0);

  const isImage = !!file.mimeType?.startsWith('image/');
  const isVideo = !!file.mimeType?.startsWith('video/');
  const hasThumbnail = isImage && !!file.storageKey;
  const thumbnailURL = hasThumbnail
    ? `/api/knowledge/download/${file.id}`
    : null;

  const isActive = selected || multiSelected;

  function handleClick(e: React.MouseEvent<HTMLDivElement | HTMLTableRowElement>) {
    const modifierKey = e.metaKey || e.ctrlKey;
    onClick(file, modifierKey);
    const now = Date.now();
    if (!modifierKey && now - lastClickRef.current < 1500) {
      onDoubleClick?.(file);
    }
    lastClickRef.current = now;
  }

  function handleContext(e: React.MouseEvent<HTMLDivElement | HTMLTableRowElement>) {
    e.preventDefault();
    onContextMenu(file, e);
  }

  /* ---- LIST VIEW ---- */
  if (listView) {
    return (
      <tr
        className={cn(
          'group cursor-pointer transition-all duration-200',
          isActive
            ? 'bg-[var(--brand-primary-15)]'
            : 'hover:bg-[var(--brand-primary-5)]'
        )}
        onClick={handleClick}
        onContextMenu={handleContext}
      >
        <td className="py-[0.625rem] px-[1rem]">
          <div className="flex items-center gap-[0.75rem]">
            {/* Extension badge — angled */}
            <div
              className="h-[2rem] w-[2rem] rounded-[0.375rem] flex items-center justify-center shrink-0"
              style={{
                background: imageColor,
                clipPath: 'polygon(0 0, 100% 0, 100% calc(100% - 0.25rem), calc(100% - 0.25rem) 100%, 0 100%)',
              }}
            >
              <span className="sf-label text-white" style={{ fontSize: '0.5rem', letterSpacing: '0.04em' }}>
                {fileExtension}
              </span>
            </div>
            <span className={cn(
              'text-[0.8125rem] font-medium truncate max-w-[20rem] xl:max-w-[30rem]',
              isActive ? 'text-[var(--brand-primary)]' : 'text-slate-800'
            )}>
              {formattedFilename}
            </span>
          </div>
        </td>
        <td className="py-[0.625rem] px-[1rem] hidden md:table-cell">
          <span className="sf-mono text-[0.75rem] text-slate-400 block text-center">
            {formatBytes(file.sizeBytes)}
          </span>
        </td>
        <td className="py-[0.625rem] px-[1rem] hidden md:table-cell">
          <span className="sf-mono text-[0.75rem] text-slate-400 block text-center whitespace-nowrap">
            {formattedDate}
          </span>
        </td>
        <td className="py-[0.625rem] px-[0.5rem]">
          <div className="flex justify-center">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onActionsClick?.(file, e);
              }}
              className="p-[0.25rem] rounded-[0.375rem] text-slate-400 hover:text-[var(--brand-primary)] hover:bg-[var(--brand-primary-8)] transition-colors"
            >
              <MoreVertical className="w-[1rem] h-[1rem]" />
            </button>
          </div>
        </td>
      </tr>
    );
  }

  /* ---- GRID VIEW — Fortnite Angled Card ---- */
  return (
    <div
      className={cn(
        'sf-angled-card-sm group cursor-pointer',
        'flex flex-col h-[10.5rem] overflow-hidden',
        isActive && 'ring-2 ring-[var(--brand-primary)] ring-offset-1'
      )}
      style={{ '--card-color': imageColor } as React.CSSProperties}
      onClick={handleClick}
      onContextMenu={handleContext}
    >
      {/* Thumbnail / Icon area */}
      <div className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden bg-gradient-to-b from-white/60 to-white/30">
        {hasThumbnail && thumbnailURL ? (
          <>
            <div className={cn('w-full h-full', !thumbLoaded && 'hidden')}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className="object-cover w-full h-full"
                src={thumbnailURL}
                alt={file.name}
                onLoad={() => setThumbLoaded(true)}
              />
              {/* Gradient overlay on thumbnail for text readability */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/10 to-transparent" />
            </div>
            {isVideo && thumbLoaded && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-[2.5rem] h-[2.5rem] rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center">
                  <Play className="w-[1.25rem] h-[1.25rem] text-white ml-[0.125rem]" fill="white" />
                </div>
              </div>
            )}
            {!thumbLoaded && (
              <div className="sf-skeleton w-full h-full rounded-none" />
            )}
          </>
        ) : (
          /* No thumbnail — show file icon with extension color */
          <div className="flex flex-col items-center gap-[0.375rem]">
            <FileText
              className="w-[2rem] h-[2rem] transition-transform group-hover:scale-110"
              style={{ color: imageColor }}
            />
            <div
              className="px-[0.5rem] py-[0.125rem] rounded-[0.25rem]"
              style={{
                background: imageColor,
                clipPath: 'polygon(0 0, 100% 0, 100% calc(100% - 0.1875rem), calc(100% - 0.1875rem) 100%, 0 100%)',
              }}
            >
              <span className="text-white font-bold text-[0.5625rem] tracking-[0.06em] uppercase">
                {fileExtension}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* File info bottom section */}
      <div className={cn(
        'px-[0.625rem] py-[0.5rem] border-t transition-colors',
        isActive
          ? 'bg-[var(--brand-primary-8)] border-[var(--brand-primary-20)]'
          : 'bg-white/80 border-white/50'
      )}>
        <p className={cn(
          'text-[0.75rem] font-semibold leading-tight truncate m-0',
          isActive ? 'text-[var(--brand-primary)]' : 'text-slate-800'
        )}>
          {formattedFilename}
        </p>
        <div className="flex items-center justify-between mt-[0.25rem]">
          <div className="flex items-center gap-[0.25rem]">
            <Clock className="h-[0.625rem] w-[0.625rem] text-slate-400" />
            <span className="sf-mono text-[0.625rem] text-slate-400">
              {formattedDate}
            </span>
          </div>
          {file.sizeBytes && (
            <span className="sf-mono text-[0.5625rem] text-slate-400">
              {formatBytes(file.sizeBytes)}
            </span>
          )}
        </div>
      </div>
    </div>
  );
});
