import React, { createContext, useCallback, useContext, useEffect } from 'react';
import { Toaster, toast as sonnerToast } from 'sonner';
import type { CalqueToastInput, CalqueToastItem } from '../../utils/uiMotionEngine';
import { playTactileSound } from '../../utils/tactileSound';

/**
 * Imperative toast emitter backed by `sonner` so non-hook callers, studio actions,
 * and deep helpers trigger crisp, stacked notifications consistently across the app.
 */
function dispatchSonnerToast(rawInput: CalqueToastInput | string): string {
  const input: CalqueToastInput =
    typeof rawInput === 'string' ? { title: rawInput } : rawInput;
  const title = input.title || input.message || '';
  const description = input.description ?? (input.title && input.message ? input.message : undefined);
  const tone =
    input.tone ??
    (input.kind === 'error' ? 'danger' : input.kind) ??
    'default';

  const opts = {
    description,
    duration: input.durationMs ?? 3200,
    action: input.action
      ? {
          label: input.action.label,
          onClick: () => {
            playTactileSound('click');
            input.action?.onClick();
          },
        }
      : undefined,
  };

  if (!input.silent) {
    if (tone === 'success') playTactileSound('success');
    else if (tone === 'danger') playTactileSound('error');
    else playTactileSound('pop');
  }

  let id: string | number;
  if (tone === 'success') id = sonnerToast.success(title, opts);
  else if (tone === 'danger') id = sonnerToast.error(title, opts);
  else if (tone === 'warning') id = sonnerToast.warning(title, opts);
  else if (tone === 'info') id = sonnerToast.info(title, opts);
  else id = sonnerToast(title, opts);

  return String(id);
}

export function emitCalqueToast(input: CalqueToastInput): void {
  if (typeof window === 'undefined') return;
  dispatchSonnerToast(input);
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

export function CalqueToastProvider({ children }: { children: React.ReactNode }) {
  const showToast = useCallback(
    (input: CalqueToastInput | string): string => dispatchSonnerToast(input),
    []
  );

  const dismissToast = useCallback((id: string) => {
    sonnerToast.dismiss(id);
  }, []);

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<CalqueToastInput>).detail;
      if (detail?.title || detail?.message) {
        dispatchSonnerToast(detail);
      }
    };
    window.addEventListener('calque-global-toast', handler);
    return () => window.removeEventListener('calque-global-toast', handler);
  }, []);

  return (
    <CalqueToastContext.Provider value={{ toasts: [], showToast, dismissToast }}>
      {children}
      <Toaster
        position="bottom-right"
        visibleToasts={4}
        gap={8}
        toastOptions={{
          unstyled: false,
          className:
            '!rounded-[10px] !border !border-[var(--velum-border-strong)] !bg-[var(--velum-surface)] !text-[var(--velum-ink)] !shadow-[var(--shadow-l2)] !font-[var(--sans)] !text-[12.5px]',
          descriptionClassName: '!text-[var(--velum-ink-secondary)] !text-[12px]',
        }}
      />
    </CalqueToastContext.Provider>
  );
}
