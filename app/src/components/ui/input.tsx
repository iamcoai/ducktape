import * as React from 'react';
import { cn } from '@/lib/utils';

const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          'flex h-[2.5rem] w-full rounded-[var(--radius)] border border-input bg-background px-[0.75rem] py-[0.5rem] text-[0.875rem] ring-offset-background file:border-0 file:bg-transparent file:text-[0.875rem] file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-[0.125rem] focus-visible:ring-ring focus-visible:ring-offset-[0.125rem] disabled:cursor-not-allowed disabled:opacity-50',
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = 'Input';

export { Input };
