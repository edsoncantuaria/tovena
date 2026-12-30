import type { CSSProperties, MouseEvent, ReactNode } from 'react';
import type { LandingCopy } from '../../i18n/landing.js';
import { FocoCanal } from './FocoCanal.js';

export type Go = (path: string) => (e: MouseEvent) => void;

const degrau = (n: number): CSSProperties => ({ '--n': n }) as CSSProperties;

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
  const { hero } = copy;
  const palavras = `${hero.lineA} ${hero.lineB}`.split(' ');

  return (
    <section className="lp-hero">
      <div className="lp-hero-grade">
        <div>
          <p className="lp-eyebrow rotulo-mono entra" style={degrau(0)}>
            {hero.eyebrow}
          </p>
          <h1>
            {palavras.map((palavra, i) => (
              <span key={`${i}-${palavra}`}>
                <span className="mascara">
                  <span style={degrau(i)}>{palavra}</span>
                </span>{' '}
              </span>
            ))}
          </h1>
          <p className="lp-sub entra" style={degrau(1)}>
            {hero.sub}
          </p>
          <div className="lp-acoes entra" style={degrau(2)}>
            <a className="btn btn-primario btn-grande" href="/cadastro" onClick={go('/cadastro')}>
              {hero.ctaPrimary}
            </a>
            <a className="btn btn-contorno btn-grande" href="/entrar" onClick={go('/entrar')}>
              {hero.ctaSecondary}
            </a>
          </div>
        </div>

        <div className="lp-fila-wrap entra" style={degrau(3)}>
          <div className="lp-fila" role="group" aria-label={hero.fanLabel}>
            <header>
              <span className="rotulo-mono">{hero.inbox}</span>
              <span className="rotulo-mono">{hero.inboxCount(hero.fan.length)}</span>
            </header>
            <ul>
              {hero.fan.map((item, index) => (
                <li
                  key={item.kind}
                  data-canal={item.kind}
                  data-foco={index === focus}
                  style={degrau(index)}
                  onPointerEnter={() => onFocus(index)}
                >
                  <span className="lp-fila-canal">
                    <i aria-hidden="true" />
                    {item.name}
                  </span>
                  <p>{item.fragment}</p>
                  <time>{item.time}</time>
                </li>
              ))}
            </ul>
          </div>
          <p className="lp-fila-nota">{hero.fanExample}</p>
        </div>
      </div>

      <div className="lp-hero-base">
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
    </section>
  );
}
