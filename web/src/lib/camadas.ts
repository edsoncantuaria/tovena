import { useEffect, useRef, type RefObject } from 'react';

/** Pilha única de camadas (modal, gaveta, lista flutuante, menu): Esc fecha só o topo. */
interface Camada {
  fechar: () => void;
  elemento: () => HTMLElement | null;
  prende: boolean;
}

const pilha: Camada[] = [];
let travas = 0;

const FOCAVEIS =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]):not([tabindex="-1"]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function focaveis(raiz: HTMLElement): HTMLElement[] {
  return [...raiz.querySelectorAll<HTMLElement>(FOCAVEIS)].filter(
    (el) => el.getClientRects().length > 0,
  );
}

function aoTeclar(e: KeyboardEvent): void {
  const topo = pilha[pilha.length - 1];
  if (!topo) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    topo.fechar();
    return;
  }
  if (e.key !== 'Tab' || !topo.prende) return;
  const raiz = topo.elemento();
  if (!raiz) return;
  const itens = focaveis(raiz);
  const primeiro = itens[0];
  const ultimo = itens[itens.length - 1];
  if (!primeiro || !ultimo) {
    e.preventDefault();
    return;
  }
  const atual = document.activeElement;
  const fora = !raiz.contains(atual);
  if (e.shiftKey && (atual === primeiro || fora)) {
    e.preventDefault();
    ultimo.focus();
  } else if (!e.shiftKey && (atual === ultimo || fora)) {
    e.preventDefault();
    primeiro.focus();
  }
}

function travar(): () => void {
  travas += 1;
  document.documentElement.classList.add('trava-rolagem');
  return () => {
    travas -= 1;
    if (travas === 0) document.documentElement.classList.remove('trava-rolagem');
  };
}

interface OpcoesCamada {
  aberta: boolean;
  fechar: () => void;
  ref: RefObject<HTMLElement | null>;
  /** Diálogos: prendem o foco, travam o fundo e devolvem o foco a quem abriu. */
  dialogo?: boolean;
  /** Só prende o foco (ex.: calendário flutuante), sem travar o fundo. */
  prende?: boolean;
}

export function useCamada(opcoes: OpcoesCamada): void {
  const { aberta, fechar, ref, dialogo = false, prende = false } = opcoes;
  const fecharRef = useRef(fechar);
  fecharRef.current = fechar;

  useEffect(() => {
    if (!aberta) return;
    const origem = document.activeElement as HTMLElement | null;
    const camada: Camada = {
      fechar: () => fecharRef.current(),
      elemento: () => ref.current,
      prende: dialogo || prende,
    };
    if (pilha.length === 0) window.addEventListener('keydown', aoTeclar, true);
    pilha.push(camada);
    const destravar = dialogo ? travar() : null;

    if (dialogo && ref.current) {
      const raiz = ref.current;
      const itens = focaveis(raiz);
      const alvo =
        raiz.querySelector<HTMLElement>('[data-foco-inicial]') ??
        itens.find((el) => el.matches('input, textarea, .seletor-botao')) ??
        itens[0];
      alvo?.focus();
    }

    return () => {
      const i = pilha.indexOf(camada);
      if (i >= 0) pilha.splice(i, 1);
      if (pilha.length === 0) window.removeEventListener('keydown', aoTeclar, true);
      destravar?.();
      if (dialogo && origem?.isConnected) origem.focus();
    };
  }, [aberta, dialogo, prende, ref]);
}

/** Fecha listas e menus ao clicar fora (o rótulo associado conta como dentro). */
export function useCliqueFora(
  aberta: boolean,
  fechar: () => void,
  refs: ReadonlyArray<RefObject<HTMLElement | null>>,
  idRotulado?: string,
): void {
  const fecharRef = useRef(fechar);
  fecharRef.current = fechar;
  const refsRef = useRef(refs);
  refsRef.current = refs;

  useEffect(() => {
    if (!aberta) return;
    const aoApertar = (e: MouseEvent): void => {
      const alvo = e.target as Element;
      if (refsRef.current.some((r) => r.current?.contains(alvo))) return;
      if (idRotulado && alvo.closest(`label[for="${idRotulado}"]`)) return;
      fecharRef.current();
    };
    document.addEventListener('mousedown', aoApertar);
    return () => document.removeEventListener('mousedown', aoApertar);
  }, [aberta, idRotulado]);
}
