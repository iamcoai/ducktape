'use client';

import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type ReactNode,
} from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { io as ioClient, type Socket } from 'socket.io-client';
import { getTipForPage, type PageTip, type SpotlightTarget } from './page-tips';
import type { WorkspaceSnapshot } from '@/lib/co-ceo/workspace-snapshot';
import { detectAlerts, formatAlertsMessage, type CoCeoAlert } from '@/lib/co-ceo/alerts';
import {
  ONBOARDING_STEPS, loadOnboardingState, saveOnboardingState, markOnboardingComplete,
  type OnboardingStep,
} from '@/lib/co-ceo/onboarding-flow';

/* ── Types ── */

export interface CoCeoMessage {
  id: string;
  role: 'ceo' | 'user';
  text: string;
  timestamp: number;
}

interface SpotlightState {
  target: SpotlightTarget;
  rect: DOMRect | null;
}

interface CoCeoContextValue {
  isOpen: boolean;
  toggleOpen: () => void;
  close: () => void;

  founderId: 'alex' | 'linn';
  companyName: string;
  snapshot: WorkspaceSnapshot | null;

  currentTip: PageTip | null;
  messages: CoCeoMessage[];
  sendMessage: (text: string) => void;
  isStreaming: boolean;
  streamingContent: string;

  spotlight: SpotlightState | null;
  startSpotlightTour: () => void;
  nextSpotlight: () => void;
  closeSpotlight: () => void;
  spotlightIndex: number;
  spotlightTotal: number;

  isFirstVisit: boolean;
  dismissIntro: () => void;
  showIntro: boolean;

  /* Alerts */
  alerts: CoCeoAlert[];
  hasAlerts: boolean;

  /* Onboarding */
  onboardingActive: boolean;
  onboardingStep: OnboardingStep | null;
  onboardingStepIndex: number;
  onboardingTotalSteps: number;
  advanceOnboarding: () => void;
  skipOnboarding: () => void;
}

const CoCeoContext = createContext<CoCeoContextValue | null>(null);

export function useCoCeo() {
  const ctx = useContext(CoCeoContext);
  if (!ctx) throw new Error('useCoCeo must be inside CoCeoProvider');
  return ctx;
}

/* ── Seen pages persistence ── */
const SEEN_KEY = 'cocreators-coceo-seen';
function getSeenPages(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch { return new Set(); }
}
function markPageSeen(page: string) {
  if (typeof window === 'undefined') return;
  const seen = getSeenPages();
  seen.add(page);
  try { localStorage.setItem(SEEN_KEY, JSON.stringify([...seen])); } catch {}
}

/* ── Provider ── */

export function CoCeoProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = useSession();
  const userId = session?.user?.id ?? null;

  const [isOpen, setIsOpen] = useState(false);
  const [showIntro, setShowIntro] = useState(false);
  const [messages, setMessages] = useState<CoCeoMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const [spotlightIndex, setSpotlightIndex] = useState(-1);
  const [spotlightRect, setSpotlightRect] = useState<DOMRect | null>(null);

  // Config from API
  const [founderId, setFounderId] = useState<'alex' | 'linn'>('alex');
  const [companyName, setCompanyName] = useState('');
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot | null>(null);

  // Alerts
  const [alerts, setAlerts] = useState<CoCeoAlert[]>([]);
  const prevSnapshotRef = useRef<WorkspaceSnapshot | null>(null);

  // Onboarding
  const [onboardingState, setOnboardingState] = useState(() => loadOnboardingState());

  const socketRef = useRef<Socket | null>(null);
  const dynamicSpotlightRef = useRef<SpotlightTarget | null>(null);
  const overlaySessionId = userId ? `overlay-${userId}` : null;

  /* ── Fetch config on mount ── */
  useEffect(() => {
    if (!userId) return;
    fetch('/api/co-ceo/config')
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (!data) return;
        setFounderId(data.founderId === 'linn' ? 'linn' : 'alex');
        setCompanyName(data.companyName || '');
        setSnapshot(data.snapshot || null);
      })
      .catch(() => {});
  }, [userId]);

  /* ── Alert polling: re-fetch snapshot every 30s, detect changes ── */
  useEffect(() => {
    if (!userId) return;
    const poll = setInterval(() => {
      fetch('/api/co-ceo/config')
        .then((r) => r.ok ? r.json() : null)
        .then((data) => {
          if (!data?.snapshot) return;
          const newSnapshot = data.snapshot as WorkspaceSnapshot;
          const newAlerts = detectAlerts(prevSnapshotRef.current, newSnapshot);
          if (newAlerts.length > 0) {
            setAlerts((prev) => [...newAlerts, ...prev].slice(0, 10));
            // Inject alert message into chat
            const alertMsg = formatAlertsMessage(newAlerts, founderId === 'linn' ? 'Linn' : 'Alex');
            if (alertMsg) {
              setMessages((prev) => [
                ...prev,
                { id: `alert-${Date.now()}`, role: 'ceo' as const, text: alertMsg, timestamp: Date.now() },
              ]);
              setIsOpen(true); // Pop open overlay when there's an alert
            }
          }
          prevSnapshotRef.current = newSnapshot;
          setSnapshot(newSnapshot);
        })
        .catch(() => {});
    }, 30000);
    return () => clearInterval(poll);
  }, [userId, founderId]);

  /* ── Onboarding: auto-start for new users ── */
  useEffect(() => {
    if (!userId || onboardingState.completed) return;
    // Auto-start onboarding on first ever visit
    if (onboardingState.currentStepIndex === 0 && messages.length === 0) {
      const step = ONBOARDING_STEPS[0];
      if (step) {
        setIsOpen(true);
        setMessages((prev) => {
          if (prev.some((m) => m.id === `onboard-${step.id}`)) return prev;
          return [...prev, { id: `onboard-${step.id}`, role: 'ceo' as const, text: step.message, timestamp: Date.now() }];
        });
      }
    }
  }, [userId, onboardingState.completed, onboardingState.currentStepIndex, messages.length]);

  const advanceOnboarding = useCallback(() => {
    const nextIndex = onboardingState.currentStepIndex + 1;
    if (nextIndex >= ONBOARDING_STEPS.length) {
      markOnboardingComplete();
      setOnboardingState({ completed: true, currentStepIndex: nextIndex, stepsCompleted: ONBOARDING_STEPS.map((s) => s.id) });
      return;
    }
    const nextStep = ONBOARDING_STEPS[nextIndex];
    const newState = {
      completed: false,
      currentStepIndex: nextIndex,
      stepsCompleted: [...onboardingState.stepsCompleted, ONBOARDING_STEPS[onboardingState.currentStepIndex]?.id].filter(Boolean) as string[],
    };
    saveOnboardingState(newState);
    setOnboardingState(newState);

    // Add step message
    if (nextStep) {
      setMessages((prev) => [
        ...prev,
        { id: `onboard-${nextStep.id}`, role: 'ceo' as const, text: nextStep.message, timestamp: Date.now() },
      ]);
      // Navigate if step has a target
      if (nextStep.navigateTo) {
        router.push(nextStep.navigateTo);
      }
      // Spotlight if step has a target selector
      if (nextStep.spotlightSelector) {
        setTimeout(() => {
          const el = document.querySelector(nextStep.spotlightSelector!);
          if (el) {
            dynamicSpotlightRef.current = {
              selector: nextStep.spotlightSelector!,
              message: nextStep.message,
              position: 'right',
            };
            setSpotlightIndex(0);
            setSpotlightRect(el.getBoundingClientRect());
          }
        }, 500); // Small delay for page to render after navigation
      }
    }
  }, [onboardingState, router]);

  const skipOnboarding = useCallback(() => {
    markOnboardingComplete();
    setOnboardingState({ completed: true, currentStepIndex: ONBOARDING_STEPS.length, stepsCompleted: [] });
    setSpotlightIndex(-1);
    setSpotlightRect(null);
    dynamicSpotlightRef.current = null;
  }, []);

  const onboardingActive = !onboardingState.completed;
  const onboardingStep = onboardingActive && onboardingState.currentStepIndex < ONBOARDING_STEPS.length
    ? ONBOARDING_STEPS[onboardingState.currentStepIndex]
    : null;

  /* Overlay ChatSession is auto-created by socket chat:join handler (server.ts:182-198).
     No need to POST /api/chat here — that caused race conditions with the chat page's
     own POST, making the browser navigate to the wrong (overlay) session ID. */

  /* ── Socket.IO connection ── */
  useEffect(() => {
    if (!overlaySessionId || !userId) return;

    const socket = ioClient({
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('chat:join', { sessionId: overlaySessionId, userId });
      socket.emit('overlay:page', { page: pathname });
    });

    // Load existing messages
    socket.on('chat:messages', (data: { messages: Array<{ id: string; role: string; content: string; characterId?: string; createdAt: string }> }) => {
      const mapped: CoCeoMessage[] = data.messages.map((m) => ({
        id: m.id,
        role: m.role === 'USER' ? 'user' as const : 'ceo' as const,
        text: m.content || '',
        timestamp: new Date(m.createdAt).getTime(),
      }));
      setMessages(mapped);
    });

    // Streaming response chunks
    socket.on('chat:response', (data: { messageId: string; content: string; done: boolean }) => {
      if (data.done) {
        setIsStreaming(false);
        setStreamingContent('');
      } else {
        setIsStreaming(true);
        setStreamingContent(data.content);
      }
    });

    // Final saved message
    socket.on('chat:message:new', (data: { id: string; role: string; content: string; characterId?: string; createdAt: string | Date }) => {
      const msg: CoCeoMessage = {
        id: data.id,
        role: data.role === 'USER' ? 'user' : 'ceo',
        text: data.content || '',
        timestamp: new Date(data.createdAt).getTime(),
      };
      setMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev;
        return [...prev, msg];
      });
    });

    socket.on('chat:typing', (data: { isTyping: boolean }) => {
      if (data.isTyping) setIsStreaming(true);
    });

    // ── Tool result events from server ──
    socket.on('overlay:navigate', (data: { path: string; reason?: string }) => {
      if (data.path) router.push(data.path);
    });

    socket.on('overlay:spotlight', (data: { selector: string; message: string }) => {
      if (data.selector) {
        const el = document.querySelector(data.selector);
        if (el) {
          setSpotlightIndex(0);
          setSpotlightRect(el.getBoundingClientRect());
          // Store the dynamic spotlight target
          dynamicSpotlightRef.current = { selector: data.selector, message: data.message, position: 'bottom' };
        }
      }
    });

    return () => {
      socket.emit('chat:leave', { sessionId: overlaySessionId });
      socket.disconnect();
      socketRef.current = null;
    };
  }, [overlaySessionId, userId, pathname]);

  /* ── Send current page to server on route change ── */
  useEffect(() => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('overlay:page', { page: pathname });
    }
  }, [pathname]);

  /* ── Page tips ── */
  const currentTip = useMemo(() => getTipForPage(pathname), [pathname]);
  const isFirstVisit = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return !getSeenPages().has(pathname);
  }, [pathname]);

  useEffect(() => {
    if (isFirstVisit && currentTip && messages.length === 0) {
      setShowIntro(true);
    } else {
      setShowIntro(false);
    }
  }, [pathname, isFirstVisit, currentTip, messages.length]);

  const dismissIntro = useCallback(() => {
    setShowIntro(false);
    markPageSeen(pathname);
  }, [pathname]);

  const toggleOpen = useCallback(() => setIsOpen((p) => !p), []);
  const close = useCallback(() => { setIsOpen(false); setShowIntro(false); }, []);

  /* ── Send message via Socket.IO ── */
  const sendMessage = useCallback((text: string) => {
    if (!socketRef.current?.connected || !overlaySessionId || !userId) return;
    socketRef.current.emit('chat:message', {
      sessionId: overlaySessionId,
      content: text,
      userId,
    });
  }, [overlaySessionId, userId]);

  /* ── Spotlight system ── */
  const spotlights = currentTip?.spotlights ?? [];
  const spotlightTotal = spotlights.length;

  const resolveRect = useCallback((selector: string) => {
    const el = document.querySelector(selector);
    return el ? el.getBoundingClientRect() : null;
  }, []);

  const startSpotlightTour = useCallback(() => {
    if (spotlights.length === 0) return;
    setSpotlightIndex(0);
    setSpotlightRect(resolveRect(spotlights[0].selector));
  }, [spotlights, resolveRect]);

  const nextSpotlight = useCallback(() => {
    const next = spotlightIndex + 1;
    if (next >= spotlights.length) {
      setSpotlightIndex(-1);
      setSpotlightRect(null);
      return;
    }
    setSpotlightIndex(next);
    setSpotlightRect(resolveRect(spotlights[next].selector));
  }, [spotlightIndex, spotlights, resolveRect]);

  const closeSpotlight = useCallback(() => {
    setSpotlightIndex(-1);
    setSpotlightRect(null);
    dynamicSpotlightRef.current = null;
  }, []);

  const spotlight = spotlightIndex >= 0
    ? {
        target: dynamicSpotlightRef.current || (spotlightIndex < spotlights.length ? spotlights[spotlightIndex] : null),
        rect: spotlightRect,
      }
    : null;
  // Clean type — ensure target is never null when spotlight is active
  const safeSpotlight = spotlight?.target ? spotlight as SpotlightState : null;

  const value = useMemo<CoCeoContextValue>(() => ({
    isOpen, toggleOpen, close,
    founderId, companyName, snapshot,
    currentTip,
    messages, sendMessage, isStreaming, streamingContent,
    spotlight: safeSpotlight, startSpotlightTour, nextSpotlight, closeSpotlight, spotlightIndex, spotlightTotal,
    isFirstVisit, dismissIntro, showIntro,
    alerts, hasAlerts: alerts.length > 0,
    onboardingActive, onboardingStep, onboardingStepIndex: onboardingState.currentStepIndex,
    onboardingTotalSteps: ONBOARDING_STEPS.length, advanceOnboarding, skipOnboarding,
  }), [
    isOpen, toggleOpen, close,
    founderId, companyName, snapshot,
    currentTip,
    messages, sendMessage, isStreaming, streamingContent,
    safeSpotlight, startSpotlightTour, nextSpotlight, closeSpotlight, spotlightIndex, spotlightTotal,
    isFirstVisit, dismissIntro, showIntro,
    alerts,
    onboardingActive, onboardingStep, onboardingState.currentStepIndex, advanceOnboarding, skipOnboarding,
  ]);

  return (
    <CoCeoContext.Provider value={value}>
      {children}
    </CoCeoContext.Provider>
  );
}
