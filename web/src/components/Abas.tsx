import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

export interface Aba<K extends string> {
  id: K;
  rotulo: string;
}

interface Props<K extends string> {
  nome: string;
  rotulo: string;
  abas: Aba<K>[];
  ativa: K;
  onMudar: (id: K) => void;
  children?: ReactNode;
}

/** Abas acessíveis: setas, Home e End movem a seleção; o painel é o do item ativo. */
export function Abas<K extends string>({
  nome,
  rotulo,
  abas,
  ativa,
  onMudar,
  children,
}: Props<K>): ReactNode {
  const lista = useRef<HTMLDivElement>(null);
  const [traco, setTraco] = useState({ x: 0, largura: 0 });

  useLayoutEffect(() => {
    const raiz = lista.current;
    if (!raiz) return;
    const medir = (): void => {
      const alvo = raiz.querySelector<HTMLElement>('[aria-selected="true"]');
      if (alvo) setTraco({ x: alvo.offsetLeft, largura: alvo.offsetWidth });
    };
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(raiz);
    return () => observador.disconnect();
  }, [ativa, abas.map((a) => a.rotulo).join()]);

  function teclar(e: KeyboardEvent): void {
    const atual = abas.findIndex((a) => a.id === ativa);
    const destino = {
      ArrowRight: (atual + 1) % abas.length,
      ArrowLeft: (atual - 1 + abas.length) % abas.length,
      Home: 0,
      End: abas.length - 1,
    }[e.key];
    if (destino === undefined) return;
    e.preventDefault();
    const aba = abas[destino];
    if (!aba) return;
    onMudar(aba.id);
    lista.current?.querySelector<HTMLElement>(`#${nome}-aba-${aba.id}`)?.focus();
  }

  return (
    <div className="abas" role="tablist" aria-label={rotulo} ref={lista} onKeyDown={teclar}>
      {abas.map((a) => (
        <button
          key={a.id}
          id={`${nome}-aba-${a.id}`}
          type="button"
          role="tab"
          aria-selected={a.id === ativa}
          aria-controls={`${nome}-painel-${a.id}`}
          tabIndex={a.id === ativa ? 0 : -1}
          onClick={() => onMudar(a.id)}
        >
          {a.rotulo}
        </button>
      ))}
      {children}
      <span
        className="abas-traco"
        aria-hidden="true"
        style={{ transform: `translateX(${traco.x}px) scaleX(${traco.largura})` }}
      />
    </div>
  );
}

export function PainelAba({
  nome,
  id,
  ativa,
  className,
  children,
}: {
  nome: string;
  id: string;
  ativa: string;
  className?: string;
  children: ReactNode;
}): ReactNode {
  return (
    <div
      id={`${nome}-painel-${id}`}
      role="tabpanel"
      aria-labelledby={`${nome}-aba-${id}`}
      hidden={id !== ativa}
      className={className}
    >
      {children}
    </div>
  );
}
