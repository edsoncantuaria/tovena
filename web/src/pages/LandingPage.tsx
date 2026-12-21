import { useState, type MouseEvent, type ReactNode } from 'react';
import { BrandLogo } from '../components/Icons.js';
import { Seletor } from '../components/Controles.js';
import { opcoesIdioma } from '../components/idiomas.js';
import { LANDING } from '../i18n/landing.js';
import { useT, type Locale } from '../i18n/messages.js';
import { Hero, type Go } from './landing/Hero.js';
import { Prova } from './landing/Prova.js';
import { Channels, Faq, FunnelSection, Plans } from './landing/Sections.js';

interface LandingPageProps {
  locale: Locale;
  onLocaleChange: (loc: Locale) => void;
  navigate: (path: string) => void;
  isAuthenticated: boolean;
}

export function LandingPage(props: LandingPageProps): ReactNode {
  const { locale, navigate } = props;
  const copy = LANDING[locale];
  const [focus, setFocus] = useState(0);
  const go: Go = (path) => (e: MouseEvent) => {
    e.preventDefault();
    navigate(path);
  };

  return (
    <div className="landing lp">
      <Header {...props} go={go} />
      <main>
        <Hero copy={copy} go={go} focus={focus} onFocus={setFocus} />
        <Prova copy={copy.demo} />
        <FunnelSection copy={copy} />
        <Channels copy={copy} />
        <Plans copy={copy} locale={locale} go={go} />
        <Faq copy={copy} />
        <section className="lp-final">
          <h2>{copy.closingTitle}</h2>
          <p>{copy.closingBody}</p>
          <div className="lp-acoes">
            <a className="btn btn-cta btn-grande" href="/cadastro" onClick={go('/cadastro')}>
              {copy.closingPrimary}
            </a>
            <a
              className="btn btn-fantasma-escuro btn-grande"
              href="/entrar"
              onClick={go('/entrar')}
            >
              {copy.closingSecondary}
            </a>
          </div>
        </section>
      </main>
      <Footer locale={locale} go={go} />
    </div>
  );
}

function Header({
  go,
  locale,
  onLocaleChange,
  isAuthenticated,
}: LandingPageProps & { go: Go }): ReactNode {
  const t = useT();
  const copy = LANDING[locale];
  const links: Array<[string, string]> = [
    ['#prova', copy.nav.demo],
    ['#funil', copy.nav.funnel],
    ['#canais', copy.nav.channels],
    ['#planos', copy.nav.plans],
    ['#perguntas', copy.nav.faq],
  ];
  return (
    <header className="lp-topo">
      <div className="lp-topo-dentro">
        <a className="marca" href="/" onClick={go('/')}>
          <BrandLogo />
          Tovena
        </a>
        <nav className="lp-nav" aria-label={copy.sectionsLabel}>
          {links.map(([href, label]) => (
            <a key={href} href={href}>
              {label}
            </a>
          ))}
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
            <a className="btn btn-cta" href="/painel" onClick={go('/painel')}>
              {t('nav.funnel')}
            </a>
          ) : (
            <>
              <a
                className="btn btn-fantasma-escuro entrar-topo"
                href="/entrar"
                onClick={go('/entrar')}
              >
                {copy.login}
              </a>
              <a className="btn btn-cta" href="/cadastro" onClick={go('/cadastro')}>
                {copy.hero.ctaPrimary}
              </a>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

function Footer({ locale, go }: { locale: Locale; go: Go }): ReactNode {
  const copy = LANDING[locale];
  return (
    <footer className="lp-rodape">
      <div className="lp-rodape-dentro">
        <div>
          <a className="marca" href="/" onClick={go('/')}>
            <BrandLogo />
            Tovena
          </a>
          <p>
            {copy.footer}{' '}
            <a className="link" href="https://edsondev.com.br">
              edsondev.com.br
            </a>
            .
          </p>
        </div>
        <div className="lp-rodape-links">
          <a className="link" href="/entrar" onClick={go('/entrar')}>
            {copy.login}
          </a>
          <a className="link" href="/cadastro" onClick={go('/cadastro')}>
            {copy.signup}
          </a>
        </div>
      </div>
    </footer>
  );
}
