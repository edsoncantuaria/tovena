import { useState, type FormEvent, type ReactNode } from 'react';
import { Selo } from '../components/Selo.js';
import { BrandLogo } from '../components/Icons.js';
import { apiFetch, type SessionUser } from '../lib/api.js';

interface AuthPageProps {
  mode: 'login' | 'register' | 'forgot' | 'reset';
  navigate: (path: string) => void;
  onAuthenticated: (session: SessionUser) => void;
}

export function AuthPage({ mode, navigate, onAuthenticated }: AuthPageProps): ReactNode {
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  const resetToken =
    typeof window !== 'undefined'
      ? (new URLSearchParams(window.location.search).get('token') ?? '')
      : '';

  const go = (path: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    navigate(path);
  };

  async function handleSubmit(e: FormEvent): Promise<void> {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (mode === 'register' && businessName.trim().length < 2) {
      setError('Informe o nome do seu negócio.');
      return;
    }
    if ((mode === 'login' || mode === 'register' || mode === 'forgot') && !email.includes('@')) {
      setError('Informe um e-mail válido.');
      return;
    }
    if ((mode === 'register' || mode === 'reset') && password.length < 8) {
      setError('A senha precisa ter pelo menos 8 caracteres.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'login') {
        const res = await apiFetch<{ session: SessionUser }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        onAuthenticated(res.session);
        navigate('/painel');
        return;
      }
      if (mode === 'register') {
        const res = await apiFetch<{ session: SessionUser }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ businessName, email, password }),
        });
        onAuthenticated(res.session);
        navigate('/painel');
        return;
      }
      if (mode === 'forgot') {
        await apiFetch('/api/auth/forgot', {
          method: 'POST',
          body: JSON.stringify({ email }),
        });
        setSuccess(
          'Se existir uma conta para este e-mail, enviamos o link de recuperação de uso único.',
        );
        return;
      }
      await apiFetch('/api/auth/reset', {
        method: 'POST',
        body: JSON.stringify({ token: resetToken, password }),
      });
      setSuccess('Senha atualizada com sucesso. Você já pode entrar na sua conta.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível concluir a solicitação.');
    } finally {
      setBusy(false);
    }
  }

  const title =
    mode === 'login'
      ? 'Entrar no painel'
      : mode === 'register'
        ? 'Criar conta'
        : mode === 'forgot'
          ? 'Recuperar senha'
          : 'Definir nova senha';

  const subtitle =
    mode === 'login'
      ? 'Seu funil está como você deixou — leads não esfriam esperando.'
      : mode === 'register'
        ? 'Dois minutos: nome do negócio, e-mail e senha. O canal você conecta depois.'
        : mode === 'forgot'
          ? 'Enviaremos um link de uso único por e-mail, válido por 30 minutos.'
          : 'Escolha uma nova senha com pelo menos 8 caracteres.';

  return (
    <div className="auth-palco">
      <div className="painel auth-card">
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
          <a className="marca" href="/" onClick={go('/')}>
            <BrandLogo />
            Kavren
          </a>
        </div>
        <h1 style={{ fontSize: 'var(--h3)', textAlign: 'center' }}>{title}</h1>
        <p
          style={{
            textAlign: 'center',
            color: 'var(--texto-2)',
            fontSize: 'var(--pequeno)',
            margin: '8px 0 24px',
          }}
        >
          {subtitle}
        </p>

        {success ? (
          <div style={{ textAlign: 'center', display: 'grid', gap: 12 }}>
            <span style={{ justifySelf: 'center' }}>
              <Selo tom="ok">Confirmado</Selo>
            </span>
            <p style={{ margin: 0, color: 'var(--texto-2)', fontSize: 'var(--pequeno)' }}>
              {success}
            </p>
            <a className="btn btn-primario" href="/entrar" onClick={go('/entrar')}>
              Ir para o login
            </a>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            {mode === 'register' && (
              <div className="campo">
                <label htmlFor="auth-business">Nome do negócio</label>
                <input
                  id="auth-business"
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="Estúdio, clínica, oficina ou escola"
                  required
                  aria-invalid={Boolean(error && businessName.trim().length < 2)}
                />
              </div>
            )}

            {mode !== 'reset' && (
              <div className="campo">
                <label htmlFor="auth-email">E-mail</label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="voce@seunegocio.com.br"
                  required
                  aria-invalid={Boolean(error && !email.includes('@'))}
                />
              </div>
            )}

            {mode !== 'forgot' && (
              <div className="campo">
                <label htmlFor="auth-password">{mode === 'reset' ? 'Nova senha' : 'Senha'}</label>
                <input
                  id="auth-password"
                  type="password"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'login' ? 'Sua senha' : 'Mínimo de 8 caracteres'}
                  required
                />
              </div>
            )}

            {error && (
              <div className="erro-campo" role="alert" style={{ marginBottom: 12 }}>
                {error}
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primario"
              style={{ width: '100%' }}
              disabled={busy}
            >
              {mode === 'login'
                ? 'Entrar'
                : mode === 'register'
                  ? 'Criar minha conta'
                  : mode === 'forgot'
                    ? 'Enviar link'
                    : 'Salvar nova senha'}
            </button>
          </form>
        )}

        <div
          style={{
            marginTop: 20,
            textAlign: 'center',
            fontSize: 'var(--pequeno)',
            color: 'var(--texto-2)',
          }}
        >
          {mode === 'login' && (
            <>
              Não tem conta?{' '}
              <a className="link" href="/cadastro" onClick={go('/cadastro')}>
                Criar agora
              </a>
              <br />
              <a className="link" href="/recuperar" onClick={go('/recuperar')}>
                Esqueci minha senha
              </a>
            </>
          )}
          {mode === 'register' && (
            <>
              Já tem conta?{' '}
              <a className="link" href="/entrar" onClick={go('/entrar')}>
                Entrar
              </a>
            </>
          )}
          {(mode === 'forgot' || mode === 'reset') && (
            <>
              Lembrou a senha?{' '}
              <a className="link" href="/entrar" onClick={go('/entrar')}>
                Entrar
              </a>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
