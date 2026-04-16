'use client';

import Markdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { cn } from '@/lib/utils';
import { useTheme } from '@/components/layout/theme-provider';

interface MarkdownBodyProps {
  children: string;
  className?: string;
  resolveImageSrc?: (src: string) => string | null;
}

export function MarkdownBody({ children, className, resolveImageSrc }: MarkdownBodyProps) {
  const { theme } = useTheme();
  const components: Components = {
    a: ({ href, children: linkChildren }) => (
      <a href={href} rel="noreferrer">
        {linkChildren}
      </a>
    ),
  };

  if (resolveImageSrc) {
    components.img = ({ src, alt, ...imgProps }) => {
      const source = typeof src === 'string' ? src : '';
      const resolved = source ? resolveImageSrc(source) : null;
      return <img {...imgProps} src={resolved ?? source} alt={alt ?? ''} />;
    };
  }

  return (
    <div
      className={cn(
        'cocreators-markdown prose prose-sm max-w-none break-words overflow-hidden',
        theme === 'dark' && 'prose-invert',
        className,
      )}
    >
      <Markdown remarkPlugins={[remarkGfm]} components={components} urlTransform={(url) => url}>
        {children}
      </Markdown>
    </div>
  );
}
