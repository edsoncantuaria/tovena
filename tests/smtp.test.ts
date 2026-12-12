import { describe, expect, it } from 'vitest';
import { buildMimeMessage, sendSmtp, type SmtpSocket } from '../src/lib/smtp.js';

const config = {
  host: 'smtp.test',
  port: 587,
  user: 'u',
  pass: 'p',
  from: 'Kavren <no-reply@kavren.test>',
};
const message = {
  to: 'ana@example.com',
  subject: 'Recuperação de senha',
  text: 'oi\n.ponto',
  html: '<p>oi</p>',
};

function fakeServer(script: (clientLine: string) => string | null, greeting = '220 ready\r\n') {
  const received: string[] = [];
  let tlsStarted = false;
  const make = (): SmtpSocket => {
    let controller!: ReadableStreamDefaultController<Uint8Array>;
    const enc = new TextEncoder();
    const readable = new ReadableStream<Uint8Array>({
      start(c) {
        controller = c;
        if (received.length === 0 && !tlsStarted) c.enqueue(enc.encode(greeting));
      },
    });
    let inData = false;
    let data = '';
    const writable = new WritableStream<Uint8Array>({
      write(chunk) {
        const text = new TextDecoder().decode(chunk);
        if (inData) {
          data += text;
          if (data.endsWith('\r\n.\r\n')) {
            received.push(data);
            inData = false;
            controller.enqueue(enc.encode('250 queued\r\n'));
          }
          return;
        }
        for (const line of text.split('\r\n').filter(Boolean)) {
          received.push(line);
          if (line === 'DATA') inData = true;
          const reply = script(line);
          if (reply) controller.enqueue(enc.encode(reply));
        }
      },
    });
    return {
      readable,
      writable,
      startTls() {
        tlsStarted = true;
        return make();
      },
      close: async () => undefined,
    };
  };
  return { socket: make(), received };
}

const happyPath = (line: string): string | null => {
  if (line.startsWith('EHLO')) return '250-smtp.test\r\n250 AUTH PLAIN\r\n';
  if (line === 'STARTTLS') return '220 go ahead\r\n';
  if (line.startsWith('AUTH PLAIN')) return '235 ok\r\n';
  if (line.startsWith('MAIL FROM') || line.startsWith('RCPT TO')) return '250 ok\r\n';
  if (line === 'DATA') return '354 go\r\n';
  if (line === 'QUIT') return '221 bye\r\n';
  return null;
};

describe('SMTP client', () => {
  it('negotiates STARTTLS, authenticates and delivers a MIME message', async () => {
    const { socket, received } = fakeServer(happyPath);
    await sendSmtp(config, message, () => socket);
    expect(received.filter((l) => l.startsWith('EHLO'))).toHaveLength(2);
    expect(received).toContain('STARTTLS');
    expect(received.some((l) => l.startsWith('AUTH PLAIN '))).toBe(true);
    expect(received).toContain('MAIL FROM:<no-reply@kavren.test>');
    expect(received).toContain('RCPT TO:<ana@example.com>');
    expect(received.at(-2)).toMatch(/multipart\/alternative/);
  });

  it('fails visibly when authentication is rejected', async () => {
    const { socket } = fakeServer((l) =>
      l.startsWith('AUTH') ? '535 bad credentials\r\n' : happyPath(l),
    );
    await expect(sendSmtp(config, message, () => socket)).rejects.toThrow('535');
  });

  it('rejects header injection and encodes the subject', () => {
    expect(() =>
      buildMimeMessage(config.from, { ...message, subject: 'x\r\nBcc: a@b.c' }),
    ).toThrow();
    expect(buildMimeMessage(config.from, message)).toMatch(/Subject: =\?UTF-8\?B\?/);
  });
});
