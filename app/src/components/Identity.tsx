'use client';

import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

type IdentitySize = 'xs' | 'sm' | 'default' | 'lg';

export interface IdentityProps {
  name: string;
  avatarUrl?: string | null;
  initials?: string;
  size?: IdentitySize;
  className?: string;
}

function deriveInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

const textSize: Record<IdentitySize, string> = {
  xs: 'text-sm',
  sm: 'text-xs',
  default: 'text-sm',
  lg: 'text-sm',
};

const avatarSize: Record<IdentitySize, string> = {
  xs: 'h-5 w-5',
  sm: 'h-6 w-6',
  default: 'h-7 w-7',
  lg: 'h-8 w-8',
};

export function Identity({ name, avatarUrl, initials, size = 'default', className }: IdentityProps) {
  const displayInitials = initials ?? deriveInitials(name);

  return (
    <span
      className={cn(
        'inline-flex gap-1.5',
        size === 'xs' ? 'items-baseline gap-1' : 'items-center',
        size === 'lg' && 'gap-2',
        className,
      )}
    >
      <Avatar className={cn(avatarSize[size], size === 'xs' && 'relative -top-px')}>
        {avatarUrl && <AvatarImage src={avatarUrl} alt={name} />}
        <AvatarFallback>{displayInitials}</AvatarFallback>
      </Avatar>
      <span className={cn('truncate', textSize[size])}>{name}</span>
    </span>
  );
}
