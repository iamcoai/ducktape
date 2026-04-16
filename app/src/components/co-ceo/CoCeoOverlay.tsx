'use client';

import { useRef, useEffect, useState } from 'react';
import { useCoCeo } from './CoCeoProvider';
import { CoCeoSpotlight } from './CoCeoSpotlight';
import { X, Send, Compass } from 'lucide-react';
import Link from 'next/link';
import { parseSlashCommand, isHelpCommand, getHelpText } from '@/lib/co-ceo/commands';

/**
 * Floating Co-CEO Overlay — RTS-style advisor panel.
 *
 * Collapsed: circular avatar bubble (bottom-right).
 * Expanded: chat panel with contextual tips + spotlight tour.
 */
const FOUNDER_CONFIG = {
  alex: { name: 'Alex', subtitle: 'Co-Founder · De Strateeg', color: '#3BA7E0', image: '/api/team-image/alex' },
  linn: { name: 'Linn', subtitle: 'Co-Founder · De Visionair', color: '#7ED957', image: '/api/team-image/linn' },
} as const;

export function CoCeoOverlay() {
  const {
    isOpen, toggleOpen, close,
    founderId,
    currentTip,
    messages, sendMessage,
    isStreaming, streamingContent,
    startSpotlightTour, spotlightTotal,
    showIntro, dismissIntro,
    hasAlerts,
    onboardingActive, onboardingStep, onboardingStepIndex, onboardingTotalSteps,
    advanceOnboarding, skipOnboarding,
  } = useCoCeo();

  const founder = FOUNDER_CONFIG[founderId] || FOUNDER_CONFIG.alex;

  const [input, setInput] = useState('');
  const [mounted, setMounted] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Prevent hydration mismatch — overlay renders only after client mount.
  // Without this, server HTML (isOpen=false) conflicts with client state,
  // causing React to regenerate the entire tree which remounts the chat socket.
  useEffect(() => setMounted(true), []);

  // Auto-scroll chat to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = () => {
    const text = input.trim();
    if (!text) return;

    // Check for slash commands
    if (isHelpCommand(text)) {
      // Show help locally without sending to AI
      const helpMsg = { id: `help-${Date.now()}`, role: 'ceo' as const, text: getHelpText(), timestamp: Date.now() };
      // We can't set messages directly from here — send as regular message
      // Alex will understand and list available commands
      sendMessage(text);
    } else {
      const { message } = parseSlashCommand(text);
      sendMessage(message);
    }
    setInput('');
  };

  if (!mounted) return null;

  return (
    <>
      {/* Spotlight overlay (renders above everything when active) */}
      <CoCeoSpotlight />

      {/* Header icon is rendered by CoCeoHeaderIcon, not here */}

      {/* ── Slide-in Panel (from top-right) ── */}
      <div
        className="fixed top-[3.5rem] right-0 z-[90] w-[24rem]"
        style={{
          maxHeight: 'calc(100vh - 4.5rem)',
          display: 'flex',
          flexDirection: 'column',
          transform: isOpen ? 'translateX(0)' : 'translateX(110%)',
          opacity: isOpen ? 1 : 0,
          transition: 'transform 280ms cubic-bezier(0.4, 0, 0.2, 1), opacity 200ms ease',
          pointerEvents: isOpen ? 'auto' : 'none',
        }}
      >
          <div
            className="flex flex-col overflow-hidden"
            style={{
              background: 'rgba(255,255,255,0.97)',
              backdropFilter: 'blur(20px)',
              borderLeft: '2px solid rgba(59,167,224,0.2)',
              borderBottom: '2px solid rgba(59,167,224,0.15)',
              borderTop: 'none',
              borderRight: 'none',
              borderRadius: '0 0 0 1rem',
              boxShadow: '-8px 8px 40px rgba(59,167,224,0.1), -2px 4px 16px rgba(0,0,0,0.05)',
              maxHeight: 'calc(100vh - 4.5rem)',
              clipPath: 'polygon(0 0, 100% 0, 100% 100%, 1rem 100%, 0 calc(100% - 1rem))',
            }}
          >
            {/* Header */}
            <div
              className="flex items-center gap-[0.75rem] px-[1rem] py-[0.75rem] shrink-0"
              style={{
                background: 'linear-gradient(135deg, rgba(59,167,224,0.08), rgba(139,92,246,0.04))',
                borderBottom: '1px solid rgba(59,167,224,0.1)',
              }}
            >
              <div
                className="w-[2.5rem] h-[2.5rem] rounded-[0.625rem] overflow-hidden shrink-0"
                style={{ border: '2px solid #3BA7E0', boxShadow: '0 0 12px rgba(59,167,224,0.2)' }}
              >
                <img src={founder.image} alt="Alex" className="w-full h-full object-cover object-top" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="sf-heading text-[0.875rem] text-[#0F172A]">{founder.name}</p>
                <p className="text-[0.625rem] font-medium uppercase tracking-[0.06em]" style={{ color: founder.color }}>{founder.subtitle}</p>
              </div>
              <button
                onClick={close}
                className="h-[1.75rem] w-[1.75rem] flex items-center justify-center rounded-[0.375rem] text-[#94A3B8] hover:text-[#64748B] hover:bg-[rgba(59,167,224,0.06)] transition-colors"
              >
                <X className="h-[0.875rem] w-[0.875rem]" />
              </button>
            </div>

            {/* Messages */}
            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto px-[1rem] py-[0.75rem] space-y-[0.75rem]"
              style={{ minHeight: '10rem', maxHeight: '20rem' }}
            >
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-[0.5rem] ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
                >
                  {msg.role === 'ceo' && (
                    <img
                      src={founder.image}
                      alt=""
                      className="w-[1.5rem] h-[1.5rem] rounded-[0.375rem] object-cover object-top shrink-0 mt-[0.125rem]"
                      style={{ border: `1.5px solid ${founder.color}` }}
                    />
                  )}
                  <div
                    className={`max-w-[80%] px-[0.75rem] py-[0.5rem] rounded-[0.75rem] text-[0.8125rem] leading-relaxed ${
                      msg.role === 'user'
                        ? 'text-white rounded-br-[0.25rem]'
                        : 'bg-[#F1F5F9] text-[#334155] rounded-bl-[0.25rem]'
                    }`}
                    style={msg.role === 'user' ? {
                      background: founder.color,
                      clipPath: 'polygon(0 0, 100% 0, 100% calc(100% - 0.25rem), calc(100% - 0.25rem) 100%, 0 100%)',
                    } : {}}
                  >
                    {msg.text}
                  </div>
                </div>
              ))}

              {/* Streaming response */}
              {isStreaming && streamingContent && (
                <div className="flex gap-[0.5rem]">
                  <img
                    src={founder.image}
                    alt=""
                    className="w-[1.5rem] h-[1.5rem] rounded-[0.375rem] object-cover object-top shrink-0 mt-[0.125rem]"
                    style={{ border: `1.5px solid ${founder.color}` }}
                  />
                  <div className="max-w-[80%] px-[0.75rem] py-[0.5rem] rounded-[0.75rem] rounded-bl-[0.25rem] bg-[#F1F5F9] text-[#334155] text-[0.8125rem] leading-relaxed">
                    {streamingContent}
                    <span className="inline-block w-[0.125rem] h-[0.875rem] ml-[0.125rem] bg-[#334155] animate-pulse" />
                  </div>
                </div>
              )}

              {/* Typing indicator without content yet */}
              {isStreaming && !streamingContent && (
                <div className="flex gap-[0.5rem]">
                  <img
                    src={founder.image}
                    alt=""
                    className="w-[1.5rem] h-[1.5rem] rounded-[0.375rem] object-cover object-top shrink-0 mt-[0.125rem]"
                    style={{ border: `1.5px solid ${founder.color}` }}
                  />
                  <div className="px-[0.75rem] py-[0.5rem] rounded-[0.75rem] rounded-bl-[0.25rem] bg-[#F1F5F9]">
                    <div className="flex gap-[0.25rem]">
                      <span className="w-[0.375rem] h-[0.375rem] rounded-full bg-[#94A3B8] animate-bounce" style={{ animationDelay: '0ms' }} />
                      <span className="w-[0.375rem] h-[0.375rem] rounded-full bg-[#94A3B8] animate-bounce" style={{ animationDelay: '150ms' }} />
                      <span className="w-[0.375rem] h-[0.375rem] rounded-full bg-[#94A3B8] animate-bounce" style={{ animationDelay: '300ms' }} />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Quick actions bar */}
            {currentTip && (currentTip.actions || spotlightTotal > 0) && (
              <div
                className="px-[0.75rem] py-[0.5rem] flex flex-wrap gap-[0.375rem] shrink-0"
                style={{ borderTop: '1px solid rgba(59,167,224,0.08)' }}
              >
                {spotlightTotal > 0 && (
                  <button
                    onClick={startSpotlightTour}
                    className="inline-flex items-center gap-[0.25rem] px-[0.5rem] py-[0.25rem] rounded-[0.375rem] text-[0.625rem] font-bold uppercase tracking-[0.04em] text-[#8B5CF6] bg-[rgba(139,92,246,0.08)] hover:bg-[rgba(139,92,246,0.15)] transition-colors"
                  >
                    <Compass className="h-[0.625rem] w-[0.625rem]" />
                    Rondleiding
                  </button>
                )}
                {currentTip.actions?.map((action) => (
                  <Link
                    key={action.href}
                    href={action.href}
                    className="inline-flex items-center gap-[0.25rem] px-[0.5rem] py-[0.25rem] rounded-[0.375rem] text-[0.625rem] font-bold uppercase tracking-[0.04em] text-[#3BA7E0] bg-[rgba(59,167,224,0.08)] hover:bg-[rgba(59,167,224,0.15)] transition-colors no-underline"
                  >
                    {action.label}
                  </Link>
                ))}
              </div>
            )}

            {/* Onboarding controls */}
            {onboardingActive && onboardingStep && (
              <div
                className="flex items-center justify-between px-[0.75rem] py-[0.5rem] shrink-0"
                style={{ borderTop: '1px solid rgba(59,167,224,0.08)', background: 'rgba(59,167,224,0.03)' }}
              >
                <span className="text-[0.625rem] text-[#94A3B8] font-medium">
                  Stap {onboardingStepIndex + 1} / {onboardingTotalSteps}
                </span>
                <div className="flex gap-[0.375rem]">
                  <button
                    onClick={skipOnboarding}
                    className="px-[0.5rem] py-[0.1875rem] text-[0.625rem] font-medium text-[#94A3B8] hover:text-[#64748B] transition-colors"
                  >
                    Overslaan
                  </button>
                  <button
                    onClick={advanceOnboarding}
                    className="px-[0.625rem] py-[0.1875rem] rounded-[0.375rem] text-[0.625rem] font-bold text-white uppercase tracking-[0.04em]"
                    style={{
                      background: founder.color,
                      clipPath: 'polygon(0 0, 100% 0, 100% calc(100% - 0.15rem), calc(100% - 0.15rem) 100%, 0 100%)',
                    }}
                  >
                    Volgende
                  </button>
                </div>
              </div>
            )}

            {/* Input */}
            <div
              className="flex items-center gap-[0.5rem] px-[0.75rem] py-[0.625rem] shrink-0"
              style={{ borderTop: '1px solid rgba(59,167,224,0.1)' }}
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                placeholder={`Vraag ${founder.name} iets...`}
                className="flex-1 min-w-0 bg-transparent text-[0.8125rem] text-[#0F172A] placeholder:text-[#94A3B8] outline-none"
              />
              <button
                onClick={handleSend}
                disabled={!input.trim()}
                className="h-[1.75rem] w-[1.75rem] flex items-center justify-center rounded-[0.5rem] text-white transition-all disabled:opacity-30"
                style={{
                  background: '#3BA7E0',
                  clipPath: 'polygon(0 0, 100% 0, 100% calc(100% - 0.15rem), calc(100% - 0.15rem) 100%, 0 100%)',
                }}
              >
                <Send className="h-[0.75rem] w-[0.75rem]" />
              </button>
            </div>
          </div>
      </div>
    </>
  );
}
