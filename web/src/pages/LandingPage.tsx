import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { BrandLogo, InfoIcon } from '../components/Icons.js';
import { LANDING, type LandingCopy } from '../i18n/landing.js';
import { t, type Locale } from '../i18n/messages.js';
import { DemoDia } from './landing/DemoDia.js';
import { Seletor } from '../components/Controles.js';
import { OPCOES_IDIOMA } from '../components/idiomas.js';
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
        <DemoDia locale={locale} copy={copy.demo} />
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
            options={OPCOES_IDIOMA}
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
                {copy.ctaPrimary}
              </a>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

/** Etiqueta ⓘ do segmento: a explicação vive no popover, não em cards. */
function Segmento({ segment }: { segment: LandingCopy['segments'][number] }): ReactNode {
  const [open, setOpen] = useState(false);
  const botao = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        setOpen(false);
        botao.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <li className="segmento-etiqueta">
      <button
        type="button"
        ref={botao}
        className="segmento-chip"
        aria-expanded={open}
        aria-label={`${segment.name}: ${segment.line}`}
        onClick={() => setOpen((v) => !v)}
      >
        {segment.name}
        <InfoIcon />
      </button>
      {open && (
        <div className="popover-box" role="note">
          <div className="popover-titulo">{segment.name}</div>
          <div>{segment.line}</div>
        </div>
      )}
    </li>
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
      <ul className="segmentos" id="para-quem" aria-label={copy.nav.who}>
        {copy.segments.map((segment) => (
          <Segmento key={segment.name} segment={segment} />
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
