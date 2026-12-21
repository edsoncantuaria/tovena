import { useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Selo } from '../components/Selo.js';
import { BrandLogo, ChannelIcon } from '../components/Icons.js';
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

const CHANNEL_ORDER = ['widget', 'whatsapp', 'voz', 'telegram', 'instagram'] as const;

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
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  const resetToken = new URLSearchParams(window.location.search).get('token') ?? '';
  const go = (path: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    navigate(path);
  };

  async function handleSubmit(e: FormEvent): Promise<void> {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (mode === 'register' && businessName.trim().length < 2)
      return setError(t('auth.errBusiness'));
    if ((mode === 'login' || mode === 'register' || mode === 'forgot') && !email.includes('@'))
      return setError(t('auth.errEmail'));
    if ((mode === 'register' || mode === 'reset') && password.length < 8)
      return setError(t('auth.errPassword'));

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
      setError(err instanceof Error ? err.message : t('auth.errGeneric'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-palco">
      <aside className="auth-lado" aria-hidden="true">
        <a className="marca" href="/" onClick={go('/')} tabIndex={-1}>
          <BrandLogo size={32} />
          Tovena
        </a>
        <ul className="auth-fragmentos">
          {CHANNEL_ORDER.slice(0, 3).map((kind, i) => (
            <li key={kind} className={`fragmento f${i}`}>
              <ChannelIcon kind={kind} />
              <span>{t(`auth.panel${i + 1}` as 'auth.panel1')}</span>
            </li>
          ))}
        </ul>
      </aside>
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
                    aria-invalid={Boolean(error && businessName.trim().length < 2)}
                  />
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
                    aria-invalid={Boolean(error && !email.includes('@'))}
                  />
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
                  />
                </div>
              )}
              {error && (
                <div className="erro-campo" role="alert">
                  {error}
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
