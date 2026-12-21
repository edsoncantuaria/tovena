import type { EmailMessage } from './mailer.js';

export interface SmtpConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
}

export interface SmtpSocket {
  readable: ReadableStream<Uint8Array>;
  writable: WritableStream<Uint8Array>;
  startTls(): SmtpSocket;
  close(): Promise<void>;
}

export type SmtpConnect = (
  address: { hostname: string; port: number },
  options: { secureTransport: 'on' | 'starttls'; allowHalfOpen: boolean },
) => SmtpSocket | Promise<SmtpSocket>;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export async function connectWithCloudflareSockets(
  address: { hostname: string; port: number },
  options: { secureTransport: 'on' | 'starttls'; allowHalfOpen: boolean },
): Promise<SmtpSocket> {
  const { connect } = await import('cloudflare:sockets');
  return connect(address, options) as unknown as SmtpSocket;
}

class SmtpSession {
  private reader: ReadableStreamDefaultReader<Uint8Array>;
  private writer: WritableStreamDefaultWriter<Uint8Array>;
  private buffer = '';

  constructor(private socket: SmtpSocket) {
    this.reader = socket.readable.getReader();
    this.writer = socket.writable.getWriter();
  }

  async upgradeToTls(): Promise<void> {
    this.reader.releaseLock();
    this.writer.releaseLock();
    this.socket = this.socket.startTls();
    this.reader = this.socket.readable.getReader();
    this.writer = this.socket.writable.getWriter();
    this.buffer = '';
  }

  private async readLine(): Promise<string> {
    for (;;) {
      const idx = this.buffer.indexOf('\r\n');
      if (idx >= 0) {
        const line = this.buffer.slice(0, idx);
        this.buffer = this.buffer.slice(idx + 2);
        return line;
      }
      const { value, done } = await this.reader.read();
      if (done) throw new Error('SMTP connection closed unexpectedly.');
      this.buffer += decoder.decode(value, { stream: true });
    }
  }

  async readReply(): Promise<{ code: number; lines: string[] }> {
    const lines: string[] = [];
    for (;;) {
      const line = await this.readLine();
      lines.push(line);
      if (/^\d{3} /.test(line) || line.length < 4) {
        return { code: Number.parseInt(line.slice(0, 3), 10), lines };
      }
    }
  }

  async command(line: string, expected: number[]): Promise<string[]> {
    await this.writer.write(encoder.encode(`${line}\r\n`));
    return this.expect(expected);
  }

  async expect(expected: number[]): Promise<string[]> {
    const reply = await this.readReply();
    if (!expected.includes(reply.code)) {
      throw new Error(`SMTP server replied ${reply.code} (expected ${expected.join('/')}).`);
    }
    return reply.lines;
  }

  async writeRaw(data: string): Promise<void> {
    await this.writer.write(encoder.encode(data));
  }

  async close(): Promise<void> {
    try {
      this.reader.releaseLock();
      this.writer.releaseLock();
      await this.socket.close();
    } catch {
      // socket already closed by the server
    }
  }
}

function assertSafeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) throw new Error('Invalid characters in email header.');
  return value;
}

export function extractAddress(value: string): string {
  const match = /<([^<>]+)>/.exec(value);
  return assertSafeHeaderValue((match?.[1] ?? value).trim());
}

function toBase64(text: string): string {
  const bytes = encoder.encode(text);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

function wrap76(base64: string): string {
  return base64.replace(/(.{76})/g, '$1\r\n');
}

export function buildMimeMessage(from: string, message: EmailMessage, now = new Date()): string {
  const boundary = `tovena-${crypto.randomUUID()}`;
  const fromAddress = extractAddress(from);
  const domain = fromAddress.split('@')[1] ?? 'localhost';
  const part = (type: string, body: string): string =>
    `--${boundary}\r\nContent-Type: ${type}; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${wrap76(toBase64(body))}\r\n`;
  return [
    `From: ${assertSafeHeaderValue(from)}`,
    `To: ${extractAddress(message.to)}`,
    `Subject: =?UTF-8?B?${toBase64(assertSafeHeaderValue(message.subject))}?=`,
    `Date: ${now.toUTCString()}`,
    `Message-ID: <${crypto.randomUUID()}@${domain}>`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    part('text/plain', message.text) + part('text/html', message.html) + `--${boundary}--`,
    '',
  ].join('\r\n');
}

function dotStuff(data: string): string {
  return data.replace(/^\./gm, '..');
}

export async function sendSmtp(
  config: SmtpConfig,
  message: EmailMessage,
  connect: SmtpConnect = connectWithCloudflareSockets,
): Promise<void> {
  const implicitTls = config.port === 465;
  const socket = await connect(
    { hostname: config.host, port: config.port },
    { secureTransport: implicitTls ? 'on' : 'starttls', allowHalfOpen: false },
  );
  const session = new SmtpSession(socket);
  const ehloHost = 'edsondev.com.br';
  try {
    await session.expect([220]);
    await session.command(`EHLO ${ehloHost}`, [250]);
    if (!implicitTls) {
      await session.command('STARTTLS', [220]);
      await session.upgradeToTls();
      await session.command(`EHLO ${ehloHost}`, [250]);
    }
    await session.command(`AUTH PLAIN ${toBase64(`\0${config.user}\0${config.pass}`)}`, [235]);
    await session.command(`MAIL FROM:<${extractAddress(config.from)}>`, [250]);
    await session.command(`RCPT TO:<${extractAddress(message.to)}>`, [250, 251]);
    await session.command('DATA', [354]);
    await session.writeRaw(`${dotStuff(buildMimeMessage(config.from, message))}\r\n.\r\n`);
    await session.expect([250]);
    await session.command('QUIT', [221]).catch(() => undefined);
  } finally {
    await session.close();
  }
}
