import { useEffect, useRef, type ReactNode } from 'react';

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

export function Modal({ open, title, onClose, children }: ModalProps): ReactNode {
  const card = useRef<HTMLDivElement>(null);

  // Leva o foco para o diálogo e devolve a quem o abriu.
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    card.current?.querySelector<HTMLElement>('input, select, button')?.focus();
    return () => opener?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="alertdialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card" ref={card}>
        <h3>{title}</h3>
        {children}
      </div>
    </div>
  );
}
