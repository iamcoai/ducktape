'use client';

import Link from 'next/link';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

type InboxIssue = {
  id: string;
  title: string;
  status: string;
  identifier?: string | null;
};

type UnreadState = 'hidden' | 'visible' | 'fading';

function StatusDot({ status, className }: { status: string; className?: string }) {
  const color =
    status === 'running' || status === 'in_progress'
      ? 'bg-blue-500'
      : status === 'failed' || status === 'error' || status === 'blocked'
        ? 'bg-red-500'
        : status === 'succeeded' || status === 'done' || status === 'approved'
          ? 'bg-emerald-500'
          : 'bg-muted-foreground';

  return <span className={cn('inline-flex h-2.5 w-2.5 rounded-full', color, className)} />;
}

interface IssueRowProps {
  issue: InboxIssue;
  href: string;
  selected?: boolean;
  mobileMeta?: React.ReactNode;
  desktopTrailing?: React.ReactNode;
  trailingMeta?: React.ReactNode;
  unreadState?: UnreadState | null;
  onMarkRead?: () => void;
  onArchive?: () => void;
  archiveDisabled?: boolean;
  className?: string;
}

export function PaperclipIssueRow({
  issue,
  href,
  selected = false,
  mobileMeta,
  desktopTrailing,
  trailingMeta,
  unreadState = null,
  onMarkRead,
  onArchive,
  archiveDisabled,
  className,
}: IssueRowProps) {
  const identifier = issue.identifier ?? issue.id.slice(0, 8);
  const showUnreadSlot = unreadState !== null;
  const showUnreadDot = unreadState === 'visible' || unreadState === 'fading';

  return (
    <Link
      href={href}
      className={cn(
        'group flex items-start gap-2 border-b border-border py-2.5 pl-2 pr-3 text-sm no-underline text-inherit transition-colors last:border-b-0 sm:items-center sm:py-2 sm:pl-1',
        selected ? 'hover:bg-transparent' : 'hover:bg-accent/50',
        className,
      )}
    >
      <span className="shrink-0 pt-px sm:hidden">
        <StatusDot status={issue.status} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1 sm:contents">
        <span className="line-clamp-2 text-sm sm:order-2 sm:min-w-0 sm:flex-1 sm:truncate sm:line-clamp-none">
          {issue.title}
        </span>
        <span className="flex items-center gap-2 sm:order-1 sm:shrink-0">
          <span className="hidden shrink-0 sm:inline-flex">
            <StatusDot status={issue.status} />
          </span>
          <span className="shrink-0 font-mono text-xs text-muted-foreground">
            {identifier}
          </span>
          {mobileMeta ? (
            <>
              <span className="text-xs text-muted-foreground sm:hidden" aria-hidden="true">
                &middot;
              </span>
              <span className="text-xs text-muted-foreground sm:hidden">{mobileMeta}</span>
            </>
          ) : null}
        </span>
      </span>
      {(desktopTrailing || trailingMeta) ? (
        <span className="ml-auto hidden shrink-0 items-center gap-2 sm:order-3 sm:flex sm:gap-3">
          {desktopTrailing}
          {trailingMeta ? (
            <span className="text-xs text-muted-foreground">{trailingMeta}</span>
          ) : null}
        </span>
      ) : null}
      {showUnreadSlot ? (
        <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center self-center">
          {showUnreadDot ? (
            <button
              type="button"
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                onMarkRead?.();
              }}
              className={cn(
                'inline-flex h-4 w-4 items-center justify-center rounded-full transition-colors',
                selected ? 'hover:bg-muted/80' : 'hover:bg-blue-500/20',
              )}
              aria-label="Mark as read"
            >
              <span
                className={cn(
                  'block h-2 w-2 rounded-full transition-opacity duration-300',
                  selected ? 'bg-muted-foreground/70' : 'bg-blue-600 dark:bg-blue-400',
                  unreadState === 'fading' ? 'opacity-0' : 'opacity-100',
                )}
              />
            </button>
          ) : onArchive ? (
            <button
              type="button"
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                onArchive();
              }}
              disabled={archiveDisabled}
              className="inline-flex h-4 w-4 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:text-foreground group-hover:opacity-100 disabled:pointer-events-none disabled:opacity-30"
              aria-label="Dismiss from inbox"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <span className="inline-flex h-4 w-4" aria-hidden="true" />
          )}
        </span>
      ) : null}
    </Link>
  );
}
