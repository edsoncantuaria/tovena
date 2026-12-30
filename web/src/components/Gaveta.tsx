import { useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useCamada } from '../lib/camadas.js';

/** Gaveta lateral (folha no celular): fundo travado, foco preso, Esc fecha só o topo. */
export function Gaveta(props: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}): ReactNode {
  const caixa = useRef<HTMLElement>(null);
  useCamada({ aberta: true, fechar: props.onClose, ref: caixa, dialogo: true });
  return createPortal(
    <div
      className="drawer-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) props.onClose();
      }}
    >
      <aside
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-label={props.title}
        ref={caixa}
      >
        {props.children}
      </aside>
    </div>,
    document.body,
  );
}
