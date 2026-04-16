'use client';

/**
 * FolderItem — COCREATORS Fortnite Design System
 *
 * Angled glass card with folder blue accent, diagonal cut,
 * sweep flash on hover, bold typography.
 */

import React, { memo, useRef } from 'react';
import { Folder, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatRelativeTime } from '@/lib/knowledge/file-utils';

export interface DriveFolder {
  id: string;
  name: string;
  parentId: string | null;
  createdAt: string;
  updatedAt: string;
}

interface FolderItemProps {
  folder: DriveFolder;
  selected: boolean;
  multiSelected: boolean;
  onClick: (folder: DriveFolder, modifierKey: boolean) => void;
  onContextMenu: (folder: DriveFolder, e: React.MouseEvent) => void;
  onDoubleClick: (folder: DriveFolder) => void;
}

export const FolderItem = memo(function FolderItem({
  folder,
  selected,
  multiSelected,
  onClick,
  onContextMenu,
  onDoubleClick,
}: FolderItemProps) {
  const lastClickRef = useRef(0);
  const isActive = selected || multiSelected;

  function handleClick(e: React.MouseEvent<HTMLDivElement>) {
    const modifierKey = e.metaKey || e.ctrlKey;
    onClick(folder, modifierKey);
    const now = Date.now();
    if (!modifierKey && now - lastClickRef.current < 1500) {
      onDoubleClick(folder);
    }
    lastClickRef.current = now;
  }

  function handleContext(e: React.MouseEvent<HTMLDivElement>) {
    e.preventDefault();
    onContextMenu(folder, e);
  }

  return (
    <div
      className={cn(
        'sf-angled-card-sm group cursor-pointer',
        'flex items-center gap-[0.75rem] px-[0.875rem] py-[0.75rem]',
        isActive && 'ring-2 ring-[#2563EB] ring-offset-1'
      )}
      style={{ '--card-color': '#2563EB' } as React.CSSProperties}
      onClick={handleClick}
      onContextMenu={handleContext}
    >
      {/* Folder icon with glow */}
      <div className="relative shrink-0">
        <Folder
          className={cn(
            'w-[2.25rem] h-[2.25rem] transition-all duration-200',
            isActive ? 'text-[#2563EB]' : 'text-[#2563EB]/80',
            'group-hover:text-[#2563EB] group-hover:drop-shadow-[0_0_8px_rgba(37,99,235,0.4)]'
          )}
          fill="currentColor"
          strokeWidth={0}
        />
      </div>

      {/* Folder info */}
      <div className="flex-1 min-w-0">
        <p className={cn(
          'text-[0.8125rem] font-semibold truncate m-0 leading-tight',
          isActive ? 'text-[#2563EB]' : 'text-slate-800'
        )}>
          {folder.name}
        </p>
        <span className="sf-mono text-[0.625rem] text-slate-400 mt-[0.125rem] block">
          {formatRelativeTime(folder.createdAt)}
        </span>
      </div>

      {/* Navigate arrow */}
      <ChevronRight className="w-[1rem] h-[1rem] text-slate-300 group-hover:text-[#2563EB] group-hover:translate-x-[0.125rem] transition-all shrink-0" />
    </div>
  );
});
