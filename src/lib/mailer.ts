import type { Env } from '../env.js';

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
    const from = env.SMTP_FROM ?? 'noreply@pronto.app';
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
    return {
      async send(): Promise<void> {
        throw new Error(
          'Direct TCP SMTP requires a Workers SMTP relay or MAILER_WEBHOOK_URL; configure MAILER_WEBHOOK_URL for edge delivery.',
        );
      },
    };
  }

  return {
    async send(): Promise<void> {
      throw new MailerNotConfiguredError();
    },
  };
}
