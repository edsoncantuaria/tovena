import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';

export interface ShellCta {
  label: string;
  onClick: () => void;
}

export const ShellCtaContext = createContext<(cta: ShellCta | null) => void>(() => undefined);

/** A página registra o único CTA primário da tela; a barra do app o exibe. */
export function useShellCta(cta: ShellCta | null): void {
  const setCta = useContext(ShellCtaContext);
  const click = useRef(cta?.onClick);
  click.current = cta?.onClick;
  const label = cta?.label ?? null;
  useEffect(() => {
    setCta(label ? { label, onClick: () => click.current?.() } : null);
    return () => setCta(null);
  }, [label, setCta]);
}

export type { ReactNode };
