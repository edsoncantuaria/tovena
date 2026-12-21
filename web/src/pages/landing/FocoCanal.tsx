import { useEffect, useState, type ReactNode } from 'react';
import { prefersReducedMotion, useInView } from './motion.js';

/**
 * Palavra de canal em foco: a lista fica baixa e uma palavra por vez ganha os cantos de foco.
 * Gira sozinha enquanto está na tela; passar o ponteiro ou o foco do teclado fixa a palavra.
 */
export function FocoCanal({
  lead,
  words,
  active,
  onActive,
}: {
  lead: string;
  words: Array<{ kind: string; name: string }>;
  active: number;
  onActive: (index: number) => void;
}): ReactNode {
  const [ref, visible] = useInView<HTMLParagraphElement>(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!visible || paused || prefersReducedMotion()) return;
    const timer = window.setInterval(() => onActive((active + 1) % words.length), 2400);
    return () => window.clearInterval(timer);
  }, [visible, paused, active, words.length, onActive]);

  return (
    <p className="foco-linha" ref={ref}>
      <span className="foco-lead">{lead}</span>
      <span className="foco-palavras" role="group">
        {words.map((word, index) => (
          <button
            key={word.kind}
            type="button"
            className="foco-palavra"
            data-ativa={index === active}
            aria-pressed={index === active}
            onPointerEnter={() => {
              setPaused(true);
              onActive(index);
            }}
            onPointerLeave={() => setPaused(false)}
            onFocus={() => {
              setPaused(true);
              onActive(index);
            }}
            onBlur={() => setPaused(false)}
          >
            {word.name}
          </button>
        ))}
      </span>
    </p>
  );
}
