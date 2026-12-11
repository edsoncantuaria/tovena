import type { ReactNode } from 'react';
import { BrandLogo } from './Icons.js';
import type { SessionUser } from '../lib/api.js';
import { t, type Locale } from '../i18n/messages.js';

interface AppShellProps {
  route: string;
  navigate: (path: string) => void;
  session: SessionUser;
  locale: Locale;
  onLocaleChange: (loc: Locale) => void;
  onLogout: () => void;
  children: ReactNode;
}

const NAV_ITEMS = [
  { path: '/painel', key: 'nav.funnel' },
  { path: '/conversas', key: 'nav.conversations' },
  { path: '/agente', key: 'nav.agent' },
  { path: '/canais', key: 'nav.channels' },
  { path: '/cobranca', key: 'nav.billing' },
] as const;

export function AppShell({
  route,
  navigate,
  session,
  locale,
  onLocaleChange,
  onLogout,
  children,
}: AppShellProps): ReactNode {
  const go = (path: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    navigate(path);
  };

  return (
    <div className="app">
      <header className="barra">
        <div className="barra-dentro">
          <a className="marca" href="/" onClick={go('/')}>
            <BrandLogo />
            Pronto
          </a>
          <nav className="palavras" aria-label="Seções do painel">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.path}
                className="palavra"
                href={item.path}
                aria-current={route === item.path ? 'page' : undefined}
                onClick={go(item.path)}
              >
                {t(locale, item.key)}
              </a>
            ))}
          </nav>
          <div className="barra-fim">
            <select
              className="lang-select"
              aria-label="Idioma"
              value={locale}
              onChange={(e) => onLocaleChange(e.target.value as Locale)}
            >
              <option value="pt-BR">PT</option>
              <option value="en">EN</option>
              <option value="es">ES</option>
            </select>
            {session.isDemo && <span className="chip">demo</span>}
            <span className="nome-conta" style={{ fontSize: 'var(--pequeno)', fontWeight: 700 }}>
              {session.tenantName}
            </span>
            <button type="button" className="btn btn-fantasma" onClick={onLogout}>
              Sair
            </button>
          </div>
        </div>
      </header>

      <main>{children}</main>

      <nav className="barra-baixo" aria-label="Navegação móvel">
        {NAV_ITEMS.map((item) => (
          <a
            key={item.path}
            href={item.path}
            aria-current={route === item.path ? 'page' : undefined}
            onClick={go(item.path)}
          >
            {t(locale, item.key)}
          </a>
        ))}
      </nav>
    </div>
  );
}
