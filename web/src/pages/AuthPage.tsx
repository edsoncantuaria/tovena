import { useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Selo } from '../components/Selo.js';
import { BrandLogo } from '../components/Icons.js';
import { Seletor } from '../components/Controles.js';
import { opcoesIdioma } from '../components/idiomas.js';
import { apiFetch, type SessionUser } from '../lib/api.js';
import { useLocale, useT, type Locale } from '../i18n/messages.js';

interface AuthPageProps {
  mode: 'login' | 'register' | 'forgot' | 'reset';
  navigate: (path: string) => void;
  onAuthenticated: (session: SessionUser) => void;
  onLocaleChange: (loc: Locale) => void;
}

type Campo = 'business' | 'email' | 'password' | 'form';

export function AuthPage({
  mode,
  navigate,
  onAuthenticated,
  onLocaleChange,
}: AuthPageProps): ReactNode {
  const t = useT();
  const locale = useLocale();
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<{ campo: Campo; texto: string } | null>(null);
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  const resetToken = new URLSearchParams(window.location.search).get('token') ?? '';
  const go = (path: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    navigate(path);
  };

  const erro = (campo: Campo): ReactNode =>
    error?.campo === campo && (
      <span className="erro-texto" role="alert">
        {error.texto}
      </span>
    );

  async function handleSubmit(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setSuccess('');
    const fail = (campo: Campo, texto: string) => setError({ campo, texto });

    if (mode === 'register' && businessName.trim().length < 2)
      return fail('business', t('auth.errBusiness'));
    if ((mode === 'login' || mode === 'register' || mode === 'forgot') && !email.includes('@'))
      return fail('email', t('auth.errEmail'));
    if ((mode === 'register' || mode === 'reset') && password.length < 8)
      return fail('password', t('auth.errPassword'));

    setBusy(true);
    try {
      if (mode === 'login' || mode === 'register') {
        const res = await apiFetch<{ session: SessionUser }>(`/api/auth/${mode}`, {
          method: 'POST',
          body: JSON.stringify(
            mode === 'login' ? { email, password } : { businessName, email, password, locale },
          ),
        });
        onAuthenticated(res.session);
        navigate('/painel');
        return;
      }
      if (mode === 'forgot') {
        await apiFetch('/api/auth/forgot', { method: 'POST', body: JSON.stringify({ email }) });
        setSuccess(t('auth.okForgot'));
        return;
      }
      await apiFetch('/api/auth/reset', {
        method: 'POST',
        body: JSON.stringify({ token: resetToken, password }),
      });
      setSuccess(t('auth.okReset'));
    } catch (err) {
      fail('form', err instanceof Error ? err.message : t('auth.errGeneric'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-palco">
      <div className="auth-forma">
        <div className="auth-topo">
          <a className="link auth-voltar" href="/" onClick={go('/')}>
            <ArrowLeft size={15} aria-hidden="true" /> {t('auth.back')}
          </a>
          <Seletor
            compact
            label={t('lang.label')}
            value={locale}
            options={opcoesIdioma(t)}
            onChange={(v) => onLocaleChange(v as Locale)}
          />
        </div>
        <a className="marca" href="/" onClick={go('/')}>
          <BrandLogo size={32} />
          Tovena
        </a>
        <div className="painel auth-card">
          <h1>{t(`auth.title.${mode}` as 'auth.title.login')}</h1>
          <p className="auth-sub">{t(`auth.sub.${mode}` as 'auth.sub.login')}</p>

          {success ? (
            <div className="auth-ok">
              <span>
                <Selo tom="ok">{t('auth.confirmed')}</Selo>
              </span>
              <p>{success}</p>
              <a className="btn btn-primario" href="/entrar" onClick={go('/entrar')}>
                {t('auth.goLogin')}
              </a>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} noValidate>
              {mode === 'register' && (
                <div className="campo">
                  <label htmlFor="auth-business">{t('auth.business')}</label>
                  <input
                    id="auth-business"
                    type="text"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder={t('auth.businessPh')}
                    required
                    aria-invalid={error?.campo === 'business'}
                  />
                  {erro('business')}
                </div>
              )}
              {mode !== 'reset' && (
                <div className="campo">
                  <label htmlFor="auth-email">{t('auth.email')}</label>
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t('auth.emailPh')}
                    required
                    aria-invalid={error?.campo === 'email'}
                  />
                  {erro('email')}
                </div>
              )}
              {mode !== 'forgot' && (
                <div className="campo">
                  <label htmlFor="auth-password">
                    {mode === 'reset' ? t('auth.newPassword') : t('auth.password')}
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      mode === 'login' ? t('auth.passwordPhLogin') : t('auth.passwordPhNew')
                    }
                    required
                    aria-invalid={error?.campo === 'password'}
                  />
                  {erro('password')}
                </div>
              )}
              {error?.campo === 'form' && (
                <div className="erro-campo" role="alert">
                  {error.texto}
                </div>
              )}
              <button type="submit" className="btn btn-primario btn-largo" disabled={busy}>
                {t(`auth.submit.${mode}` as 'auth.submit.login')}
              </button>
            </form>
          )}

          <div className="auth-rodape">
            {mode === 'login' && (
              <>
                {t('auth.noAccount')}{' '}
                <a className="link" href="/cadastro" onClick={go('/cadastro')}>
                  {t('auth.createNow')}
                </a>
                <br />
                <a className="link" href="/recuperar" onClick={go('/recuperar')}>
                  {t('auth.recover')}
                </a>
              </>
            )}
            {mode === 'register' && (
              <>
                {t('auth.hasAccount')}{' '}
                <a className="link" href="/entrar" onClick={go('/entrar')}>
                  {t('auth.enter')}
                </a>
              </>
            )}
            {(mode === 'forgot' || mode === 'reset') && (
              <>
                {t('auth.remembered')}{' '}
                <a className="link" href="/entrar" onClick={go('/entrar')}>
                  {t('auth.enter')}
                </a>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
