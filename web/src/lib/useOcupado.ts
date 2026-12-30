import { useRef, useState } from 'react';

/** Trava de duplo envio: ignora novas chamadas enquanto a anterior não termina. */
export function useOcupado(): [string | null, (chave: string, acao: () => Promise<void>) => void] {
  const [ocupado, setOcupado] = useState<string | null>(null);
  const emCurso = useRef(new Set<string>());
  const executar = (chave: string, acao: () => Promise<void>): void => {
    if (emCurso.current.has(chave)) return;
    emCurso.current.add(chave);
    setOcupado(chave);
    void acao().finally(() => {
      emCurso.current.delete(chave);
      setOcupado(null);
    });
  };
  return [ocupado, executar];
}
