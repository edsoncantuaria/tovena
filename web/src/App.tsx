import { useEffect, useState, type ReactNode } from 'react';
import { AppShell } from './components/AppShell.js';
import { apiFetch, type SessionUser } from './lib/api.js';
import type { Locale } from './i18n/messages.js';
import { LandingPage } from './pages/LandingPage.js';
import { AuthPage } from './pages/AuthPage.js';
import { FunnelPage } from './pages/FunnelPage.js';
import { ConversationsPage } from './pages/ConversationsPage.js';
import { AgentPage } from './pages/AgentPage.js';
import { ChannelsPage } from './pages/ChannelsPage.js';
import { BillingPage } from './pages/BillingPage.js';

const PROTECTED_ROUTES = ['/painel', '/conversas', '/agente', '/canais', '/cobranca'];

export function App(): ReactNode {
  const [route, setRoute] = useState<string>(() => window.location.pathname || '/');
  const [session, setSession] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [locale, setLocale] = useState<Locale>('pt-BR');

  useEffect(() => {
    const onPop = () => setRoute(window.location.pathname || '/');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    void apiFetch<{ session: SessionUser | null }>('/api/auth/me')
      .then((res) => setSession(res.session))
      .catch(() => setSession(null))
      .finally(() => setLoading(false));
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

  if (loading) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          color: 'var(--texto-2)',
        }}
      >
        Carregando Kavren…
      </div>
    );
  }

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

  if (route === '/entrar') {
    return <AuthPage mode="login" navigate={navigate} onAuthenticated={setSession} />;
  }
  if (route === '/cadastro') {
    return <AuthPage mode="register" navigate={navigate} onAuthenticated={setSession} />;
  }
  if (route === '/recuperar') {
    return <AuthPage mode="forgot" navigate={navigate} onAuthenticated={setSession} />;
  }
  if (route === '/redefinir') {
    return <AuthPage mode="reset" navigate={navigate} onAuthenticated={setSession} />;
  }

  if (PROTECTED_ROUTES.includes(route)) {
    if (!session) {
      return <AuthPage mode="login" navigate={navigate} onAuthenticated={setSession} />;
    }
    return (
      <AppShell
        route={route}
        navigate={navigate}
        session={session}
        locale={locale}
        onLocaleChange={setLocale}
        onLogout={() => void handleLogout()}
      >
        {route === '/painel' && <FunnelPage locale={locale} navigate={navigate} />}
        {route === '/conversas' && <ConversationsPage locale={locale} navigate={navigate} />}
        {route === '/agente' && <AgentPage locale={locale} />}
        {route === '/canais' && <ChannelsPage locale={locale} navigate={navigate} />}
        {route === '/cobranca' && <BillingPage locale={locale} />}
      </AppShell>
    );
  }

  return (
    <div className="auth-palco">
      <div className="painel auth-card" style={{ textAlign: 'center', display: 'grid', gap: 12 }}>
        <h1 style={{ fontSize: 'var(--h2)' }}>Página não encontrada.</h1>
        <p style={{ color: 'var(--texto-2)', margin: 0 }}>O endereço acessado não existe.</p>
        <button type="button" className="btn btn-primario" onClick={() => navigate('/')}>
          Voltar para o início
        </button>
      </div>
    </div>
  );
}
