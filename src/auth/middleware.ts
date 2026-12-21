import type { Context, Next } from 'hono';
import { getCookie } from 'hono/cookie';
import { createDb } from '../db/client.js';
import type { Env } from '../env.js';
import { resolveSession, type AuthSession } from './service.js';

export const SESSION_COOKIE = 'tovena_session';

export interface AppVariables {
  session: AuthSession;
}

export type AppContext = Context<{ Bindings: Env; Variables: AppVariables }>;

export async function requireAuth(c: AppContext, next: Next): Promise<Response | void> {
  const token = getCookie(c, SESSION_COOKIE) ?? '';
  if (!token) {
    return c.json({ error: 'Sessão não autenticada.' }, 401);
  }
  const db = createDb(c.env.DB);
  const session = await resolveSession(db, token);
  if (!session) {
    return c.json({ error: 'Sessão expirada ou inválida.' }, 401);
  }
  c.set('session', session);
  await next();
}
