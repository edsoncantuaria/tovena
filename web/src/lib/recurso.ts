import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react';

export interface Recurso<T> {
  dados: T | null;
  erro: string;
  carregando: boolean;
  recarregar: () => Promise<void>;
  alterar: (mudar: (atual: T) => T) => void;
}

/** Leitura com descarte de respostas atrasadas: só a última requisição escreve na tela. */
export function useRecurso<T>(
  buscar: (signal: AbortSignal) => Promise<T>,
  deps: DependencyList,
): Recurso<T> {
  const [estado, setEstado] = useState<{ dados: T | null; erro: string; carregando: boolean }>({
    dados: null,
    erro: '',
    carregando: true,
  });
  const seq = useRef(0);
  const controle = useRef<AbortController | null>(null);
  const buscarRef = useRef(buscar);
  buscarRef.current = buscar;

  const recarregar = useCallback(async (): Promise<void> => {
    seq.current += 1;
    const pedido = seq.current;
    controle.current?.abort();
    controle.current = new AbortController();
    const { signal } = controle.current;
    setEstado((s) => ({ ...s, erro: '', carregando: true }));
    try {
      const dados = await buscarRef.current(signal);
      if (pedido === seq.current) setEstado({ dados, erro: '', carregando: false });
    } catch (err) {
      if (pedido !== seq.current) return;
      const erro = err instanceof Error ? err.message : String(err);
      setEstado((s) => ({ ...s, erro, carregando: false }));
    }
  }, []);

  useEffect(() => {
    void recarregar();
    return () => {
      seq.current += 1;
      controle.current?.abort();
    };
  }, deps);

  const alterar = useCallback((mudar: (atual: T) => T): void => {
    seq.current += 1;
    setEstado((s) =>
      s.dados === null ? s : { dados: mudar(s.dados), erro: '', carregando: false },
    );
  }, []);

  return { ...estado, recarregar, alterar };
}
