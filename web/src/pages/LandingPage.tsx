import { useState, type MouseEvent, type ReactNode } from 'react';
import { Seletor } from '../components/Controles.js';
import { opcoesIdioma } from '../components/idiomas.js';
import { BrandLogo } from '../components/Icons.js';
import { LANDING } from '../i18n/landing.js';
import { useT, type Locale } from '../i18n/messages.js';
import { Header } from './landing/Header.js';
import { Hero, type Go } from './landing/Hero.js';
import { Prova } from './landing/Prova.js';
import { Channels, Faq, FunnelSection, Plans } from './landing/Sections.js';
import { Surge } from './landing/Surge.js';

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
          <Surge className="lp-conteudo">
            <h2>{copy.closingTitle}</h2>
            <p>{copy.closingBody}</p>
            <div className="lp-acoes">
              <a className="btn btn-primario btn-grande" href="/cadastro" onClick={go('/cadastro')}>
                {copy.closingPrimary}
              </a>
              <a className="btn btn-escuro btn-grande" href="/entrar" onClick={go('/entrar')}>
                {copy.closingSecondary}
              </a>
            </div>
          </Surge>
        </section>
      </main>
      <Footer {...props} go={go} />
    </div>
  );
}

function Footer({ locale, go, onLocaleChange }: LandingPageProps & { go: Go }): ReactNode {
  const t = useT();
  const copy = LANDING[locale];
  return (
    <footer className="lp-rodape">
      <div className="lp-conteudo lp-rodape-dentro">
        <a className="marca" href="/" onClick={go('/')}>
          <BrandLogo />
          Tovena
        </a>
        <div className="lp-rodape-links">
          <a className="link" href="/entrar" onClick={go('/entrar')}>
            {copy.login}
          </a>
          <a className="link" href="/cadastro" onClick={go('/cadastro')}>
            {copy.signup}
          </a>
          <Seletor
            compact
            label={copy.languageLabel}
            value={locale}
            options={opcoesIdioma(t)}
            onChange={(v) => onLocaleChange(v as Locale)}
          />
        </div>
        <p>
          {copy.footer}{' '}
          <a className="link" href="https://edsondev.com.br">
            edsondev.com.br
          </a>
          .
        </p>
      </div>
    </footer>
  );
}
