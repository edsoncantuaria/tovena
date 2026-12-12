import { useState } from 'react';

const DEMO_ENDPOINT = '/api/channels/public/widget/estudio-vento/message';

export interface DemoSource {
  title: string;
  excerpt: string;
}

export type DemoEntry = { id: string; time: string } & (
  | { kind: 'cliente'; text: string }
  | { kind: 'agente'; text: string; source?: DemoSource; latencyMs: number }
  | { kind: 'indisponivel' }
  | { kind: 'recebida' }
);

interface DemoResponse {
  reply: string | null;
  citation: { docTitle: string; anchor: string; excerpt: string } | null;
  latencyMs: number;
}

/** Só devolve o que o serviço respondeu; qualquer falha vira "indisponível", nunca uma resposta. */
async function askDemo(text: string, id: string, time: string): Promise<DemoEntry> {
  try {
    const res = await fetch(DEMO_ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ senderName: 'Visitante', senderContact: 'landing-demo', text }),
    });
    if (!res.ok) return { id, time, kind: 'indisponivel' };
    const data = (await res.json()) as DemoResponse;
    if (!data.reply) return { id, time, kind: 'recebida' };
    const source = data.citation
      ? {
          title: `${data.citation.docTitle} · #${data.citation.anchor}`,
          excerpt: data.citation.excerpt,
        }
      : undefined;
    return { id, time, kind: 'agente', text: data.reply, source, latencyMs: data.latencyMs };
  } catch {
    return { id, time, kind: 'indisponivel' };
  }
}

export function useDemoChat(): {
  entries: DemoEntry[];
  sending: boolean;
  send: (question: string) => Promise<void>;
} {
  const [entries, setEntries] = useState<DemoEntry[]>([]);
  const [sending, setSending] = useState(false);

  async function send(question: string): Promise<void> {
    const text = question.trim();
    if (!text || sending) return;
    setSending(true);
    const time = new Date().toTimeString().slice(0, 5);
    const stamp = Date.now();
    setEntries((prev) => [...prev, { id: `u_${stamp}`, time, kind: 'cliente', text }]);
    const answer = await askDemo(text, `r_${stamp}`, time);
    setEntries((prev) => [...prev, answer]);
    setSending(false);
  }

  return { entries, sending, send };
}
