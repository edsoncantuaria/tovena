import type { ReactNode } from 'react';

export type SeloTom = 'ok' | 'aguardando' | 'falha';

const PATHS: Record<SeloTom, string> = {
  ok: 'm5 12.5 4.5 4.5L19 7.5',
  aguardando: 'M12 7v5l3.5 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  falha: 'M12 7v6M12 17h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
};

/** Status nunca depende só da cor: cada tom leva ícone próprio e rótulo. */
export function Selo({ tom, children }: { tom: SeloTom; children: ReactNode }): ReactNode {
  return (
    <span className={`chip chip-${tom}`}>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={PATHS[tom]} />
      </svg>
      {children}
    </span>
  );
}
