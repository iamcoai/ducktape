'use client';

import { cn } from '@/lib/utils';

interface AnimateInProps {
  children: React.ReactNode;
  className?: string;
  /** Stagger children entrance by 30ms each */
  stagger?: boolean;
  /** Delay before animation starts (ms) */
  delay?: number;
}

export function AnimateIn({ children, className, stagger, delay }: AnimateInProps) {
  return (
    <div
      className={cn(
        stagger ? 'sf-stagger' : 'sf-animate-in',
        className
      )}
      style={delay ? { animationDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  );
}
