import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { CircleAlert, CircleCheck, Info, X } from 'lucide-react';
import { useT } from '../i18n/messages.js';

export type TomAviso = 'info' | 'sucesso' | 'erro';

export type Notify = (text: string, actionLabel?: string, run?: () => void, tom?: TomAviso) => void;

interface Aviso {
  id: number;
  text: string;
  label?: string;
  run?: () => void;
  tom: TomAviso;
}

const AvisoContext = createContext<Notify>(() => undefined);

export const useAviso = (): Notify => useContext(AvisoContext);

const ICONE = { info: Info, sucesso: CircleCheck, erro: CircleAlert };
const DURACAO: Record<TomAviso, number> = { info: 6000, sucesso: 6000, erro: 10000 };

/** Um único aviso por vez: o novo substitui o anterior, com o próprio prazo. */
export function AvisosProvider({ children }: { children: ReactNode }): ReactNode {
  const t = useT();
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [pausado, setPausado] = useState(false);
  const [saindo, setSaindo] = useState(false);
  const seq = useRef(0);

  const notify = useCallback<Notify>((text, label, run, tom = 'sucesso') => {
    seq.current += 1;
    setPausado(false);
    setSaindo(false);
    setAviso({ id: seq.current, text, label, run, tom });
  }, []);

  useEffect(() => {
    if (!aviso || pausado) return;
    const timer = window.setTimeout(() => setSaindo(true), DURACAO[aviso.tom]);
    return () => window.clearTimeout(timer);
  }, [aviso, pausado]);

  useEffect(() => {
    if (!saindo) return;
    const timer = window.setTimeout(() => setAviso(null), 140);
    return () => window.clearTimeout(timer);
  }, [saindo]);

  const Icone = aviso ? ICONE[aviso.tom] : Info;

  return (
    <AvisoContext.Provider value={notify}>
      {children}
      <div className="avisos" aria-live="polite">
        {aviso && (
          <div
            key={aviso.id}
            className={`toast-clean toast-${aviso.tom}${saindo ? ' saindo' : ''}`}
            role={aviso.tom === 'erro' ? 'alert' : 'status'}
            onMouseEnter={() => setPausado(true)}
            onMouseLeave={() => setPausado(false)}
            onFocus={() => setPausado(true)}
            onBlur={() => setPausado(false)}
          >
            <Icone size={16} aria-hidden="true" />
            <span className="toast-texto">{aviso.text}</span>
            {aviso.label && aviso.run && (
              <button
                type="button"
                className="toast-acao"
                onClick={() => {
                  aviso.run?.();
                  setAviso((atual) => (atual?.id === aviso.id ? null : atual));
                }}
              >
                {aviso.label}
              </button>
            )}
            <button
              type="button"
              className="toast-fecha"
              aria-label={t('common.dismiss')}
              onClick={() => setSaindo(true)}
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </AvisoContext.Provider>
  );
}
