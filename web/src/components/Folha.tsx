import { useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useCamada } from '../lib/camadas.js';

/** Folha inferior do celular: fundo travado, foco preso e Esc ou toque fora para fechar. */
export function Folha(props: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}): ReactNode {
  return props.open ? <Aberta {...props} /> : null;
}

function Aberta({ title, onClose, children }: Parameters<typeof Folha>[0]): ReactNode {
  const caixa = useRef<HTMLDivElement>(null);
  useCamada({ aberta: true, fechar: onClose, ref: caixa, dialogo: true });
  return createPortal(
    <div
      className="folha-fundo"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="mais-folha" role="dialog" aria-modal="true" aria-label={title} ref={caixa}>
        {children}
      </div>
    </div>,
    document.body,
  );
}
