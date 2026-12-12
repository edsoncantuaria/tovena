import type { MouseEvent, ReactNode } from 'react';
import { BrandLogo } from '../components/Icons.js';
import { LANDING, type LandingCopy } from '../i18n/landing.js';
import { t, type Locale } from '../i18n/messages.js';
import { DemoBoard } from './landing/DemoBoard.js';
import { Seletor } from '../components/Controles.js';
import { Channels, Faq, Plans, Steps, type Go } from './landing/Sections.js';

interface LandingPageProps {
  locale: Locale;
  onLocaleChange: (loc: Locale) => void;
  navigate: (path: string) => void;
  isAuthenticated: boolean;
}

export function LandingPage(props: LandingPageProps): ReactNode {
  const { locale, navigate } = props;
  const copy = LANDING[locale];
  const go: Go = (path) => (e: MouseEvent) => {
    e.preventDefault();
    navigate(path);
  };

  return (
    <div className="landing">
      <LandingHeader {...props} copy={copy} go={go} />
      <main>
        <Hero copy={copy} go={go} />
        <DemoBoard locale={locale} copy={copy.demo} />
        <Channels copy={copy} />
        <Steps copy={copy} />
        <Plans copy={copy} locale={locale} go={go} />
        <Faq copy={copy} />
        <section className="faixa-final">
          <h2>{copy.closingTitle}</h2>
          <p>{copy.closingBody}</p>
          <div className="hero-acoes">
            <a className="btn btn-primario" href="/cadastro" onClick={go('/cadastro')}>
              {copy.closingPrimary}
            </a>
            <a className="btn btn-contorno" href="/entrar" onClick={go('/entrar')}>
              {copy.closingSecondary}
            </a>
          </div>
        </section>
      </main>
      <LandingFooter copy={copy} go={go} />
    </div>
  );
}

function LandingHeader({
  copy,
  go,
  locale,
  onLocaleChange,
  isAuthenticated,
}: LandingPageProps & { copy: LandingCopy; go: Go }): ReactNode {
  const links = [
    ['#para-quem', copy.nav.who],
    ['#demo', copy.nav.demo],
    ['#canais', copy.nav.channels],
    ['#como', copy.nav.how],
    ['#planos', copy.nav.plans],
    ['#perguntas', copy.nav.faq],
  ];
  return (
    <header className="barra">
      <div className="barra-dentro">
        <a className="marca" href="/" onClick={go('/')}>
          <BrandLogo />
          Kavren
        </a>
        <nav className="palavras" aria-label={copy.sectionsLabel}>
          {links.map(([href, label]) => (
            <a key={href} className="palavra" href={href}>
              {label}
            </a>
          ))}
        </nav>
        <div className="barra-fim">
          <Seletor
            compact
            label={copy.languageLabel}
            value={locale}
            options={[
              { value: 'pt-BR', label: 'PT' },
              { value: 'en', label: 'EN' },
              { value: 'es', label: 'ES' },
            ]}
            onChange={(v) => onLocaleChange(v as Locale)}
          />
          {isAuthenticated ? (
            <a className="btn btn-primario" href="/painel" onClick={go('/painel')}>
              {t(locale, 'nav.funnel')}
            </a>
          ) : (
            <>
              <a className="btn btn-fantasma entrar-topo" href="/entrar" onClick={go('/entrar')}>
                {copy.login}
              </a>
              <a className="btn btn-primario" href="/cadastro" onClick={go('/cadastro')}>
                {copy.signup}
              </a>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

function Hero({ copy, go }: { copy: LandingCopy; go: Go }): ReactNode {
  return (
    <section className="hero">
      <h1>{copy.title}</h1>
      <p className="sub-hero">{copy.sub}</p>
      <div className="hero-acoes">
        <a className="btn btn-primario" href="/cadastro" onClick={go('/cadastro')}>
          {copy.ctaPrimary}
        </a>
        <a className="btn btn-contorno" href="/entrar" onClick={go('/entrar')}>
          {copy.ctaSecondary}
        </a>
      </div>
      <ul className="segmentos" id="para-quem">
        {copy.segments.map((segment) => (
          <li key={segment.name}>
            <strong>{segment.name}</strong>
            <span>{segment.line}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function LandingFooter({ copy, go }: { copy: LandingCopy; go: Go }): ReactNode {
  return (
    <footer className="rodape">
      <div className="rodape-dentro">
        <div>
          <a className="marca" href="/" onClick={go('/')}>
            <BrandLogo />
            Kavren
          </a>
          <p>
            {copy.footer}{' '}
            <a className="link" href="https://edsondev.com.br">
              edsondev.com.br
            </a>
            .
          </p>
        </div>
        <div className="rodape-links">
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
