import type { Env } from '../env.js';
import { sendSmtp, type SmtpConfig } from './smtp.js';

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

export interface Mailer {
  send(message: EmailMessage): Promise<void>;
}

export class MailerNotConfiguredError extends Error {
  constructor() {
    super('Email delivery is not configured on this server (set MAILER_WEBHOOK_URL or SMTP_HOST).');
    this.name = 'MailerNotConfiguredError';
  }
}

export function createMailer(env: Env): Mailer {
  if (env.MAILER_WEBHOOK_URL) {
    const url = env.MAILER_WEBHOOK_URL;
    const secret = env.MAILER_WEBHOOK_SECRET ?? '';
    const from = env.SMTP_FROM ?? 'noreply@edsondev.com.br';
    return {
      async send(message: EmailMessage): Promise<void> {
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            ...(secret ? { 'x-mailer-secret': secret } : {}),
          },
          body: JSON.stringify({ from, ...message }),
        });
        if (!res.ok) {
          throw new Error(`Email provider rejected delivery (${res.status}).`);
        }
      },
    };
  }

  if (env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS) {
    const config: SmtpConfig = {
      host: env.SMTP_HOST,
      port: Number.parseInt(env.SMTP_PORT ?? '587', 10) || 587,
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
      from: env.SMTP_FROM || env.SMTP_USER,
    };
    return { send: (message) => sendSmtp(config, message) };
  }

  return {
    async send(): Promise<void> {
      throw new MailerNotConfiguredError();
    },
  };
}
