'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { usePathname } from 'next/navigation';
import { MessageCircleQuestion, Send, RotateCcw } from 'lucide-react';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';

const STORAGE_KEY = 'cocreators-support-chat';

const SUGGESTED_QUESTIONS = [
  'Hoe maak ik een project aan?',
  'Wat zijn AI agenten?',
  'Hoe voeg ik een document toe?',
  'Hoe gebruik ik de chat?',
];

// Pages where the support button should not appear
const HIDE_PATHS = ['/login', '/setup', '/chat'];

interface SupportMessage {
  role: 'user' | 'assistant';
  content: string;
}

export function SupportChatButton() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  // Open-WebUI/AdminChat pattern: buffer as ref to avoid double-render during streaming
  const bufferRef = useRef<string | null>(null);
  const [, forceRender] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const shouldHide = HIDE_PATHS.some(p => pathname.startsWith(p));

  // Load chat history from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) setMessages(JSON.parse(stored));
    } catch {}
  }, []);

  // Persist chat history to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    } catch {}
  }, [messages]);

  // Auto-scroll on new messages
  useEffect(() => {
    scrollRef.current?.scrollTo(0, scrollRef.current.scrollHeight);
  }, [messages]);

  // Focus input when sheet opens
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 300);
    }
  }, [open]);

  const send = useCallback(async (question: string) => {
    const q = question.trim();
    if (!q || streaming) return;

    setMessages(m => [...m, { role: 'user', content: q }]);
    setInput('');
    setStreaming(true);
    bufferRef.current = '';
    forceRender(n => n + 1);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch('/api/support/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error((err as { error?: string }).error || 'Er ging iets mis');
      }

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const raw = decoder.decode(value);
        // Parse Vercel AI SDK data stream: lines prefixed with "0:" are text chunks
        for (const line of raw.split('\n')) {
          if (line.startsWith('0:')) {
            try {
              const chunk = JSON.parse(line.slice(2)) as string;
              bufferRef.current = (bufferRef.current ?? '') + chunk;
              forceRender(n => n + 1);
            } catch {}
          }
        }
        scrollRef.current?.scrollTo(0, scrollRef.current.scrollHeight);
      }

      const finalText = bufferRef.current ?? '';
      bufferRef.current = null;
      if (finalText) {
        setMessages(m => [...m, { role: 'assistant', content: finalText }]);
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') {
        const partial = bufferRef.current ?? '';
        bufferRef.current = null;
        if (partial) {
          setMessages(m => [...m, { role: 'assistant', content: partial }]);
        }
      } else {
        bufferRef.current = null;
        setMessages(m => [...m, {
          role: 'assistant',
          content: 'Er ging iets mis. Probeer het opnieuw.',
        }]);
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  }, [streaming]);

  const clearHistory = useCallback(() => {
    setMessages([]);
    try { localStorage.removeItem(STORAGE_KEY); } catch {}
  }, []);

  if (shouldHide) return null;

  return (
    <>
      {/* Floating help button — above mobile nav on mobile, bottom-right on desktop */}
      <button
        onClick={() => setOpen(true)}
        aria-label="Hulp nodig? Open support chat"
        className={cn(
          'fixed right-[1.25rem] z-40',
          'bottom-[5.5rem] md:bottom-[1.5rem]',
          'h-[3.25rem] w-[3.25rem] rounded-full',
          'bg-primary text-primary-foreground shadow-lg',
          'hover:scale-105 active:scale-95 transition-transform',
          'flex items-center justify-center',
        )}
      >
        <MessageCircleQuestion className="h-[1.375rem] w-[1.375rem]" />
      </button>

      {/* Support chat drawer */}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="right"
          className="p-0 flex flex-col w-[25rem] max-w-full"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-[1.25rem] py-[0.875rem] border-b shrink-0">
            <div>
              <h2 className="font-semibold text-[1rem] leading-tight">Hulp nodig?</h2>
              <p className="text-[0.75rem] text-muted-foreground">Stel je vraag over COCREATORS</p>
            </div>
            {messages.length > 0 && (
              <button
                onClick={clearHistory}
                title="Gesprek wissen"
                className="h-[2rem] w-[2rem] flex items-center justify-center rounded-[0.5rem] text-muted-foreground hover:text-foreground hover:bg-muted transition-colors mr-[1.5rem]"
              >
                <RotateCcw className="h-[0.875rem] w-[0.875rem]" />
              </button>
            )}
          </div>

          {/* Messages area */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto px-[1.25rem] py-[1rem]">
            {messages.length === 0 && bufferRef.current === null ? (
              /* Empty state with suggested questions */
              <div className="flex flex-col gap-[0.75rem]">
                <p className="text-[0.875rem] text-muted-foreground text-center pt-[0.5rem] pb-[0.25rem]">
                  Stel je vraag en krijg direct een antwoord op basis van de COCREATORS documentatie.
                </p>
                <div className="flex flex-col gap-[0.5rem]">
                  {SUGGESTED_QUESTIONS.map(q => (
                    <button
                      key={q}
                      onClick={() => send(q)}
                      className="text-left text-[0.8125rem] px-[1rem] py-[0.625rem] rounded-[0.75rem] bg-muted hover:bg-muted/70 transition-colors text-foreground leading-snug"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              /* Chat messages */
              <div className="flex flex-col gap-[0.875rem]">
                {messages.map((msg, i) => (
                  <div
                    key={i}
                    className={cn('flex', msg.role === 'user' ? 'justify-end' : 'justify-start')}
                  >
                    <div className={cn(
                      'max-w-[85%] rounded-[1rem] px-[0.875rem] py-[0.625rem]',
                      'text-[0.875rem] leading-[1.6] whitespace-pre-wrap break-words',
                      msg.role === 'user'
                        ? 'bg-primary text-primary-foreground rounded-br-[0.25rem]'
                        : 'bg-muted text-foreground rounded-bl-[0.25rem]',
                    )}>
                      {msg.content}
                    </div>
                  </div>
                ))}

                {/* Streaming buffer — null = done, '' = loading, 'text' = streaming */}
                {bufferRef.current !== null && bufferRef.current.length > 0 && (
                  <div className="flex justify-start">
                    <div className="max-w-[85%] rounded-[1rem] rounded-bl-[0.25rem] px-[0.875rem] py-[0.625rem] bg-muted text-foreground text-[0.875rem] leading-[1.6] whitespace-pre-wrap break-words">
                      {bufferRef.current}
                      <span className="inline-block w-[0.125rem] h-[0.9rem] ml-[0.125rem] bg-primary animate-pulse" />
                    </div>
                  </div>
                )}
                {bufferRef.current !== null && bufferRef.current.length === 0 && (
                  <div className="flex justify-start">
                    <div className="flex gap-[0.25rem] rounded-[1rem] px-[0.875rem] py-[0.75rem] bg-muted">
                      {[0, 150, 300].map(d => (
                        <span
                          key={d}
                          className="h-[0.375rem] w-[0.375rem] rounded-full bg-primary/60 animate-bounce"
                          style={{ animationDelay: `${d}ms` }}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Input area */}
          <div className="border-t px-[1rem] py-[0.875rem] shrink-0">
            <div className="flex gap-[0.5rem] items-center">
              <input
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    send(input);
                  }
                }}
                placeholder="Stel je vraag over COCREATORS..."
                disabled={streaming}
                className="flex-1 bg-muted rounded-[0.75rem] px-[0.875rem] py-[0.5625rem] text-[0.875rem] outline-none placeholder:text-muted-foreground/60 disabled:opacity-60"
              />
              <button
                onClick={() => send(input)}
                disabled={!input.trim() || streaming}
                className="h-[2.375rem] w-[2.375rem] flex items-center justify-center rounded-[0.75rem] bg-primary text-primary-foreground disabled:opacity-40 hover:bg-primary/90 transition-colors shrink-0"
              >
                <Send className="h-[1rem] w-[1rem]" />
              </button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
