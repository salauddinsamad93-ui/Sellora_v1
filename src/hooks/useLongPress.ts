import React, { useRef, useCallback } from "react";

interface UseLongPressOptions {
  delay?: number;
  moveThreshold?: number;
  onLongPress: () => void;
}

/**
 * Mobile-safe Press & Hold (~500ms) gesture hook.
 * - Cancels automatically if finger/pointer drags more than moveThreshold px (so scrolling stays smooth).
 * - Suppresses default browser context menu on mobile long-press.
 * - Exposes consumeLongPress() so standard onClick handlers don't fire after a long-press triggers.
 */
export function useLongPress({
  delay = 500,
  moveThreshold = 10,
  onLongPress,
}: UseLongPressOptions) {
  const timerRef = useRef<number | null>(null);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const triggeredRef = useRef(false);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const start = useCallback(
    (x: number, y: number) => {
      clearTimer();
      triggeredRef.current = false;
      startPosRef.current = { x, y };
      timerRef.current = window.setTimeout(() => {
        triggeredRef.current = true;
        timerRef.current = null;
        try {
          if (typeof navigator !== "undefined" && "vibrate" in navigator) {
            navigator.vibrate(18);
          }
        } catch {
          // ignore vibration unsupported
        }
        onLongPress();
      }, delay);
    },
    [clearTimer, delay, onLongPress]
  );

  const move = useCallback(
    (x: number, y: number) => {
      if (!startPosRef.current || timerRef.current === null) return;
      const dx = Math.abs(x - startPosRef.current.x);
      const dy = Math.abs(y - startPosRef.current.y);
      if (dx > moveThreshold || dy > moveThreshold) {
        clearTimer();
      }
    },
    [clearTimer, moveThreshold]
  );

  const cancel = useCallback(() => {
    clearTimer();
    startPosRef.current = null;
  }, [clearTimer]);

  const consumeLongPress = useCallback((): boolean => {
    if (triggeredRef.current) {
      triggeredRef.current = false;
      return true;
    }
    return false;
  }, []);

  const handlers = {
    onTouchStart: (e: React.TouchEvent) => {
      if (e.touches.length !== 1) {
        cancel();
        return;
      }
      start(e.touches[0].clientX, e.touches[0].clientY);
    },
    onTouchMove: (e: React.TouchEvent) => {
      if (e.touches.length === 1) {
        move(e.touches[0].clientX, e.touches[0].clientY);
      }
    },
    onTouchEnd: () => cancel(),
    onTouchCancel: () => cancel(),
    onMouseDown: (e: React.MouseEvent) => {
      if (e.button !== 0) return;
      start(e.clientX, e.clientY);
    },
    onMouseMove: (e: React.MouseEvent) => {
      if (timerRef.current !== null) {
        move(e.clientX, e.clientY);
      }
    },
    onMouseUp: () => cancel(),
    onMouseLeave: () => cancel(),
    onContextMenu: (e: React.MouseEvent) => {
      // Prevent default mobile long-press browser context menu on product cards
      e.preventDefault();
    },
  };

  return { handlers, consumeLongPress };
}
