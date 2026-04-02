'use client';

import { useEffect, useRef, useCallback, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useChat } from '@ai-sdk/react';
import {
  Send, Loader2, Bot, User, ArrowLeft, RotateCcw, Square,
  Copy, Check, Pencil, Trash2, RefreshCw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { useChatStore } from '@/lib/stores/chat-store';
import { cn } from '@/lib/utils';
import { DocumentMentionPopover } from '@/components/chat/document-mention-popover';
import { TaggedDocumentChips } from '@/components/chat/tagged-document-chips';
import { DocumentSidePanel } from '@/components/chat/document-side-panel';
import { AdminChat } from '@/components/chat/cocreatie-chat';
import { Terminal, MessageSquare } from 'lucide-react';

// Fallback models if API hasn't been synced yet
const FALLBACK_MODELS = [
  { value: 'openai/gpt-4o', label: 'GPT-4o', isDefault: false },
  { value: 'openai/gpt-4o-mini', label: 'GPT-4o Mini', isDefault: false },
];

/* ---- Markdown-like renderer with code blocks ---- */
function MessageContent({ content, onDocClick }: { content: string; role?: string; onDocClick?: (name: string) => void }) {
  const [copiedBlock, setCopiedBlock] = useState<number | null>(null);

  const copyCode = (code: string, index: number) => {
    navigator.clipboard.writeText(code);
    setCopiedBlock(index);
    setTimeout(() => setCopiedBlock(null), 2000);
  };

  // Split content into code blocks and text
  const parts = content.split(/(```[\s\S]*?```)/g);
  let codeIndex = 0;

  return (
    <div className="prose-sm max-w-none">
      {parts.map((part, i) => {
        if (part.startsWith('```') && part.endsWith('```')) {
          const idx = codeIndex++;
          const lines = part.slice(3, -3);
          const firstNewline = lines.indexOf('\n');
          const lang = firstNewline > 0 ? lines.slice(0, firstNewline).trim() : '';
          const code = firstNewline > 0 ? lines.slice(firstNewline + 1) : lines;

          return (
            <div key={i} className="relative my-[0.75rem] rounded-[0.5rem] bg-[hsl(240,10%,8%)] border border-border overflow-hidden">
              <div className="flex items-center justify-between px-[0.75rem] py-[0.375rem] bg-[hsl(240,10%,12%)] text-[0.6875rem] text-muted-foreground">
                <span>{lang || 'code'}</span>
                <button
                  onClick={() => copyCode(code, idx)}
                  className="flex items-center gap-[0.25rem] hover:text-foreground transition-colors"
                >
                  {copiedBlock === idx ? (
                    <><Check className="h-[0.75rem] w-[0.75rem]" /> Copied</>
                  ) : (
                    <><Copy className="h-[0.75rem] w-[0.75rem]" /> Copy</>
                  )}
                </button>
              </div>
              <pre className="p-[0.75rem] overflow-x-auto text-[0.8125rem] leading-[1.5]">
                <code className="text-[hsl(0,0%,90%)]">{code}</code>
              </pre>
            </div>
          );
        }

        // Render text with basic markdown
        return (
          <div key={i} className="whitespace-pre-wrap break-words">
            {part.split('\n').map((line, j) => {
              // @[DocName] mentions → render as badge (handled separately)
              if (line.includes('@[') && onDocClick) {
                const parts = line.split(/(@\[[^\]]+\])/g);
                return (
                  <span key={j}>
                    {parts.map((p, k) => {
                      const match = p.match(/^@\[(.+)\]$/);
                      if (match) {
                        return (
                          <button
                            key={k}
                            onClick={() => onDocClick(match[1])}
                            className="inline-flex items-center gap-[0.125rem] bg-primary/15 text-primary rounded px-[0.25rem] py-[0.0625rem] text-[0.8125rem] font-medium hover:bg-primary/25 transition-colors mx-[0.0625rem]"
                          >
                            <span className="text-[0.6875rem]">@</span>{match[1]}
                          </button>
                        );
                      }
                      return <span key={k}>{p}</span>;
                    })}
                    {'\n'}
                  </span>
                );
              }

              // Bold
              let rendered = line.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
              // Inline code
              rendered = rendered.replace(/`([^`]+)`/g, '<code class="bg-muted px-[0.25rem] py-[0.0625rem] rounded text-[0.8125rem]">$1</code>');
              // Headers
              if (line.startsWith('### ')) return <h4 key={j} className="font-semibold text-[0.9375rem] mt-[0.75rem] mb-[0.25rem]">{line.slice(4)}</h4>;
              if (line.startsWith('## ')) return <h3 key={j} className="font-semibold text-[1rem] mt-[0.75rem] mb-[0.25rem]">{line.slice(3)}</h3>;
              if (line.startsWith('# ')) return <h2 key={j} className="font-bold text-[1.125rem] mt-[0.75rem] mb-[0.25rem]">{line.slice(2)}</h2>;
              // List items
              if (line.startsWith('- ') || line.startsWith('* ')) {
                return <div key={j} className="flex gap-[0.375rem]"><span className="shrink-0">•</span><span dangerouslySetInnerHTML={{ __html: rendered.slice(2) }} /></div>;
              }
              if (/^\d+\.\s/.test(line)) {
                const num = line.match(/^(\d+)\./)?.[1];
                return <div key={j} className="flex gap-[0.375rem]"><span className="shrink-0">{num}.</span><span dangerouslySetInnerHTML={{ __html: rendered.replace(/^\d+\.\s/, '') }} /></div>;
              }
              // Regular line
              if (!rendered.trim()) return <br key={j} />;
              return <span key={j} dangerouslySetInnerHTML={{ __html: rendered + '\n' }} />;
            })}
          </div>
        );
      })}
    </div>
  );
}

export default function ChatSessionPage() {
  const params = useParams<{ sessionId: string }>();
  const router = useRouter();
  const sessionId = params.sessionId;

  const { data: session } = useSession();
  const isAdmin = session?.user?.role === 'ADMIN';

  const { selectedModel, setSelectedModel, setActiveSession } = useChatStore();
  const [chatMode, setChatMode] = useState<'ai' | 'admin'>('ai');

  // Dynamic model list from API
  const [availableModels, setAvailableModels] = useState(FALLBACK_MODELS);

  useEffect(() => {
    fetch('/api/models')
      .then((r) => r.ok ? r.json() : null)
      .then((models) => {
        if (models && models.length > 0) {
          setAvailableModels(models);
          // Set default model if current selection isn't in the list
          const defaultModel = models.find((m: { isDefault: boolean }) => m.isDefault);
          if (defaultModel && !models.find((m: { value: string }) => m.value === selectedModel)) {
            setSelectedModel(defaultModel.value);
          }
        }
      })
      .catch(() => {}); // fallback to hardcoded
  }, [selectedModel, setSelectedModel]);

  // @mention document state
  const [taggedDocs, setTaggedDocs] = useState<{ id: string; name: string }[]>([]);
  const [mentionQuery, setMentionQuery] = useState('');
  const [showMention, setShowMention] = useState(false);
  const [activeDocId, setActiveDocId] = useState<string | null>(null);

  const taggedDocIds = taggedDocs.map((d) => d.id);

  // chatKey forces useChat to remount after errors (clears stuck error state)
  const [chatKey, setChatKey] = useState(0);

  const {
    messages, input, handleInputChange, handleSubmit, isLoading,
    reload, error, stop, setMessages, setInput,
  } = useChat({
    id: `chat-${sessionId}-${chatKey}`,
    api: `/api/chat/${sessionId}/stream`,
    body: { model: selectedModel, taggedDocumentIds: taggedDocIds.length > 0 ? taggedDocIds : undefined },
    onFinish: () => {
      setTaggedDocs([]);
    },
    onError: (err) => {
      console.error('[useChat] Error:', err.message);
      // Reset chatKey so next submit creates a fresh useChat instance
      setTimeout(() => setChatKey((k) => k + 1), 100);
    },
  });

  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [historyLoaded, setHistoryLoaded] = useState(false);

  // Load existing chat history from database on mount
  useEffect(() => {
    setActiveSession(sessionId);
    setHistoryLoaded(false);

    async function loadHistory() {
      try {
        const res = await fetch(`/api/chat/${sessionId}`);
        if (!res.ok) return;
        const session = await res.json();

        if (session.model) {
          setSelectedModel(session.model);
        }

        if (session.messages && session.messages.length > 0) {
          const loaded = session.messages.map((m: { id: string; role: string; content: string; createdAt: string }) => ({
            id: m.id,
            role: m.role.toLowerCase() as 'user' | 'assistant' | 'system',
            content: m.content,
            createdAt: new Date(m.createdAt),
          }));
          setMessages(loaded);
        }
      } catch (err) {
        console.error('Failed to load chat history:', err);
      } finally {
        setHistoryLoaded(true);
      }
    }

    loadHistory();
  }, [sessionId, setActiveSession, setMessages, setSelectedModel]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);

  const handleTextareaChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      handleInputChange(e);
      const el = e.target;
      el.style.height = 'auto';
      el.style.height = `${Math.min(el.scrollHeight, 200)}px`;

      // Detect @ mention
      const val = e.target.value;
      const cursorPos = e.target.selectionStart || 0;
      const textBeforeCursor = val.slice(0, cursorPos);
      const atMatch = textBeforeCursor.match(/@(\w*)$/);

      if (atMatch) {
        setMentionQuery(atMatch[1]);
        setShowMention(true);
      } else {
        setShowMention(false);
      }
    },
    [handleInputChange]
  );

  function handleMentionSelect(doc: { id: string; name: string }) {
    // Replace @query with @[DocName](id) in input
    const cursorPos = textareaRef.current?.selectionStart || input.length;
    const textBeforeCursor = input.slice(0, cursorPos);
    const atIdx = textBeforeCursor.lastIndexOf('@');
    const before = input.slice(0, atIdx);
    const after = input.slice(cursorPos);
    const newInput = `${before}@[${doc.name}] ${after}`;

    setInput(newInput);
    setShowMention(false);

    // Add to tagged docs (avoid duplicates)
    if (!taggedDocs.find((d) => d.id === doc.id)) {
      setTaggedDocs((prev) => [...prev, { id: doc.id, name: doc.name }]);
    }

    textareaRef.current?.focus();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    // Don't submit on Enter when mention popover is open
    if (showMention && (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === 'Escape')) {
      return; // Let the popover handle these keys
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (input.trim() && !isLoading) {
        handleSubmit(e as unknown as React.FormEvent<HTMLFormElement>);
        if (textareaRef.current) textareaRef.current.style.height = 'auto';
      }
    }
  }

  function copyMessage(content: string, id: string) {
    navigator.clipboard.writeText(content);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  function deleteMessage(id: string) {
    setMessages(messages.filter((m) => m.id !== id));
  }

  function startEdit(id: string, content: string) {
    setEditingId(id);
    setEditContent(content);
  }

  function submitEdit(id: string) {
    // Replace message content and remove everything after it, then re-submit
    const idx = messages.findIndex((m) => m.id === id);
    if (idx === -1) return;
    const newMessages = messages.slice(0, idx).concat({
      ...messages[idx],
      content: editContent,
    });
    setMessages(newMessages);
    setEditingId(null);
    // The useChat hook will auto-resubmit when messages change if needed
  }

  function formatTime(date: Date | undefined) {
    if (!date) return '';
    return new Date(date).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  }

  // If Admin Chat mode, render the full Admin Chat
  if (chatMode === 'admin') {
    return (
      <div className="flex h-[calc(100vh-3.5rem)] flex-col">
        <header className="flex items-center gap-[0.75rem] border-b px-[1rem] py-[0.5rem] shrink-0">
          <Button variant="ghost" size="icon" className="md:hidden h-[2rem] w-[2rem]" onClick={() => router.push('/chat')}>
            <ArrowLeft className="h-[1rem] w-[1rem]" />
          </Button>
          {/* Mode Toggle — Admin Chat only visible to ADMIN role */}
          {isAdmin && (
            <div className="flex items-center rounded-[var(--radius)] border bg-muted p-[0.125rem] gap-[0.125rem]">
              <button onClick={() => setChatMode('ai')} className="flex items-center gap-[0.25rem] px-[0.5rem] py-[0.25rem] rounded-[calc(var(--radius)-0.125rem)] text-[0.75rem] font-medium text-muted-foreground">
                <MessageSquare className="h-[0.75rem] w-[0.75rem]" /> AI Chat
              </button>
              <button onClick={() => setChatMode('admin')} className="flex items-center gap-[0.25rem] px-[0.5rem] py-[0.25rem] rounded-[calc(var(--radius)-0.125rem)] text-[0.75rem] font-medium bg-amber-500/20 text-amber-700 dark:text-amber-400 shadow-sm">
                <Terminal className="h-[0.75rem] w-[0.75rem]" /> Admin Chat
              </button>
            </div>
          )}
        </header>
        <div className="flex-1 overflow-hidden">
          <AdminChat chatId={`admin-${sessionId}`} />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-3.5rem)]">
    <div className="flex flex-col flex-1 min-w-0">
      {/* Header */}
      <header className="flex items-center gap-[0.75rem] border-b px-[1rem] py-[0.5rem] shrink-0">
        <Button variant="ghost" size="icon" className="md:hidden h-[2rem] w-[2rem]" onClick={() => router.push('/chat')}>
          <ArrowLeft className="h-[1rem] w-[1rem]" />
        </Button>
        {/* Mode Toggle — Admin Chat only visible to ADMIN role */}
        {isAdmin && (
          <div className="flex items-center rounded-[var(--radius)] border bg-muted p-[0.125rem] gap-[0.125rem]">
            <button
              onClick={() => setChatMode('ai')}
              className={cn(
                'flex items-center gap-[0.25rem] px-[0.5rem] py-[0.25rem] rounded-[calc(var(--radius)-0.125rem)] text-[0.75rem] font-medium transition-colors',
                chatMode === 'ai' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'
              )}
            >
              <MessageSquare className="h-[0.75rem] w-[0.75rem]" />
              AI Chat
            </button>
            <button
              onClick={() => setChatMode('admin')}
              className={cn(
                'flex items-center gap-[0.25rem] px-[0.5rem] py-[0.25rem] rounded-[calc(var(--radius)-0.125rem)] text-[0.75rem] font-medium transition-colors',
                (chatMode as string) === 'admin' ? 'bg-amber-500/20 text-amber-700 dark:text-amber-400 shadow-sm' : 'text-muted-foreground'
              )}
            >
              <Terminal className="h-[0.75rem] w-[0.75rem]" />
              Admin Chat
            </button>
          </div>
        )}

        {/* Model Selector (only in AI Chat mode) */}
        {chatMode === 'ai' && (
        <Select value={selectedModel} onValueChange={setSelectedModel}>
          <SelectTrigger className="w-[16rem] max-w-full h-[2rem] text-[0.8125rem]">
            <SelectValue placeholder="Select a model" />
          </SelectTrigger>
          <SelectContent>
            {availableModels.map((m) => (
              <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        )}
        <div className="flex-1" />
        {isLoading && (
          <Button variant="outline" size="sm" onClick={() => stop()} className="gap-[0.375rem] text-[0.8125rem]">
            <Square className="h-[0.625rem] w-[0.625rem] fill-current" /> Stop
          </Button>
        )}
        {error && (
          <Button variant="outline" size="sm" onClick={() => reload()} className="gap-[0.375rem] text-[0.8125rem]">
            <RotateCcw className="h-[0.75rem] w-[0.75rem]" /> Retry
          </Button>
        )}
      </header>

      {/* Messages */}
      <ScrollArea className="flex-1" ref={scrollRef}>
        <div className="max-w-[48rem] mx-auto py-[1.5rem] px-[1rem] space-y-[1rem]">
          {!historyLoaded && (
            <div className="flex flex-col items-center justify-center gap-[1rem] pt-[6rem] text-center">
              <Loader2 className="h-[2rem] w-[2rem] text-muted-foreground animate-spin" />
              <p className="text-[0.8125rem] text-muted-foreground">Loading conversation...</p>
            </div>
          )}

          {historyLoaded && messages.length === 0 && (
            <div className="flex flex-col items-center justify-center gap-[1rem] pt-[6rem] text-center">
              <Bot className="h-[2.5rem] w-[2.5rem] text-muted-foreground" />
              <p className="text-[0.9375rem] font-medium">How can I help you today?</p>
              <p className="text-[0.8125rem] text-muted-foreground">Send a message to start the conversation.</p>
            </div>
          )}

          {messages.map((message, idx) => (
            <div key={message.id} className={cn('group flex gap-[0.75rem]', message.role === 'user' ? 'justify-end' : 'justify-start')}>
              {message.role === 'assistant' && (
                <div className="shrink-0 mt-[0.25rem]">
                  <div className="flex items-center justify-center h-[1.75rem] w-[1.75rem] rounded-full bg-muted">
                    <Bot className="h-[0.875rem] w-[0.875rem] text-muted-foreground" />
                  </div>
                </div>
              )}

              <div className={cn(
                'max-w-[85%] rounded-[0.75rem] px-[1rem] py-[0.625rem] text-[0.875rem] leading-relaxed relative',
                message.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground'
              )}>
                {/* Edit mode */}
                {editingId === message.id ? (
                  <div className="flex flex-col gap-[0.5rem]">
                    <Textarea
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className="min-h-[3rem] text-[0.875rem] bg-background text-foreground"
                      autoFocus
                    />
                    <div className="flex gap-[0.25rem] justify-end">
                      <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>Cancel</Button>
                      <Button size="sm" onClick={() => submitEdit(message.id)}>Save & Resubmit</Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <MessageContent
                      content={message.content}
                      role={message.role}
                      onDocClick={(name) => {
                        // Find the doc by name from tagged docs or search
                        const found = taggedDocs.find((d) => d.name === name);
                        if (found) {
                          setActiveDocId(found.id);
                        } else {
                          // Fetch by name search
                          fetch(`/api/knowledge/search-for-mention?q=${encodeURIComponent(name)}`)
                            .then((r) => r.json())
                            .then((docs) => {
                              if (docs.length > 0) setActiveDocId(docs[0].id);
                            });
                        }
                      }}
                    />
                    <div className={cn(
                      'text-[0.6875rem] mt-[0.375rem]',
                      message.role === 'user' ? 'text-primary-foreground/70' : 'text-muted-foreground'
                    )}>
                      {formatTime(message.createdAt)}
                    </div>
                  </>
                )}

                {/* Message Actions — visible on hover */}
                {!editingId && (
                  <div className="absolute -bottom-[1.5rem] left-0 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-[0.125rem]">
                    <button
                      onClick={() => copyMessage(message.content, message.id)}
                      className="p-[0.25rem] rounded hover:bg-accent text-muted-foreground hover:text-foreground"
                      title="Copy"
                    >
                      {copiedId === message.id ? <Check className="h-[0.75rem] w-[0.75rem] text-green-500" /> : <Copy className="h-[0.75rem] w-[0.75rem]" />}
                    </button>
                    {message.role === 'user' && (
                      <button
                        onClick={() => startEdit(message.id, message.content)}
                        className="p-[0.25rem] rounded hover:bg-accent text-muted-foreground hover:text-foreground"
                        title="Edit"
                      >
                        <Pencil className="h-[0.75rem] w-[0.75rem]" />
                      </button>
                    )}
                    {message.role === 'assistant' && idx === messages.length - 1 && (
                      <button
                        onClick={() => reload()}
                        className="p-[0.25rem] rounded hover:bg-accent text-muted-foreground hover:text-foreground"
                        title="Regenerate"
                      >
                        <RefreshCw className="h-[0.75rem] w-[0.75rem]" />
                      </button>
                    )}
                    <button
                      onClick={() => deleteMessage(message.id)}
                      className="p-[0.25rem] rounded hover:bg-accent text-muted-foreground hover:text-destructive"
                      title="Delete"
                    >
                      <Trash2 className="h-[0.75rem] w-[0.75rem]" />
                    </button>
                  </div>
                )}
              </div>

              {message.role === 'user' && (
                <div className="shrink-0 mt-[0.25rem]">
                  <div className="flex items-center justify-center h-[1.75rem] w-[1.75rem] rounded-full bg-primary">
                    <User className="h-[0.875rem] w-[0.875rem] text-primary-foreground" />
                  </div>
                </div>
              )}
            </div>
          ))}

          {isLoading && messages[messages.length - 1]?.role !== 'assistant' && (
            <div className="flex gap-[0.75rem]">
              <div className="shrink-0 mt-[0.25rem]">
                <div className="flex items-center justify-center h-[1.75rem] w-[1.75rem] rounded-full bg-muted">
                  <Bot className="h-[0.875rem] w-[0.875rem] text-muted-foreground" />
                </div>
              </div>
              <div className="bg-muted rounded-[0.75rem] px-[1rem] py-[0.625rem]">
                <div className="flex items-center gap-[0.5rem] text-muted-foreground text-[0.875rem]">
                  <Loader2 className="h-[0.875rem] w-[0.875rem] animate-spin" /> Thinking...
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="flex justify-center">
              <div className="rounded-[0.75rem] bg-destructive/10 text-destructive px-[1rem] py-[0.625rem] text-[0.8125rem]">
                Something went wrong. Please try again.
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Input */}
      <div className="border-t bg-background shrink-0">
        <div className="max-w-[48rem] mx-auto px-[1rem] pt-[0.75rem]">
          {/* Tagged document chips */}
          <TaggedDocumentChips
            documents={taggedDocs}
            onRemove={(id) => setTaggedDocs((prev) => prev.filter((d) => d.id !== id))}
          />
        </div>
        <form onSubmit={handleSubmit} className="max-w-[48rem] mx-auto flex items-end gap-[0.5rem] px-[1rem] pb-[1rem] relative">
          {/* @ Mention Popover */}
          <div className="flex-1 relative">
            <DocumentMentionPopover
              query={mentionQuery}
              visible={showMention}
              onSelect={handleMentionSelect}
              onClose={() => setShowMention(false)}
            />
            <Textarea
              ref={textareaRef}
              value={input}
              onChange={handleTextareaChange}
              onKeyDown={handleKeyDown}
              placeholder="Type @ to tag a document... (Shift+Enter for new line)"
              className="min-h-[2.75rem] max-h-[12.5rem] resize-none text-[0.875rem]"
              rows={1}
              disabled={isLoading}
            />
          </div>
          {isLoading ? (
            <Button type="button" variant="outline" size="icon" onClick={() => stop()} className="h-[2.75rem] w-[2.75rem] shrink-0">
              <Square className="h-[0.875rem] w-[0.875rem] fill-current" />
            </Button>
          ) : (
            <Button type="submit" size="icon" disabled={!input.trim()} className="h-[2.75rem] w-[2.75rem] shrink-0">
              <Send className="h-[1rem] w-[1rem]" />
            </Button>
          )}
        </form>
      </div>
    </div>{/* end flex-col */}

    {/* Document Side Panel */}
    {activeDocId && (
      <DocumentSidePanel
        documentId={activeDocId}
        sessionId={sessionId}
        onClose={() => setActiveDocId(null)}
      />
    )}
    </div>
  );
}
