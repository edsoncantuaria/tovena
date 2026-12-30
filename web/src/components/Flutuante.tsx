import { useLayoutEffect, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';

interface Props {
  ancora: RefObject<HTMLElement | null>;
  caixa: RefObject<HTMLDivElement | null>;
  className: string;
  role: 'listbox' | 'dialog' | 'menu';
  rotulo: string;
  alinhar?: 'inicio' | 'fim';
  children: ReactNode;
}

const MARGEM = 8;
const ALTURA_MAXIMA = 380;

function posicionar(ancora: HTMLElement, caixa: HTMLElement, alinhar: 'inicio' | 'fim'): void {
  const r = ancora.getBoundingClientRect();
  const barra = document.querySelector('.barra-baixo');
  const reserva = barra ? barra.getBoundingClientRect().height : 0;
  caixa.style.minWidth = `${r.width}px`;
  caixa.style.maxHeight = 'none';
  const natural = caixa.scrollHeight + 2;
  const abaixo = window.innerHeight - reserva - r.bottom - MARGEM;
  const acima = r.top - MARGEM;
  const paraBaixo = natural <= abaixo || abaixo >= acima;
  const altura = Math.min(natural, ALTURA_MAXIMA, Math.max(120, paraBaixo ? abaixo : acima));
  const largura = caixa.offsetWidth;
  const esquerda = alinhar === 'fim' ? r.right - largura : r.left;
  caixa.style.maxHeight = `${altura}px`;
  caixa.style.top = `${Math.max(MARGEM, paraBaixo ? r.bottom + 4 : r.top - altura - 4)}px`;
  caixa.style.left = `${Math.max(MARGEM, Math.min(esquerda, window.innerWidth - largura - MARGEM))}px`;
}

/** Lista, calendário ou menu fora do fluxo: nunca é cortado por modal, gaveta ou barra inferior. */
export function Flutuante(props: Props): ReactNode {
  const { ancora, caixa, alinhar = 'inicio' } = props;

  useLayoutEffect(() => {
    const atualizar = (): void => {
      if (ancora.current && caixa.current) posicionar(ancora.current, caixa.current, alinhar);
    };
    atualizar();
    const aoRolar = (e: Event): void => {
      if (e.target !== caixa.current) atualizar();
    };
    window.addEventListener('resize', atualizar);
    window.addEventListener('scroll', aoRolar, true);
    return () => {
      window.removeEventListener('resize', atualizar);
      window.removeEventListener('scroll', aoRolar, true);
    };
  });

  return createPortal(
    <div
      ref={caixa}
      className={`flutuante ${props.className}`}
      role={props.role}
      aria-label={props.rotulo}
    >
      {props.children}
    </div>,
    document.body,
  );
}
