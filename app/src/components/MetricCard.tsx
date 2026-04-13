'use client';

import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from '@/lib/router';

interface MetricCardProps {
  icon: LucideIcon;
  value: string | number;
  label: string;
  description?: ReactNode;
  to?: string;
  onClick?: () => void;
}

export function MetricCard({ icon: Icon, value, label, description, to, onClick }: MetricCardProps) {
  const isClickable = !!(to || onClick);

  const inner = (
    <div
      className={`h-full px-4 py-4 sm:px-5 sm:py-5 rounded-lg transition-all duration-200${isClickable ? ' hover:bg-[rgba(59,167,224,0.04)] cursor-pointer' : ''}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="sf-stat tabular-nums">
            {value}
          </p>
          <p className="sf-stat-label mt-[0.5rem]">
            {label}
          </p>
          {description && (
            <div className="text-[0.6875rem] text-[#94A3B8] mt-[0.375rem] hidden sm:block">{description}</div>
          )}
        </div>
        <div className="h-[2rem] w-[2rem] rounded-[0.5rem] bg-[rgba(59,167,224,0.08)] flex items-center justify-center shrink-0 mt-[0.25rem]">
          <Icon className="h-[1rem] w-[1rem] text-[#3BA7E0]" />
        </div>
      </div>
    </div>
  );

  if (to) {
    return (
      <Link to={to} className="no-underline text-inherit h-full" onClick={onClick}>
        {inner}
      </Link>
    );
  }

  if (onClick) {
    return (
      <div className="h-full" onClick={onClick}>
        {inner}
      </div>
    );
  }

  return inner;
}
