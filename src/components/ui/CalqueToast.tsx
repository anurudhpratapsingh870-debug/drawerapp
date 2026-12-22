import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  CalqueToastInput,
  CalqueToastItem,
  enqueueToast,
  markToastExiting,
  removeToastById,
} from '../../utils/uiMotionEngine';
import { playTactileSound } from '../../utils/tactileSound';
import { IconClose } from '../icons/VelumIcons';

const GLOBAL_TOAST_EVENT = 'calque-global-toast';

/**
 * Imperative toast emitter so non-hook callers, studio actions, and deep helpers
 * can trigger consistent animated Calque notifications anywhere in the app.
 */
export function emitCalqueToast(input: CalqueToastInput): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<CalqueToastInput>(GLOBAL_TOAST_EVENT, { detail: input }));
}

interface CalqueToastContextValue {
  toasts: readonly CalqueToastItem[];
  showToast: (input: CalqueToastInput | string) => string;
  dismissToast: (id: string) => void;
}

const CalqueToastContext = createContext<CalqueToastContextValue>({
  toasts: [],
  showToast: () => '',
  dismissToast: () => {},
});

export function useCalqueToast(): CalqueToastContextValue {
  return useContext(CalqueToastContext);
}

const TONE_DOT_CLASS: Record<CalqueToastItem['tone'], string> = {
  default: 'bg-[var(--velum-ink-muted)]',
  info: 'bg-[var(--velum-accent)]',
  success: 'bg-[var(--velum-success)]',
  warning: 'bg-[var(--velum-warning)]',
  danger: 'bg-[var(--velum-danger)]',
};

export function CalqueToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<CalqueToastItem[]>([]);
  const timersRef = useRef<Map<string, number>>(new Map());

  const clearTimer = useCallback((id: string) => {
    const existing = timersRef.current.get(id);
    if (existing !== undefined) {
      window.clearTimeout(existing);
      timersRef.current.delete(id);
    }
  }, []);

  const dismissToast = useCallback(
    (id: string) => {
      clearTimer(id);
      setToasts((prev) => markToastExiting(prev, id));
      window.setTimeout(() => {
        setToasts((prev) => removeToastById(prev, id));
      }, 170);
    },
    [clearTimer]
  );

  const showToast = useCallback(
    (rawInput: CalqueToastInput | string): string => {
      const input: CalqueToastInput =
        typeof rawInput === 'string' ? { title: rawInput } : rawInput;
      let createdId = '';

      setToasts((prev) => {
        const res = enqueueToast(prev, input, Date.now());
        createdId = res.toast.id;
        clearTimer(createdId);
        const timer = window.setTimeout(() => {
          dismissToast(createdId);
        }, res.toast.durationMs);
        timersRef.current.set(createdId, timer);
        return res.list;
      });

      if (!input.silent) {
        const soundTone = input.tone ?? (input.kind === 'error' ? 'danger' : input.kind) ?? 'default';
        if (soundTone === 'success') playTactileSound('success');
        else if (soundTone === 'danger') playTactileSound('error');
        else playTactileSound('pop');
      }

      return createdId;
    },
    [clearTimer, dismissToast]
  );

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<CalqueToastInput>).detail;
      if (detail?.title || detail?.message) {
        showToast(detail);
      }
    };
    window.addEventListener(GLOBAL_TOAST_EVENT, handler);
    return () => {
      window.removeEventListener(GLOBAL_TOAST_EVENT, handler);
      timersRef.current.forEach((timerId) => window.clearTimeout(timerId));
      timersRef.current.clear();
    };
  }, [showToast]);

  return (
    <CalqueToastContext.Provider value={{ toasts, showToast, dismissToast }}>
      {children}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          aria-atomic="false"
          data-testid="calque-toast-stack"
          className="oc-toast-stack"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              role="status"
              data-testid={`calque-toast-item-${toast.id}`}
              data-tone={toast.tone}
              className={`oc-toast-item ${toast.exiting ? 'oc-toast-exit' : ''}`}
            >
              <span
                aria-hidden="true"
                className={`w-2 h-2 rounded-full shrink-0 ${TONE_DOT_CLASS[toast.tone]}`}
              />
              <div className="flex-1 min-w-0">
                <div className="text-[12.5px] font-medium leading-snug text-[var(--velum-ink)] truncate">
                  {toast.title}
                </div>
                {toast.description && (
                  <div className="text-[11.5px] leading-snug text-[var(--velum-ink-secondary)] mt-0.5 line-clamp-2">
                    {toast.description}
                  </div>
                )}
              </div>
              {toast.action && (
                <button
                  type="button"
                  onClick={() => {
                    playTactileSound('click');
                    toast.action?.onClick();
                    dismissToast(toast.id);
                  }}
                  className="calque-btn-secondary !h-6.5 !px-2 !text-[11px] shrink-0"
                >
                  {toast.action.label}
                </button>
              )}
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismissToast(toast.id)}
                className="w-6 h-6 rounded-[6px] inline-flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] transition-colors shrink-0 cursor-pointer"
              >
                <IconClose size={12} />
              </button>
            </div>
          ))}
        </div>
      )}
    </CalqueToastContext.Provider>
  );
}
