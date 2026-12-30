import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Flutuante } from './Flutuante.js';
import { focaveis, useCamada, useCliqueFora } from '../lib/camadas.js';

interface Props {
  rotulo: string;
  classeBotao: string;
  botao: ReactNode;
  /** Recebe `fechar` para os itens encerrarem o menu ao agir. */
  children: (fechar: () => void) => ReactNode;
}

export function Menu({ rotulo, classeBotao, botao, children }: Props): ReactNode {
  const [aberto, setAberto] = useState(false);
  const gatilho = useRef<HTMLButtonElement>(null);
  const caixa = useRef<HTMLDivElement>(null);

  const fechar = (): void => {
    if (caixa.current?.contains(document.activeElement)) gatilho.current?.focus();
    setAberto(false);
  };
  useCamada({ aberta: aberto, fechar, ref: caixa });
  useCliqueFora(aberto, () => setAberto(false), [gatilho, caixa]);

  useEffect(() => {
    if (aberto && caixa.current) focaveis(caixa.current)[0]?.focus();
  }, [aberto]);

  function teclar(e: KeyboardEvent): void {
    if (!caixa.current) return;
    if (e.key === 'Tab') return fechar();
    const itens = focaveis(caixa.current);
    const atual = itens.indexOf(document.activeElement as HTMLElement);
    const destino = {
      ArrowDown: (atual + 1) % itens.length,
      ArrowUp: (atual - 1 + itens.length) % itens.length,
      Home: 0,
      End: itens.length - 1,
    }[e.key];
    if (destino === undefined) return;
    e.preventDefault();
    itens[destino]?.focus();
  }

  return (
    <span className="menu-wrap">
      <button
        ref={gatilho}
        type="button"
        className={classeBotao}
        aria-label={rotulo}
        aria-haspopup="menu"
        aria-expanded={aberto}
        onClick={() => setAberto((v) => !v)}
      >
        {botao}
      </button>
      {aberto && (
        <Flutuante
          ancora={gatilho}
          caixa={caixa}
          className="menu-pop"
          role="menu"
          rotulo={rotulo}
          alinhar="fim"
        >
          <div className="menu-itens" onKeyDown={teclar}>
            {children(fechar)}
          </div>
        </Flutuante>
      )}
    </span>
  );
}
