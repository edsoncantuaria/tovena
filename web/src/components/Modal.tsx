import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useCamada } from '../lib/camadas.js';
import { useT } from '../i18n/messages.js';

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

const SAIDA_MS = 140;

/** Mantém o diálogo na tela durante a animação de saída, com o último conteúdo exibido. */
export function Modal(props: ModalProps): ReactNode {
  const [montado, setMontado] = useState(props.open);
  const ultimo = useRef(props);
  if (props.open) ultimo.current = props;

  useEffect(() => {
    if (props.open) {
      setMontado(true);
      return;
    }
    const timer = window.setTimeout(() => setMontado(false), SAIDA_MS);
    return () => window.clearTimeout(timer);
  }, [props.open]);

  if (!props.open && !montado) return null;
  return <Dialogo {...ultimo.current} saindo={!props.open} />;
}

function Dialogo({
  title,
  onClose,
  children,
  saindo,
}: ModalProps & { saindo: boolean }): ReactNode {
  const t = useT();
  const card = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useCamada({ aberta: !saindo, fechar: onClose, ref: card, dialogo: true });

  return createPortal(
    <div
      className={saindo ? 'modal-backdrop saindo' : 'modal-backdrop'}
      role={saindo ? undefined : 'alertdialog'}
      aria-modal={saindo ? undefined : true}
      aria-labelledby={saindo ? undefined : titleId}
      aria-hidden={saindo || undefined}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card" ref={card}>
        <div className="modal-topo">
          <h3 id={titleId}>{title}</h3>
          <button
            type="button"
            className="modal-fecha"
            aria-label={t('common.closeDialog')}
            onClick={onClose}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <div className="modal-corpo">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
