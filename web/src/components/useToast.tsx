import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Toast } from './Toast.js';
import type { Notify } from './LeadPanel.js';

interface ToastState {
  text: string;
  label?: string;
  run?: () => void;
}

/** Aviso transitório com próximo passo opcional; some sozinho em 6 s. */
export function useToast(): { notify: Notify; toast: ReactNode } {
  const [state, setState] = useState<ToastState | null>(null);
  const timer = useRef<number | null>(null);

  const notify = useCallback<Notify>((text, label, run) => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    setState({ text, label, run });
    timer.current = window.setTimeout(() => setState(null), 6000);
  }, []);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  const toast = state && (
    <Toast
      text={state.text}
      actionLabel={state.label}
      onAction={state.run}
      onClose={() => setState(null)}
    />
  );
  return { notify, toast };
}
