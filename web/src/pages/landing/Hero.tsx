import { useEffect, useRef, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { ChannelIcon } from '../../components/Icons.js';
import type { LandingCopy } from '../../i18n/landing.js';
import { FocoCanal } from './FocoCanal.js';
import { prefersReducedMotion } from './motion.js';

export type Go = (path: string) => (e: MouseEvent) => void;

/** Abre o leque conforme a rolagem: --abre vai de 0 (fechado) a 1 (assentado), suavizado por quadro. */
function useAbreLeque(stage: React.RefObject<HTMLDivElement | null>): void {
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    if (prefersReducedMotion()) {
      el.style.setProperty('--abre', '1');
      return;
    }
    let current = 0;
    let target = 0.32;
    let frame = 0;
    const measure = (): void => {
      const box = el.getBoundingClientRect();
      const progress = 1 - Math.min(1, Math.max(0, box.bottom / (window.innerHeight * 1.05)));
      target = 0.32 + progress * 0.9;
    };
    const tick = (): void => {
      current += (Math.min(1, target) - current) * 0.12;
      el.style.setProperty('--abre', current.toFixed(4));
      frame = window.requestAnimationFrame(tick);
    };
    measure();
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    frame = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, [stage]);
}

export function Hero({
  copy,
  go,
  focus,
  onFocus,
}: {
  copy: LandingCopy;
  go: Go;
  focus: number;
  onFocus: (index: number) => void;
}): ReactNode {
  const stage = useRef<HTMLDivElement>(null);
  useAbreLeque(stage);
  const { hero } = copy;

  return (
    <section className="lp-hero">
      <p className="lp-eyebrow">{hero.eyebrow}</p>
      <h1>
        <span className="lp-linha-a">{hero.lineA}</span>
        <span className="lp-linha-b">{hero.lineB}</span>
      </h1>

      <div className="lp-leque" ref={stage} role="group" aria-label={hero.fanLabel}>
        {hero.fan.map((card, index) => (
          <article
            key={card.kind}
            className="lp-cartao"
            data-canal-card={card.kind}
            data-foco={index === focus}
            style={{ '--i': index - 2, zIndex: 10 - Math.abs(index - 2) } as CSSProperties}
            onPointerEnter={() => onFocus(index)}
          >
            <header>
              <span className="lp-cartao-canal">
                <ChannelIcon kind={card.kind} size={15} />
                {card.name}
              </span>
              <span className="lp-ponto" aria-hidden="true" />
            </header>
            <p>{card.fragment}</p>
            <footer>
              <time className="mono">{card.time}</time>
            </footer>
          </article>
        ))}
        <p className="lp-leque-nota">{hero.fanExample}</p>
      </div>

      <div className="lp-hero-base">
        <div className="lp-hero-texto">
          <p className="lp-sub">{hero.sub}</p>
          <div className="lp-acoes">
            <a className="btn btn-cta btn-grande" href="/cadastro" onClick={go('/cadastro')}>
              {hero.ctaPrimary}
            </a>
            <a
              className="btn btn-fantasma-escuro btn-grande"
              href="/entrar"
              onClick={go('/entrar')}
            >
              {hero.ctaSecondary}
            </a>
          </div>
        </div>
        <div className="lp-hero-lado">
          <FocoCanal
            lead={hero.focusLead}
            words={hero.fan.map((c) => ({ kind: c.kind, name: c.name }))}
            active={focus}
            onActive={onFocus}
          />
          <ul className="lp-segmentos" aria-label={hero.segmentsLabel}>
            {hero.segments.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
