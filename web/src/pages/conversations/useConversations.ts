import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../../lib/api.js';
import type { LeadItem } from '../FunnelPage.js';
import type { ExtractionItem, MessageItem } from './types.js';

interface ThreadData {
  messages: MessageItem[];
  extractions: ExtractionItem[];
}

function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : 'Não foi possível falar com o servidor.';
}

export function useConversations() {
  const [leads, setLeads] = useState<LeadItem[] | null>(null);
  const [selectedId, setSelectedId] = useState('');
  const [thread, setThread] = useState<(ThreadData & { leadId: string }) | null>(null);
  const [error, setError] = useState('');

  /** Executa uma ação e mostra a falha na tela; devolve se deu certo. */
  const run = useCallback(async (action: () => Promise<void>): Promise<boolean> => {
    setError('');
    try {
      await action();
      return true;
    } catch (err) {
      setError(messageOf(err));
      return false;
    }
  }, []);

  useEffect(() => {
    void run(async () => {
      const res = await apiFetch<{ leads: LeadItem[] }>('/api/leads');
      const wanted = new URLSearchParams(window.location.search).get('lead');
      setLeads(res.leads);
      setSelectedId(res.leads.find((l) => l.id === wanted)?.id ?? res.leads[0]?.id ?? '');
    });
  }, [run]);

  useEffect(() => {
    if (!selectedId) return;
    let stale = false;
    void run(async () => {
      const res = await apiFetch<ThreadData>(`/api/leads/${selectedId}/messages`);
      if (!stale) setThread({ ...res, leadId: selectedId });
    });
    return () => {
      stale = true;
    };
  }, [selectedId, run]);

  function patchLead(id: string, patch: Partial<LeadItem>): void {
    setLeads((prev) => prev?.map((l) => (l.id === id ? { ...l, ...patch } : l)) ?? prev);
  }

  const toggleTakeover = (lead: LeadItem) =>
    run(async () => {
      const res = await apiFetch<{ lead: LeadItem }>(`/api/leads/${lead.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ assignedHuman: lead.assignedHuman !== 1, needsHuman: false }),
      });
      patchLead(lead.id, res.lead);
    });

  const sendReply = (leadId: string, content: string) =>
    run(async () => {
      const res = await apiFetch<{ message: MessageItem }>(`/api/leads/${leadId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ content }),
      });
      setThread((prev) =>
        prev?.leadId === leadId ? { ...prev, messages: [...prev.messages, res.message] } : prev,
      );
      patchLead(leadId, { assignedHuman: 1, needsHuman: 0 });
    });

  const extract = (leadId: string, rawText: string) =>
    run(async () => {
      await apiFetch(`/api/leads/${leadId}/extract`, {
        method: 'POST',
        body: JSON.stringify({ rawText }),
      });
      const res = await apiFetch<ThreadData>(`/api/leads/${leadId}/messages`);
      setThread((prev) => (prev?.leadId === leadId ? { ...res, leadId } : prev));
    });

  const approve = (leadId: string, extractionId: string) =>
    run(async () => {
      await apiFetch(`/api/leads/${leadId}/extract/${extractionId}/review`, { method: 'PATCH' });
      setThread(
        (prev) =>
          prev && {
            ...prev,
            extractions: prev.extractions.map((ex) =>
              ex.id === extractionId ? { ...ex, needsReview: 0 } : ex,
            ),
          },
      );
    });

  return {
    leads,
    selectedId,
    setSelectedId,
    thread: thread?.leadId === selectedId ? thread : null,
    error,
    toggleTakeover,
    sendReply,
    extract,
    approve,
  };
}
