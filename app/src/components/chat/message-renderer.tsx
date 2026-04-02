'use client';

import { useState } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark } from 'react-syntax-highlighter/dist/cjs/styles/prism';
import { Copy, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

// Preprocess: convert @[DocName] → markdown link for the 'a' override
function preprocessMentions(content: string): string {
  return content.replace(/@\[([^\]]+)\]/g, '[@$1](mention://$1)');
}

interface MessageRendererProps {
  content: string;
  /** Called when user clicks a @[DocName] mention */
  onDocClick?: (name: string) => void;
  className?: string;
}

export function MessageRenderer({ content, onDocClick, className }: MessageRendererProps) {
  const [copiedBlock, setCopiedBlock] = useState<string | null>(null);

  function copyCode(code: string, blockId: string) {
    navigator.clipboard.writeText(code);
    setCopiedBlock(blockId);
    setTimeout(() => setCopiedBlock(null), 2000);
  }

  const components: Components = {
    // Code: inline vs block
    code({ className: langClass, children, ...props }) {
      const inline = !langClass;
      const match = /language-(\w+)/.exec(langClass ?? '');
      const lang = match ? match[1] : '';
      const code = String(children).replace(/\n$/, '');
      const blockId = `${lang}-${code.slice(0, 20)}`;

      if (inline) {
        return (
          <code
            className="bg-muted px-[0.25rem] py-[0.0625rem] rounded text-[0.8125rem] font-mono"
            {...props}
          >
            {children}
          </code>
        );
      }

      return (
        <div className="relative my-[0.75rem] rounded-[0.5rem] bg-[hsl(240,10%,8%)] border border-border overflow-hidden not-prose">
          {/* Header bar */}
          <div className="flex items-center justify-between px-[0.75rem] py-[0.375rem] bg-[hsl(240,10%,12%)] text-[0.6875rem] text-muted-foreground">
            <span>{lang || 'code'}</span>
            <button
              onClick={() => copyCode(code, blockId)}
              className="flex items-center gap-[0.25rem] hover:text-foreground transition-colors"
              title={copiedBlock === blockId ? 'Gekopieerd!' : 'Kopieer code'}
            >
              {copiedBlock === blockId ? (
                <>
                  <Check className="h-[0.75rem] w-[0.75rem] text-green-400" />
                  <span>Gekopieerd!</span>
                </>
              ) : (
                <>
                  <Copy className="h-[0.75rem] w-[0.75rem]" />
                  <span>Kopieer</span>
                </>
              )}
            </button>
          </div>
          <SyntaxHighlighter
            language={lang || 'text'}
            style={oneDark}
            PreTag="div"
            customStyle={{
              margin: 0,
              padding: '0.75rem',
              background: 'transparent',
              fontSize: '0.8125rem',
              lineHeight: '1.5',
            }}
            codeTagProps={{ style: { fontFamily: 'inherit' } }}
          >
            {code}
          </SyntaxHighlighter>
        </div>
      );
    },

    // Links — handle @mention links
    a({ href, children }) {
      if (href?.startsWith('mention://') && onDocClick) {
        const docName = decodeURIComponent(href.slice('mention://'.length));
        return (
          <button
            onClick={() => onDocClick(docName)}
            className="inline-flex items-center gap-[0.125rem] bg-primary/15 text-primary rounded px-[0.25rem] py-[0.0625rem] text-[0.8125rem] font-medium hover:bg-primary/25 transition-colors mx-[0.0625rem]"
          >
            <span className="text-[0.6875rem]">@</span>
            {String(children).replace(/^@/, '')}
          </button>
        );
      }
      return (
        <a
          href={href}
          target="_blank"
          rel="noreferrer noopener"
          className="text-primary underline hover:opacity-80 transition-opacity"
        >
          {children}
        </a>
      );
    },

    // Headings
    h1: ({ children }) => (
      <h1 className="font-bold text-[1.125rem] mt-[1rem] mb-[0.375rem] leading-tight">{children}</h1>
    ),
    h2: ({ children }) => (
      <h2 className="font-semibold text-[1rem] mt-[0.875rem] mb-[0.25rem] leading-tight">{children}</h2>
    ),
    h3: ({ children }) => (
      <h3 className="font-semibold text-[0.9375rem] mt-[0.75rem] mb-[0.25rem] leading-tight">{children}</h3>
    ),
    h4: ({ children }) => (
      <h4 className="font-semibold text-[0.875rem] mt-[0.625rem] mb-[0.25rem] leading-tight">{children}</h4>
    ),

    // Paragraph
    p: ({ children }) => (
      <p className="my-[0.375rem] leading-relaxed">{children}</p>
    ),

    // Lists
    ul: ({ children }) => (
      <ul className="my-[0.375rem] ml-[1rem] list-disc space-y-[0.125rem]">{children}</ul>
    ),
    ol: ({ children }) => (
      <ol className="my-[0.375rem] ml-[1rem] list-decimal space-y-[0.125rem]">{children}</ol>
    ),
    li: ({ children }) => (
      <li className="leading-relaxed">{children}</li>
    ),

    // Blockquote
    blockquote: ({ children }) => (
      <blockquote className="border-l-[0.25rem] border-border pl-[0.75rem] my-[0.5rem] text-muted-foreground italic">
        {children}
      </blockquote>
    ),

    // Horizontal rule
    hr: () => <hr className="my-[0.75rem] border-border" />,

    // Tables (GFM)
    table: ({ children }) => (
      <div className="my-[0.75rem] overflow-x-auto rounded-[0.375rem] border border-border not-prose">
        <table className="w-full text-[0.8125rem] border-collapse">{children}</table>
      </div>
    ),
    thead: ({ children }) => (
      <thead className="bg-muted">{children}</thead>
    ),
    tbody: ({ children }) => (
      <tbody className="divide-y divide-border">{children}</tbody>
    ),
    tr: ({ children }) => (
      <tr className="odd:bg-transparent even:bg-muted/40">{children}</tr>
    ),
    th: ({ children }) => (
      <th className="px-[0.75rem] py-[0.5rem] text-left font-semibold text-foreground border-b border-border">
        {children}
      </th>
    ),
    td: ({ children }) => (
      <td className="px-[0.75rem] py-[0.375rem] text-foreground">{children}</td>
    ),

    // Strong / em
    strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
    em: ({ children }) => <em className="italic">{children}</em>,
  };

  const processed = preprocessMentions(content);

  return (
    <div className={cn('text-[0.875rem] leading-relaxed min-w-0', className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {processed}
      </ReactMarkdown>
    </div>
  );
}
