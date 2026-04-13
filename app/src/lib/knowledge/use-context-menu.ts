'use client';

/**
 * useContextMenu — port of myDrive's
 *   mydrive-reference/src/hooks/contextMenu.ts
 *
 * Captures the clientX/Y of the right-click (or long-press) so the
 * ContextMenu component can render at exactly the cursor position.
 */

import { useCallback, useRef, useState } from 'react';

export interface ContextMenuState<T = unknown> {
  open: boolean;
  x: number;
  y: number;
  target: T | null;
}

export function useContextMenu<T = unknown>() {
  const [state, setState] = useState<ContextMenuState<T>>({
    open: false,
    x: 0,
    y: 0,
    target: null,
  });
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const open = useCallback(
    (e: React.MouseEvent | { clientX: number; clientY: number }, target: T) => {
      if ('preventDefault' in e) {
        e.preventDefault();
        e.stopPropagation();
      }
      setState({ open: true, x: e.clientX, y: e.clientY, target });
    },
    []
  );

  const close = useCallback(() => {
    setState((prev) => ({ ...prev, open: false, target: null }));
  }, []);

  const onTouchStart = useCallback(
    (e: React.TouchEvent, target: T) => {
      if (state.open) return;
      const touch = e.touches[0];
      const x = touch.clientX;
      const y = touch.clientY;
      longPressTimer.current = setTimeout(() => {
        setState({ open: true, x, y, target });
      }, 500);
    },
    [state.open]
  );

  const onTouchMove = useCallback(() => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }, []);

  const onTouchEnd = useCallback(() => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }, []);

  return {
    state,
    open,
    close,
    onTouchStart,
    onTouchMove,
    onTouchEnd,
  };
}
