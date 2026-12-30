import type { CSSProperties, ElementType, ReactNode } from 'react';
import { useInView } from './motion.js';

interface Props {
  as?: ElementType;
  /** Posição entre irmãos: escalona a entrada (no máximo cinco degraus). */
  ordem?: number;
  className?: string;
  id?: string;
  children: ReactNode;
  [atributo: `data-${string}`]: string | boolean | undefined;
}

/** Revela o bloco uma única vez quando entra na tela. */
export function Surge({
  as: Tag = 'div',
  ordem = 0,
  className,
  children,
  ...rest
}: Props): ReactNode {
  const [ref, visto] = useInView<HTMLElement>(true, 0.1);
  return (
    <Tag
      {...rest}
      ref={ref}
      className={`surge${visto ? ' visto' : ''}${className ? ` ${className}` : ''}`}
      style={{ '--atraso': `${Math.min(ordem, 4) * 60}ms` } as CSSProperties}
    >
      {children}
    </Tag>
  );
}
