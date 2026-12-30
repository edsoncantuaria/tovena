import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Seletor } from '../../components/Controles.js';
import { opcoesIdioma } from '../../components/idiomas.js';
import { BrandLogo } from '../../components/Icons.js';
import { LANDING } from '../../i18n/landing.js';
import { useT, type Locale } from '../../i18n/messages.js';
import { useCamada, useCliqueFora } from '../../lib/camadas.js';
import type { Go } from './Hero.js';

interface Props {
  go: Go;
  locale: Locale;
  onLocaleChange: (loc: Locale) => void;
  isAuthenticated: boolean;
}

/** Seção que cruza o meio da tela, para sublinhar o link correspondente. */
function useSecaoAtiva(ids: readonly string[]): string {
  const [ativa, setAtiva] = useState('');
  useEffect(() => {
    const observador = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) {
          if (e.isIntersecting) setAtiva(e.target.id);
          else setAtiva((atual) => (atual === e.target.id ? '' : atual));
        }
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el) observador.observe(el);
    }
    return () => observador.disconnect();
  }, [ids]);
  return ativa;
}

const SECOES = ['prova', 'funil', 'canais', 'planos', 'perguntas'] as const;

export function Header({ go, locale, onLocaleChange, isAuthenticated }: Props): ReactNode {
  const t = useT();
  const copy = LANDING[locale];
  const [aberto, setAberto] = useState(false);
  const botao = useRef<HTMLButtonElement>(null);
  const painel = useRef<HTMLDivElement>(null);
  const ativa = useSecaoAtiva(SECOES);
  const fechar = (): void => setAberto(false);
  useCamada({ aberta: aberto, fechar, ref: painel });
  useCliqueFora(aberto, fechar, [botao, painel]);

  const rotulos = [copy.nav.demo, copy.nav.funnel, copy.nav.channels, copy.nav.plans, copy.nav.faq];
  const links = SECOES.map((id, i) => (
    <a key={id} href={`#${id}`} aria-current={ativa === id ? 'true' : undefined} onClick={fechar}>
      {rotulos[i]}
    </a>
  ));

  return (
    <header className="lp-topo">
      <div className="lp-barra">
        <a className="marca" href="/" onClick={go('/')}>
          <BrandLogo />
          Tovena
        </a>
        <nav className="lp-nav" aria-label={copy.sectionsLabel}>
          {links}
        </nav>
        <div className="lp-topo-fim">
          <Seletor
            compact
            label={copy.languageLabel}
            value={locale}
            options={opcoesIdioma(t)}
            onChange={(v) => onLocaleChange(v as Locale)}
          />
          {isAuthenticated ? (
            <a className="btn btn-primario" href="/painel" onClick={go('/painel')}>
              {t('nav.funnel')}
            </a>
          ) : (
            <>
              <a className="btn btn-contorno so-largo" href="/entrar" onClick={go('/entrar')}>
                {copy.login}
              </a>
              <a className="btn btn-primario so-largo" href="/cadastro" onClick={go('/cadastro')}>
                {copy.hero.ctaPrimary}
              </a>
            </>
          )}
          <button
            ref={botao}
            type="button"
            className="lp-hamburger"
            aria-label={aberto ? copy.menuClose : copy.menuOpen}
            aria-expanded={aberto}
            onClick={() => setAberto((v) => !v)}
          >
            <i aria-hidden="true" />
            <i aria-hidden="true" />
          </button>
        </div>
      </div>
      {aberto && (
        <div className="lp-menu" ref={painel}>
          <nav aria-label={copy.sectionsLabel}>{links}</nav>
          {!isAuthenticated && (
            <>
              <a href="/entrar" onClick={go('/entrar')}>
                {copy.login}
              </a>
              <a className="btn btn-primario btn-largo" href="/cadastro" onClick={go('/cadastro')}>
                {copy.hero.ctaPrimary}
              </a>
            </>
          )}
        </div>
      )}
    </header>
  );
}
