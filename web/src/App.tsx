import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { AppShell } from './components/AppShell.js';
import { AvisosProvider } from './components/Avisos.js';
import { EstadoErro } from './components/Estados.js';
import { apiFetch, SESSION_EXPIRED_EVENT, type SessionUser } from './lib/api.js';
import { LOCALES, LocaleProvider, t, type Locale } from './i18n/messages.js';
import { LandingPage } from './pages/LandingPage.js';
import { AuthPage } from './pages/AuthPage.js';
import { FunnelPage } from './pages/FunnelPage.js';
import { ConversationsPage } from './pages/ConversationsPage.js';
import { AgendaPage } from './pages/AgendaPage.js';
import { AgentPage } from './pages/AgentPage.js';
import { ChannelsPage } from './pages/ChannelsPage.js';
import { IntegrationsPage } from './pages/IntegrationsPage.js';
import { BillingPage } from './pages/BillingPage.js';

const PROTECTED_ROUTES = [
  '/painel',
  '/conversas',
  '/agenda',
  '/agente',
  '/canais',
  '/integracoes',
  '/cobranca',
];
const LOCALE_KEY = 'tovena.locale';

function initialLocale(): Locale {
  const stored = window.localStorage.getItem(LOCALE_KEY);
  if (LOCALES.includes(stored as Locale)) return stored as Locale;
  const browser = navigator.language.toLowerCase();
  if (browser.startsWith('en')) return 'en';
  if (browser.startsWith('es')) return 'es';
  return 'pt-BR';
}

export function App(): ReactNode {
  const [route, setRoute] = useState<string>(() => window.location.pathname || '/');
  const [session, setSession] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState('');
  const [locale, setLocale] = useState<Locale>(initialLocale);

  useEffect(() => {
    const onPop = () => setRoute(window.location.pathname || '/');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    window.localStorage.setItem(LOCALE_KEY, locale);
  }, [locale]);

  const loadSession = useCallback(async (): Promise<void> => {
    setLoading(true);
    setOffline('');
    try {
      const res = await apiFetch<{ session: SessionUser | null }>('/api/auth/me');
      setSession(res.session);
    } catch (err) {
      // falha de rede não é saída de sessão: mostra o erro e deixa tentar de novo
      setOffline(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  useEffect(() => {
    const expired = () => setSession(null);
    window.addEventListener(SESSION_EXPIRED_EVENT, expired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, expired);
  }, []);

  function navigate(path: string): void {
    const [pathname] = path.split('?');
    window.history.pushState({}, '', path);
    setRoute(pathname || '/');
    window.scrollTo({ top: 0 });
  }

  async function handleLogout(): Promise<void> {
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    setSession(null);
    navigate('/');
  }

  const auth = (mode: 'login' | 'register' | 'forgot' | 'reset') => (
    <AuthPage
      mode={mode}
      navigate={navigate}
      onAuthenticated={setSession}
      onLocaleChange={setLocale}
    />
  );

  function screen(): ReactNode {
    if (loading) return <div className="carregando-app">{t(locale, 'common.loadingApp')}</div>;
    if (route === '/' || route === '/index.html') {
      return (
        <LandingPage
          locale={locale}
          onLocaleChange={setLocale}
          navigate={navigate}
          isAuthenticated={Boolean(session)}
        />
      );
    }
    if (route === '/entrar') return auth('login');
    if (route === '/cadastro') return auth('register');
    if (route === '/recuperar') return auth('forgot');
    if (route === '/redefinir') return auth('reset');

    if (PROTECTED_ROUTES.includes(route)) {
      if (offline && !session) {
        return (
          <div className="carregando-app">
            <EstadoErro texto={offline} onTentar={() => void loadSession()} />
          </div>
        );
      }
      if (!session) return auth('login');
      return (
        <AppShell
          route={route}
          navigate={navigate}
          session={session}
          locale={locale}
          onLocaleChange={setLocale}
          onLogout={() => void handleLogout()}
        >
          {route === '/painel' && <FunnelPage navigate={navigate} />}
          {route === '/conversas' && <ConversationsPage navigate={navigate} />}
          {route === '/agenda' && <AgendaPage navigate={navigate} />}
          {route === '/agente' && <AgentPage />}
          {route === '/canais' && <ChannelsPage navigate={navigate} />}
          {route === '/integracoes' && <IntegrationsPage navigate={navigate} />}
          {route === '/cobranca' && <BillingPage />}
        </AppShell>
      );
    }

    return (
      <div className="auth-palco auth-solo">
        <div className="painel auth-card nao-encontrada">
          <h1>{t(locale, 'common.notFoundTitle')}</h1>
          <p>{t(locale, 'common.notFoundBody')}</p>
          <button type="button" className="btn btn-primario" onClick={() => navigate('/')}>
            {t(locale, 'common.backHome')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <LocaleProvider locale={locale}>
      <AvisosProvider>{screen()}</AvisosProvider>
    </LocaleProvider>
  );
}
