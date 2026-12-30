import { Hono, type Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { createDb } from '../db/client.js';
import type { Env } from '../env.js';
import {
  confirmPasswordReset,
  loginOwner,
  registerOwner,
  requestPasswordReset,
  resolveSession,
  revokeSession,
} from '../auth/service.js';
import { SESSION_COOKIE, type AppVariables } from '../auth/middleware.js';
import { createMailer, MailerNotConfiguredError } from '../lib/mailer.js';
import { defaultLimiter, RATE_LIMITS } from '../lib/rate-limit.js';
import { clientIp } from '../lib/client-ip.js';
import { forgotSchema, loginSchema, registerSchema, resetSchema } from '../lib/validation.js';

export const authRoutes = new Hono<{ Bindings: Env; Variables: AppVariables }>();

function clientKey(c: Context<{ Bindings: Env; Variables: AppVariables }>, scope: string): string {
  return `${scope}:${clientIp(c.req.url, (name) => c.req.header(name))}`;
}

authRoutes.post('/register', async (c) => {
  const limit = defaultLimiter.check(clientKey(c, 'register'), RATE_LIMITS.auth);
  if (!limit.allowed) {
    return c.json({ error: 'Muitas tentativas. Aguarde um minuto.' }, 429);
  }
  const body = await c.req.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: parsed.error.issues[0]?.message ?? 'Dados inválidos.', issues: parsed.error.issues },
      400,
    );
  }
  const db = createDb(c.env.DB);
  try {
    const { token, session } = await registerOwner(db, parsed.data);
    setSessionCookie(c, token);
    return c.json({ session }, 201);
  } catch (err) {
    if (err instanceof Error && err.message === 'EMAIL_IN_USE') {
      return c.json({ error: 'Este e-mail já possui uma conta.' }, 409);
    }
    return c.json({ error: 'Não foi possível criar a conta.' }, 500);
  }
});

authRoutes.post('/login', async (c) => {
  const limit = defaultLimiter.check(clientKey(c, 'login'), RATE_LIMITS.auth);
  if (!limit.allowed) {
    return c.json({ error: 'Muitas tentativas de entrada. Aguarde um minuto.' }, 429);
  }
  const body = await c.req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }, 400);
  }
  const db = createDb(c.env.DB);
  const result = await loginOwner(db, parsed.data.email, parsed.data.password);
  if (!result) {
    return c.json({ error: 'E-mail ou senha incorretos.' }, 401);
  }
  setSessionCookie(c, result.token);
  return c.json({ session: result.session });
});

authRoutes.post('/logout', async (c) => {
  const token = getCookie(c, SESSION_COOKIE) ?? '';
  if (token) {
    const db = createDb(c.env.DB);
    await revokeSession(db, token);
  }
  deleteCookie(c, SESSION_COOKIE, { path: '/', secure: isHttps(c) });
  return c.json({ ok: true });
});

authRoutes.get('/me', async (c) => {
  const token = getCookie(c, SESSION_COOKIE) ?? '';
  if (!token) return c.json({ session: null });
  const db = createDb(c.env.DB);
  const session = await resolveSession(db, token);
  return c.json({ session });
});

authRoutes.post('/forgot', async (c) => {
  const limit = defaultLimiter.check(clientKey(c, 'forgot'), RATE_LIMITS.auth);
  if (!limit.allowed) {
    return c.json({ error: 'Muitas solicitações. Aguarde um minuto.' }, 429);
  }
  const body = await c.req.json().catch(() => null);
  const parsed = forgotSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? 'E-mail inválido.' }, 400);
  }
  const db = createDb(c.env.DB);
  const mailer = createMailer(c.env);
  const appUrl = c.env.APP_URL ?? 'http://127.0.0.1:8791';
  try {
    await requestPasswordReset(db, mailer, appUrl, parsed.data.email);
    return c.json({ ok: true });
  } catch (err) {
    if (err instanceof MailerNotConfiguredError) {
      return c.json({ error: err.message }, 503);
    }
    return c.json({ error: 'Falha ao enviar e-mail de recuperação.' }, 502);
  }
});

authRoutes.post('/reset', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = resetSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }, 400);
  }
  const db = createDb(c.env.DB);
  const ok = await confirmPasswordReset(db, parsed.data.token, parsed.data.password);
  if (!ok) {
    return c.json({ error: 'Link inválido ou expirado.' }, 400);
  }
  return c.json({ ok: true });
});

/** Cookie Secure sempre que a conexão (ou o proxy à frente do Worker) é HTTPS. */
function isHttps(c: Parameters<typeof setCookie>[0]): boolean {
  return new URL(c.req.url).protocol === 'https:' || c.req.header('x-forwarded-proto') === 'https';
}

function setSessionCookie(c: Parameters<typeof setCookie>[0], token: string): void {
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isHttps(c),
    sameSite: 'Lax',
    path: '/',
    maxAge: 14 * 86_400,
  });
}
