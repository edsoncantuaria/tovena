import { useEffect, useState, type ReactNode } from 'react';
import { prefersReducedMotion } from './motion.js';

/**
 * Texto que digita com cadência (ritmo próprio por pontuação) e cursor lima.
 * O texto completo fica no DOM para leitores de tela e testes; a parte digitada é só visual.
 */
export function TextType({
  text,
  active,
  onDone,
}: {
  text: string;
  active: boolean;
  onDone?: () => void;
}): ReactNode {
  const instant = prefersReducedMotion();
  const [count, setCount] = useState(instant ? text.length : 0);

  useEffect(() => {
    if (!active) return;
    if (instant) {
      setCount(text.length);
      onDone?.();
      return;
    }
    let i = 0;
    let timer = 0;
    const step = (): void => {
      i += 1;
      setCount(i);
      if (i >= text.length) {
        onDone?.();
        return;
      }
      const prev = text[i - 1] ?? '';
      timer = window.setTimeout(step, /[.,?!:]/.test(prev) ? 140 : 14 + ((i * 7) % 12));
    };
    timer = window.setTimeout(step, 260);
    return () => window.clearTimeout(timer);
  }, [active, text]);

  const typing = active && count < text.length;
  return (
    <span className="digita">
      <span aria-hidden="true">{text.slice(0, count)}</span>
      {typing && <span className="cursor-lima" aria-hidden="true" />}
      <span className="invisivel">{text}</span>
    </span>
  );
}
