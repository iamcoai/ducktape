'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { Send, Square, Wrench, Loader2, Plus, Clock, ChevronRight, ChevronDown, Check, X, Zap, Terminal } from 'lucide-react';
import { cn } from '@/lib/utils';

// Command catalog — mirrors COMMAND_REGISTRY in cocreatie-cli/server.js
// Ported from claw-code-main/src/reference_data/commands_snapshot.json
const SLASH_COMMANDS = [
  { name: 'help',        description: 'Toon alle beschikbare commands',          category: 'core' },
  { name: 'status',      description: 'Platform status (agents, taken, server)', category: 'monitor' },
  { name: 'stats',       description: 'Dashboard statistieken in chat',          category: 'monitor' },
  { name: 'cost',        description: 'Token kosten per model/dag',              category: 'monitor' },
  { name: 'usage',       description: 'Gebruik statistieken',                    category: 'monitor' },
  { name: 'doctor',      description: 'Health check van hele platform',          category: 'monitor' },
  { name: 'agents',      description: 'Lijst agents + status',                   category: 'agent' },
  { name: 'tasks',       description: 'Lijst taken per agent/project',           category: 'agent' },
  { name: 'plan',        description: 'Laat de AI een plan maken',               category: 'agent' },
  { name: 'review',      description: 'Code review op recente wijzigingen',      category: 'agent' },
  { name: 'memory',      description: 'Agent geheugen bekijken',                 category: 'agent' },
  { name: 'skills',      description: 'Lijst beschikbare skills',                category: 'agent' },
  { name: 'session',     description: 'Sessie info (tokens, duur, model)',       category: 'session' },
  { name: 'clear',       description: 'Wis de conversatie',                      category: 'session' },
  { name: 'compact',     description: 'Comprimeer conversatie (bespaar tokens)', category: 'session' },
  { name: 'export',      description: 'Exporteer chat als JSON',                 category: 'session' },
  { name: 'resume',      description: 'Hervat vorige sessie',                    category: 'session' },
  { name: 'commit',      description: 'Git commit met message',                  category: 'git' },
  { name: 'diff',        description: 'Toon git diff',                           category: 'git' },
  { name: 'branch',      description: 'Wissel of maak git branch',              category: 'git' },
  { name: 'model',       description: 'Wissel AI model',                        category: 'config' },
  { name: 'config',      description: 'Platform configuratie',                   category: 'config' },
  { name: 'permissions', description: 'Toon tool permissions',                   category: 'security' },
  { name: 'mcp',         description: 'Beheer MCP servers',                      category: 'mcp' },
  { name: 'plugin',      description: 'Beheer plugins',                         category: 'plugin' },
  { name: 'init',        description: 'Project initialisatie',                   category: 'setup' },
  { name: 'onboarding',  description: 'Start onboarding wizard',                 category: 'setup' },
  { name: 'version',     description: 'SOLARIF versie informatie',               category: 'info' },
] as const;

interface CCMessage { role: 'user' | 'assistant'; content: string; timestamp: number }
interface CCTool { name: string; input: Record<string, unknown>; id: string; status: 'running' | 'done' | 'error'; result?: string }

export function AdminChat({ chatId }: { chatId: string }) {
  const [messages, setMessages] = useState<CCMessage[]>([]);
  const [toolCalls, setToolCalls] = useState<CCTool[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [suggestions, setSuggestions] = useState<typeof SLASH_COMMANDS[number][]>([]);
  const [suggestionIdx, setSuggestionIdx] = useState(0);
  const [connected, setConnected] = useState(false);
  // Open-WebUI pattern: use ref for streaming buffer to avoid double-render
  // Only messages state triggers renders. Buffer ref is read during render but doesn't cause re-render.
  const bufferRef = useRef<string | null>(null);
  const [, forceRender] = useState(0);
  const [sidebar, setSidebar] = useState(true);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const sockRef = useRef<Socket | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const s = io('http://localhost:18800', { auth: { source: 'browser' }, reconnection: true });
    s.on('connect', () => setConnected(true));
    s.on('disconnect', () => setConnected(false));
    // Combined OpenClaw/Open-WebUI pattern:
    // - Buffer is a ref (no re-render on delta, prevents double-display)
    // - forceRender triggers UI update for streaming text
    // - On done: null the ref FIRST, then add message in ONE state update
    s.on('text', (d: { content: string }) => {
      bufferRef.current = (bufferRef.current ?? '') + d.content;
      forceRender(n => n + 1); // trigger re-render to show streaming text
    });
    s.on('tool_use', (d: { name: string; input: unknown; id: string }) => setToolCalls(p => [...p, { name: d.name, input: d.input as Record<string, unknown>, id: d.id, status: 'running' }]));
    s.on('tool_result', (d: { tool_use_id: string; result: unknown }) => setToolCalls(p => p.map(t => t.id === d.tool_use_id ? { ...t, status: 'done' as const, result: String(typeof d.result === 'string' ? d.result : JSON.stringify(d.result)).slice(0, 500) } : t)));
    s.on('done', () => {
      const text = bufferRef.current;
      bufferRef.current = null; // null ref FIRST — UI immediately stops showing buffer
      if (text === '__CLEAR_CONVERSATION__') {
        setMessages([]);
      } else if (text) {
        setMessages(m => [...m, { role: 'assistant', content: text, timestamp: Date.now() }]);
      }
      setStreaming(false);
    });
    s.on('error', (d: { error: string }) => { bufferRef.current = null; setMessages(p => [...p, { role: 'assistant', content: 'Error: ' + d.error, timestamp: Date.now() }]); setStreaming(false); });
    s.on('aborted', () => { const text = bufferRef.current; bufferRef.current = null; if (text) setMessages(m => [...m, { role: 'assistant', content: text + '\n\n_[Gestopt]_', timestamp: Date.now() }]); setStreaming(false); });
    sockRef.current = s;
    return () => { s.disconnect(); };
  }, []);

  useEffect(() => { scrollRef.current?.scrollTo(0, scrollRef.current.scrollHeight); }, [messages]);

  const send = useCallback(() => {
    const m = input.trim(); if (!m || streaming || !sockRef.current) return;
    setSuggestions([]);
    // Don't show /clear in messages — the done handler clears conversation silently
    if (m !== '/clear') {
      setMessages(p => [...p, { role: 'user', content: m, timestamp: Date.now() }]);
    }
    setInput(''); setStreaming(true); bufferRef.current = ''; setToolCalls([]);
    sockRef.current.emit('message', { content: m, chatId });
  }, [input, streaming, chatId]);

  const abort = useCallback(() => sockRef.current?.emit('abort', { chatId }), [chatId]);

  const handleInputChange = useCallback((value: string) => {
    setInput(value);
    if (value.startsWith('/') && !value.includes(' ')) {
      const query = value.slice(1).toLowerCase();
      const filtered = query
        ? SLASH_COMMANDS.filter(c => c.name.startsWith(query) || c.description.toLowerCase().includes(query))
        : [...SLASH_COMMANDS];
      setSuggestions(filtered.slice(0, 8));
      setSuggestionIdx(0);
    } else {
      setSuggestions([]);
    }
  }, []);

  const applySuggestion = useCallback((name: string) => {
    setInput(`/${name} `);
    setSuggestions([]);
  }, []);

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (suggestions.length > 0) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setSuggestionIdx(i => Math.min(i + 1, suggestions.length - 1)); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); setSuggestionIdx(i => Math.max(i - 1, 0)); return; }
      if (e.key === 'Tab' || (e.key === 'Enter' && suggestions.length > 0 && input.startsWith('/') && !input.includes(' '))) {
        e.preventDefault();
        applySuggestion(suggestions[suggestionIdx].name);
        return;
      }
      if (e.key === 'Escape') { setSuggestions([]); return; }
    }
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
  }, [suggestions, suggestionIdx, input, applySuggestion, send]);

  const toggle = (id: string) => {
    const n = new Set(expanded);
    if (n.has(id)) n.delete(id); else n.add(id);
    setExpanded(n);
  };

  return (
    <div className="flex h-full" style={{ fontFamily: "'Inter', system-ui, sans-serif" }}>
      <div className="flex-1 flex flex-col min-w-0" style={{ background: '#f5f5f0' }}>
        <div className="flex items-center justify-between px-[1.25rem] py-[0.625rem]" style={{ borderBottom: '1px solid #e5e5e0' }}>
          <div className="flex items-center gap-[0.5rem]">
            <Zap className="h-[1.125rem] w-[1.125rem]" style={{ color: '#c4917b' }} />
            <span className="text-[0.9375rem] font-semibold" style={{ color: '#1a1a1a' }}>Admin Chat</span>
            <div className={cn('h-[0.4375rem] w-[0.4375rem] rounded-full', connected ? 'bg-emerald-500' : 'bg-red-400')} />
          </div>
          <button onClick={() => setSidebar(!sidebar)} className="flex items-center gap-[0.25rem] px-[0.625rem] py-[0.3125rem] rounded-[0.5rem] text-[0.8125rem]" style={{ color: '#6b6b6b', background: sidebar ? '#e8e8e3' : 'transparent' }}>
            <Wrench className="h-[0.875rem] w-[0.875rem]" /> Tools {toolCalls.length > 0 && `(${toolCalls.length})`}
          </button>
        </div>

        <div ref={scrollRef} className="flex-1 overflow-y-auto px-[1.5rem] py-[1.25rem]">
          <div className="max-w-[44rem] mx-auto flex flex-col gap-[1.25rem]">
            {messages.length === 0 && !bufferRef.current && (
              <div className="flex flex-col items-center justify-center py-[5rem]">
                <h1 className="text-[2.625rem] font-normal tracking-[-0.03125rem] mb-[0.5rem]" style={{ fontFamily: "'EB Garamond', Georgia, serif", color: '#1a1a1a' }}>Admin Chat</h1>
                <p className="text-[0.8125rem] tracking-[0.01875rem]" style={{ color: '#6b6b6b' }}>Admin Workspace — powered by SOLARIF</p>
              </div>
            )}
            {messages.map((msg, i) => (
              <div key={i} className={cn('flex', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
                <div className={cn('max-w-[80%] rounded-[1.25rem] px-[1rem] py-[0.75rem] text-[0.9375rem] leading-[1.6]', msg.role === 'user' ? 'rounded-br-[0.375rem]' : 'rounded-bl-[0.375rem]')} style={{ background: msg.role === 'user' ? '#e8e8e3' : '#fff', color: '#1a1a1a', boxShadow: msg.role === 'assistant' ? '0 2px 8px rgba(0,0,0,0.04)' : 'none' }}>
                  <Render content={msg.content} />
                </div>
              </div>
            ))}
            {/* OpenClaw/Open-WebUI pattern: render stream OR messages, never both. bufferRef is null when done. */}
            {bufferRef.current !== null && bufferRef.current.length > 0 && (
              <div className="flex justify-start"><div className="max-w-[80%] rounded-[1.25rem] rounded-bl-[0.375rem] px-[1rem] py-[0.75rem] text-[0.9375rem] leading-[1.6]" style={{ background: '#fff', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}><Render content={bufferRef.current} /><span className="inline-block w-[0.125rem] h-[1.125rem] ml-[0.0625rem] animate-pulse" style={{ background: '#c4917b' }} /></div></div>
            )}
            {bufferRef.current !== null && bufferRef.current.length === 0 && (
              <div className="flex justify-start"><div className="flex items-center gap-[0.5rem] rounded-[1.25rem] px-[1rem] py-[0.625rem]" style={{ background: '#fff', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                <div className="flex gap-[0.25rem]">{[0,150,300].map(d => <span key={d} className="h-[0.375rem] w-[0.375rem] rounded-full animate-bounce" style={{ background: '#c4917b', animationDelay: d + 'ms' }} />)}</div>
                <span className="text-[0.8125rem]" style={{ color: '#9a9a9a' }}>Thinking...</span>
              </div></div>
            )}
          </div>
        </div>

        <div className="px-[1.5rem] pb-[1.25rem] pt-[0.5rem]">
          <div className="max-w-[44rem] mx-auto">
            {/* Command autocomplete — claw-code /slash command pattern */}
            {suggestions.length > 0 && (
              <div className="rounded-[0.75rem] mb-[0.375rem] overflow-hidden" style={{ background: '#fff', boxShadow: '0 4px 16px rgba(0,0,0,0.12)', border: '1px solid #e5e5e0' }}>
                {suggestions.map((cmd, i) => (
                  <button key={cmd.name} onMouseDown={e => { e.preventDefault(); applySuggestion(cmd.name); }} className="w-full flex items-center gap-[0.75rem] px-[1rem] py-[0.5rem] text-left hover:bg-[#f5f5f0] transition-colors" style={{ background: i === suggestionIdx ? '#f5f5f0' : 'transparent' }}>
                    <Terminal className="h-[0.875rem] w-[0.875rem] shrink-0" style={{ color: '#c4917b' }} />
                    <span className="text-[0.875rem] font-medium" style={{ color: '#1a1a1a', minWidth: '6rem' }}>/{cmd.name}</span>
                    <span className="text-[0.8125rem] truncate" style={{ color: '#6b6b6b' }}>{cmd.description}</span>
                  </button>
                ))}
              </div>
            )}
            <div className="rounded-[1.5rem] overflow-hidden" style={{ background: '#fff', boxShadow: '0 4px 16px rgba(0,0,0,0.06)' }}>
              <textarea value={input} onChange={e => handleInputChange(e.target.value)} onKeyDown={handleKeyDown} placeholder="Ask me anything... or type / for commands" disabled={streaming} rows={1} className="w-full border-none outline-none resize-none text-[1rem] leading-[1.5]" style={{ padding: '1.25rem 1.5rem 0.75rem', background: 'transparent', color: '#1a1a1a', minHeight: '1.5rem', maxHeight: '12.5rem', fontFamily: 'inherit' }} />
              <div className="flex justify-between items-center" style={{ padding: '0.5rem 0.75rem 0.75rem' }}>
                <div className="flex items-center gap-[0.25rem]">
                  <button className="h-[2.25rem] w-[2.25rem] flex items-center justify-center rounded-[0.5rem]" style={{ color: '#9a9a9a' }}><Plus className="h-[1.25rem] w-[1.25rem]" /></button>
                  <button className="h-[2.25rem] w-[2.25rem] flex items-center justify-center rounded-[0.5rem]" style={{ color: '#9a9a9a' }}><Clock className="h-[1.25rem] w-[1.25rem]" /></button>
                </div>
                {streaming ? (
                  <button onClick={abort} className="h-[2.5rem] w-[2.5rem] flex items-center justify-center rounded-[0.75rem] text-white" style={{ background: '#e74c3c' }}><Square className="h-[1.25rem] w-[1.25rem]" /></button>
                ) : (
                  <button onClick={send} disabled={!input.trim() || !connected} className="h-[2.5rem] w-[2.5rem] flex items-center justify-center rounded-[0.75rem] text-white" style={{ background: '#c4917b', opacity: input.trim() && connected ? 1 : 0.4, cursor: input.trim() && connected ? 'pointer' : 'not-allowed' }}><Send className="h-[1.25rem] w-[1.25rem]" /></button>
                )}
              </div>
            </div>
            <p className="text-center mt-[0.5rem] text-[0.6875rem]" style={{ color: '#9a9a9a' }}>Admin Chat has full access to your workspace.</p>
          </div>
        </div>
      </div>

      {sidebar && (
        <div className="flex flex-col" style={{ width: '18rem', minWidth: '18rem', borderLeft: '1px solid #e5e5e0', background: '#fff' }}>
          <div className="flex items-center justify-between px-[1rem] py-[0.625rem]" style={{ borderBottom: '1px solid #e5e5e0' }}>
            <span className="text-[0.875rem] font-semibold" style={{ color: '#1a1a1a' }}>Progress</span>
            <button onClick={() => setSidebar(false)} style={{ color: '#9a9a9a' }}><ChevronRight className="h-[0.875rem] w-[0.875rem]" /></button>
          </div>
          <div className="flex-1 overflow-y-auto p-[0.75rem]">
            {toolCalls.length === 0 ? (
              <p className="text-[0.8125rem] text-center py-[2rem]" style={{ color: '#9a9a9a' }}>No active tasks</p>
            ) : (
              <div className="flex flex-col gap-[0.375rem]">
                {toolCalls.map(tc => (
                  <div key={tc.id} className="rounded-[0.5rem] overflow-hidden" style={{ border: '1px solid #e5e5e0' }}>
                    <button onClick={() => toggle(tc.id)} className="w-full flex items-center gap-[0.5rem] px-[0.625rem] py-[0.5rem] text-left" style={{ background: tc.status === 'running' ? 'rgba(196,145,123,0.08)' : 'transparent' }}>
                      {tc.status === 'running' ? <Loader2 className="h-[0.875rem] w-[0.875rem] animate-spin shrink-0" style={{ color: '#c4917b' }} /> : tc.status === 'done' ? <Check className="h-[0.875rem] w-[0.875rem] shrink-0" style={{ color: '#22c55e' }} /> : <X className="h-[0.875rem] w-[0.875rem] shrink-0" style={{ color: '#ef4444' }} />}
                      <span className="text-[0.75rem] font-medium truncate flex-1" style={{ color: '#1a1a1a' }}>{getToolLabel(tc)}</span>
                      {expanded.has(tc.id) ? <ChevronDown className="h-[0.75rem] w-[0.75rem] shrink-0" style={{ color: '#9a9a9a' }} /> : <ChevronRight className="h-[0.75rem] w-[0.75rem] shrink-0" style={{ color: '#9a9a9a' }} />}
                    </button>
                    {expanded.has(tc.id) && (
                      <div className="px-[0.625rem] pb-[0.5rem]">
                        {tc.input && <pre className="text-[0.6875rem] rounded-[0.375rem] p-[0.5rem] overflow-x-auto mb-[0.375rem]" style={{ background: '#f5f5f0', color: '#6b6b6b', fontFamily: 'monospace' }}>{JSON.stringify(tc.input, null, 2).slice(0, 300)}</pre>}
                        {tc.result && <pre className="text-[0.6875rem] rounded-[0.375rem] p-[0.5rem] overflow-x-auto max-h-[10rem]" style={{ background: '#1a1a1a', color: '#e5e5e0', fontFamily: 'monospace' }}>{tc.result.slice(0, 500)}</pre>}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function getToolLabel(tc: CCTool): string {
  const p = (tc.input.path as string) || (tc.input.file as string) || '';
  const name = p.split('/').pop() || p;
  switch (tc.name) {
    case 'read_file': case 'readFile': return `Lezen: ${name}`;
    case 'write_file': case 'writeFile': return `Schrijven: ${name}`;
    case 'edit_file': case 'editFile': return `Bewerken: ${name}`;
    case 'bash': return `Uitvoeren: ${String(tc.input.command || '').slice(0, 40)}`;
    case 'glob_search': case 'glob': return `Zoeken: ${tc.input.pattern as string || ''}`;
    case 'grep_search': case 'grep': return `Doorzoeken: ${tc.input.pattern as string || ''}`;
    case 'listFiles': return `Map: ${name || '.'}`;
    case 'dbQuery': return `Query: ${String(tc.input.query || '').slice(0, 40)}`;
    default: return tc.name;
  }
}

function Render({ content }: { content: string }) {
  const parts = content.split(/(```[\s\S]*?```)/g);
  return (
    <div className="whitespace-pre-wrap break-words">
      {parts.map((p, i) => {
        if (p.startsWith('```')) {
          const lines = p.slice(3, -3).split('\n');
          const lang = lines[0]?.trim() || '';
          const code = lines.slice(lang ? 1 : 0).join('\n');
          return <pre key={i} className="my-[0.625rem] rounded-[0.75rem] p-[0.875rem] overflow-x-auto text-[0.8125rem] leading-[1.5]" style={{ background: '#1a1a1a', color: '#e5e5e0', fontFamily: 'monospace' }}>{lang && <div className="text-[0.625rem] mb-[0.375rem]" style={{ color: '#6b6b6b' }}>{lang}</div>}<code>{code}</code></pre>;
        }
        return <span key={i}>{p.split(/(\*\*[^*]+\*\*)/g).map((s, j) => s.startsWith('**') && s.endsWith('**') ? <strong key={j}>{s.slice(2, -2)}</strong> : <span key={j}>{s}</span>)}</span>;
      })}
    </div>
  );
}
