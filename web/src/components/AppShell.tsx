import {
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { Plus, Search } from 'lucide-react';
import { AccountMenu } from './AccountMenu.js';
import { Folha } from './Folha.js';
import { BrandLogo, NavIcon } from './Icons.js';
import { Seletor } from './Controles.js';
import { opcoesIdioma } from './idiomas.js';
import { ShellCtaContext, type ShellCta } from './ShellCta.js';
import type { SessionUser } from '../lib/api.js';
import { useT, type Locale, type MsgKey } from '../i18n/messages.js';

interface AppShellProps {
  route: string;
  navigate: (path: string) => void;
  session: SessionUser;
  locale: Locale;
  onLocaleChange: (loc: Locale) => void;
  onLogout: () => void;
  children: ReactNode;
}

type Item = { path: string; key: MsgKey };

const OPERATION: Item[] = [
  { path: '/painel', key: 'nav.funnel' },
  { path: '/conversas', key: 'nav.conversations' },
  { path: '/agenda', key: 'nav.agenda' },
];
const SETUP: Item[] = [
  { path: '/agente', key: 'nav.agent' },
  { path: '/canais', key: 'nav.channels' },
  { path: '/integracoes', key: 'nav.integrations' },
  { path: '/cobranca', key: 'nav.billing' },
];
const BOTTOM: Item[] = [...OPERATION, SETUP[0] as Item];
const MORE: Item[] = SETUP.slice(1);

export function AppShell({
  route,
  navigate,
  session,
  locale,
  onLocaleChange,
  onLogout,
  children,
}: AppShellProps): ReactNode {
  const t = useT();
  const [cta, setCta] = useState<ShellCta | null>(null);
  const [query, setQuery] = useState('');
  const [moreOpen, setMoreOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInput = useRef<HTMLInputElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const restoreSearchFocus = useRef(false);
  useEffect(() => {
    if (searchOpen) {
      searchInput.current?.focus();
    } else if (restoreSearchFocus.current) {
      restoreSearchFocus.current = false;
      searchButton.current?.focus();
    }
  }, [searchOpen]);
  const go = (path: string) => (e: MouseEvent) => {
    e.preventDefault();
    setMoreOpen(false);
    navigate(path);
  };

  function search(e: FormEvent): void {
    e.preventDefault();
    const term = query.trim();
    navigate(term ? `/conversas?q=${encodeURIComponent(term)}` : '/conversas');
    setSearchOpen(false);
  }

  function searchKey(e: KeyboardEvent): void {
    if (e.key !== 'Escape' || !searchOpen) return;
    e.preventDefault();
    restoreSearchFocus.current = true;
    setSearchOpen(false);
  }

  function searchBlur(e: FocusEvent<HTMLFormElement>): void {
    if (!e.currentTarget.contains(e.relatedTarget)) setSearchOpen(false);
  }

  const link = (item: Item, className: string, icon = false) => (
    <a
      key={item.path}
      className={className}
      href={item.path}
      aria-current={route === item.path ? 'page' : undefined}
      onClick={go(item.path)}
    >
      {icon && <NavIcon path={item.path} />}
      {t(item.key)}
    </a>
  );

  return (
    <ShellCtaContext.Provider value={setCta}>
      <div className="app">
        <header className="barra">
          <div className="barra-dentro">
            <a className="marca" href="/" aria-label="Tovena" onClick={go('/')}>
              <BrandLogo />
              <span className="marca-nome">Tovena</span>
            </a>
            <nav className="palavras" aria-label={t('nav.sections')}>
              <span className="grupo" role="group" aria-label={t('nav.groupOps')}>
                <span className="grupo-rotulo">{t('nav.groupOps')}</span>
                <span className="grupo-links">
                  {OPERATION.map((item) => link(item, 'palavra', true))}
                </span>
              </span>
              <span className="grupo" role="group" aria-label={t('nav.groupSetup')}>
                <span className="grupo-rotulo">{t('nav.groupSetup')}</span>
                <span className="grupo-links">{SETUP.map((item) => link(item, 'palavra'))}</span>
              </span>
            </nav>
            <form
              className="busca-global"
              role="search"
              data-aberta={searchOpen ? 'sim' : 'nao'}
              onSubmit={search}
              onKeyDown={searchKey}
              onBlur={searchBlur}
            >
              <button
                ref={searchButton}
                type="button"
                className="busca-abre"
                aria-label={t('search.global')}
                aria-expanded={searchOpen}
                aria-controls="busca-global-campo"
                onClick={() => setSearchOpen(true)}
              >
                <Search size={16} aria-hidden="true" />
              </button>
              <div className="busca-campo" id="busca-global-campo">
                <Search size={15} aria-hidden="true" />
                <input
                  ref={searchInput}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t('search.global')}
                  aria-label={t('search.global')}
                />
              </div>
            </form>
            {cta && (
              <button type="button" className="btn btn-primario cta-barra" onClick={cta.onClick}>
                <Plus size={16} aria-hidden="true" />
                {cta.label}
              </button>
            )}
            <Seletor
              compact
              label={t('lang.label')}
              value={locale}
              options={opcoesIdioma(t)}
              onChange={(v) => onLocaleChange(v as Locale)}
            />
            <AccountMenu session={session} onLogout={onLogout} />
          </div>
        </header>

        <main>{children}</main>

        <Folha open={moreOpen} title={t('nav.moreTitle')} onClose={() => setMoreOpen(false)}>
          {MORE.map((item) => link(item, 'mais-item', true))}
          <button type="button" className="mais-item" onClick={onLogout}>
            {t('account.logout')}
          </button>
        </Folha>
        <nav className="barra-baixo" aria-label={t('nav.mobile')}>
          {BOTTOM.map((item) => link(item, '', true))}
          <button
            type="button"
            className={MORE.some((m) => m.path === route) ? 'ativo' : undefined}
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((v) => !v)}
          >
            <NavIcon path="more" />
            {t('nav.more')}
          </button>
        </nav>
      </div>
    </ShellCtaContext.Provider>
  );
}
