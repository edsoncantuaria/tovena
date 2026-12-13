import type { ReactNode } from 'react';

export interface ToastProps {
  text: string;
  actionLabel?: string;
  onAction?: () => void;
  onClose?: () => void;
  tone?: 'info' | 'error';
}

export function Toast({
  text,
  actionLabel,
  onAction,
  onClose,
  tone = 'info',
}: ToastProps): ReactNode {
  return (
    <div
      className={`toast-clean${tone === 'error' ? ' toast-erro' : ''}`}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      <span>{text}</span>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={() => {
            onAction();
            onClose?.();
          }}
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
