import { and, eq, gt, isNull } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import { channels, passwordResets, sessions, tenants, users } from '../db/schema.js';
import { hashPassword, newId, randomToken, sha256Hex, verifyPassword } from '../lib/crypto.js';
import type { Mailer } from '../lib/mailer.js';
import { slugify } from '../lib/text.js';
import type { AppLocale } from '../lib/validation.js';

export interface AuthSession {
  userId: string;
  tenantId: string;
  email: string;
  userName: string;
  tenantName: string;
  tenantSlug: string;
  locale: string;
  planId: string;
  billingCycle: string;
  isDemo: boolean;
}

const SESSION_DAYS = 14;
const RESET_MINUTES = 30;

export async function registerOwner(
  db: Database,
  input: { businessName: string; email: string; password: string; locale?: AppLocale },
): Promise<{ token: string; session: AuthSession }> {
  const email = input.email.trim().toLowerCase();
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .get();
  if (existing) {
    throw new Error('EMAIL_IN_USE');
  }

  const now = new Date().toISOString();
  const tenantId = newId('ten');
  const userId = newId('usr');
  const baseSlug = slugify(input.businessName);
  const existingSlug = await db
    .select({ id: tenants.id })
    .from(tenants)
    .where(eq(tenants.slug, baseSlug))
    .get();
  const slug = existingSlug ? `${baseSlug}-${randomToken(2)}` : baseSlug;
  const locale = input.locale ?? 'pt-BR';

  await db.insert(tenants).values({
    id: tenantId,
    name: input.businessName.trim(),
    slug,
    locale,
    openingHours: '08:00-19:00',
    agentName: 'Tovena',
    agentTone: 'profissional',
    followupHours: 4,
    minConfidence: 85,
    collectAfterHours: 1,
    planId: 'base',
    billingCycle: 'monthly',
    isDemo: 0,
    createdAt: now,
  });

  const passwordHash = await hashPassword(input.password);
  await db.insert(users).values({
    id: userId,
    tenantId,
    email,
    name: input.businessName.trim(),
    passwordHash,
    role: 'owner',
    createdAt: now,
  });

  const defaultChannels = [
    { kind: 'widget', label: 'Widget do site', status: 'connected' },
    { kind: 'whatsapp', label: 'WhatsApp', status: 'disconnected' },
    { kind: 'instagram', label: 'Instagram', status: 'disconnected' },
    { kind: 'telegram', label: 'Telegram', status: 'disconnected' },
    { kind: 'voz', label: 'Voz (telefone)', status: 'plan_locked' },
  ];

  for (const ch of defaultChannels) {
    await db.insert(channels).values({
      id: newId('chn'),
      tenantId,
      kind: ch.kind,
      label: ch.label,
      status: ch.status,
      configJson: '{}',
      activityCount: 0,
      updatedAt: now,
    });
  }

  const token = await createSessionToken(db, userId, tenantId);
  return {
    token,
    session: {
      userId,
      tenantId,
      email,
      userName: input.businessName.trim(),
      tenantName: input.businessName.trim(),
      tenantSlug: slug,
      locale,
      planId: 'base',
      billingCycle: 'monthly',
      isDemo: false,
    },
  };
}

export async function loginOwner(
  db: Database,
  emailRaw: string,
  password: string,
): Promise<{ token: string; session: AuthSession } | null> {
  const email = emailRaw.trim().toLowerCase();
  const user = await db.select().from(users).where(eq(users.email, email)).get();
  if (!user) return null;
  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) return null;

  const tenant = await db.select().from(tenants).where(eq(tenants.id, user.tenantId)).get();
  if (!tenant) return null;

  const token = await createSessionToken(db, user.id, tenant.id);
  return {
    token,
    session: {
      userId: user.id,
      tenantId: tenant.id,
      email: user.email,
      userName: user.name,
      tenantName: tenant.name,
      tenantSlug: tenant.slug,
      locale: tenant.locale,
      planId: tenant.planId,
      billingCycle: tenant.billingCycle,
      isDemo: tenant.isDemo === 1,
    },
  };
}

export async function resolveSession(db: Database, token: string): Promise<AuthSession | null> {
  if (!token || token.length < 16) return null;
  const tokenHash = await sha256Hex(token);
  const now = new Date().toISOString();
  const row = await db
    .select()
    .from(sessions)
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)))
    .get();
  if (!row) return null;

  const user = await db.select().from(users).where(eq(users.id, row.userId)).get();
  const tenant = await db.select().from(tenants).where(eq(tenants.id, row.tenantId)).get();
  if (!user || !tenant) return null;

  return {
    userId: user.id,
    tenantId: tenant.id,
    email: user.email,
    userName: user.name,
    tenantName: tenant.name,
    tenantSlug: tenant.slug,
    locale: tenant.locale,
    planId: tenant.planId,
    billingCycle: tenant.billingCycle,
    isDemo: tenant.isDemo === 1,
  };
}

export async function revokeSession(db: Database, token: string): Promise<void> {
  if (!token) return;
  const tokenHash = await sha256Hex(token);
  await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
}

export async function requestPasswordReset(
  db: Database,
  mailer: Mailer,
  appUrl: string,
  emailRaw: string,
): Promise<void> {
  const email = emailRaw.trim().toLowerCase();
  const user = await db.select().from(users).where(eq(users.email, email)).get();
  if (!user) return;

  const rawToken = randomToken(32);
  const tokenHash = await sha256Hex(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + RESET_MINUTES * 60_000).toISOString();

  await db.insert(passwordResets).values({
    id: newId('rst'),
    userId: user.id,
    tokenHash,
    expiresAt,
    createdAt: now.toISOString(),
  });

  const resetLink = `${appUrl.replace(/\/$/, '')}/redefinir?token=${encodeURIComponent(rawToken)}`;
  await mailer.send({
    to: user.email,
    subject: 'Tovena — Recuperação de senha',
    text: `Use este link de uso único para redefinir sua senha (válido por 30 minutos): ${resetLink}`,
    html: `<p>Use este link de uso único para redefinir sua senha (válido por 30 minutos):</p><p><a href="${resetLink}">${resetLink}</a></p>`,
  });
}

export async function confirmPasswordReset(
  db: Database,
  rawToken: string,
  newPassword: string,
): Promise<boolean> {
  const tokenHash = await sha256Hex(rawToken);
  const now = new Date().toISOString();
  const reset = await db
    .select()
    .from(passwordResets)
    .where(
      and(
        eq(passwordResets.tokenHash, tokenHash),
        isNull(passwordResets.usedAt),
        gt(passwordResets.expiresAt, now),
      ),
    )
    .get();
  if (!reset) return false;

  const passwordHash = await hashPassword(newPassword);
  await db.update(users).set({ passwordHash }).where(eq(users.id, reset.userId));
  await db.update(passwordResets).set({ usedAt: now }).where(eq(passwordResets.id, reset.id));
  await db.delete(sessions).where(eq(sessions.userId, reset.userId));
  return true;
}

async function createSessionToken(db: Database, userId: string, tenantId: string): Promise<string> {
  const rawToken = randomToken(32);
  const tokenHash = await sha256Hex(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_DAYS * 86_400_000).toISOString();
  await db.insert(sessions).values({
    id: newId('ses'),
    userId,
    tenantId,
    tokenHash,
    expiresAt,
    createdAt: now.toISOString(),
  });
  return rawToken;
}
