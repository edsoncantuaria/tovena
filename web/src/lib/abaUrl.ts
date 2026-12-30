import { useState } from 'react';

/** Aba ativa refletida em ?aba= para permitir link direto e recarregar no mesmo lugar. */
export function useAbaUrl<K extends string>(validas: readonly K[]): [K, (aba: K) => void] {
  const [aba, setAba] = useState<K>(() => {
    const pedida = new URLSearchParams(window.location.search).get('aba') as K | null;
    return pedida && validas.includes(pedida) ? pedida : (validas[0] as K);
  });
  const mudar = (nova: K): void => {
    const url = new URL(window.location.href);
    url.searchParams.set('aba', nova);
    window.history.replaceState({}, '', url);
    setAba(nova);
  };
  return [aba, mudar];
}
