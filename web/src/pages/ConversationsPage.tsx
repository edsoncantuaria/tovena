import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { ChannelIcon, InfoIcon, SearchIcon, SendIcon } from '../components/Icons.js';
import { PopoverInfo } from '../components/PopoverInfo.js';
import { apiFetch, formatBrl } from '../lib/api.js';
import { t, type Locale } from '../i18n/messages.js';
import type { LeadItem } from './FunnelPage.js';

interface MessageItem {
  id: string;
  sender: string;
  channel: string;
  content: string;
  sourceAnchor: string | null;
  sourceExcerpt: string | null;
  latencyMs: number | null;
  trajectoryJson: string | null;
  createdAt: string;
}

interface ExtractionItem {
  id: string;
  docType: string;
  extractedJson: string;
  confidence: number;
  needsReview: number;
  reviewedBy: string | null;
}

const STAGE_ORDER: Array<{ id: LeadItem['stage']; label: string }> = [
  { id: 'nova', label: 'Nova' },
  { id: 'em-conversa', label: 'Em conversa' },
  { id: 'agendada', label: 'Agendada' },
  { id: 'cliente', label: 'Cliente' },
];

export function ConversationsPage({ locale }: { locale: Locale }): ReactNode {
  const [leads, setLeads] = useState<LeadItem[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [thread, setThread] = useState<MessageItem[]>([]);
  const [extractions, setExtractions] = useState<ExtractionItem[]>([]);
  const [query, setQuery] = useState('');
  const [onlyHuman, setOnlyHuman] = useState(false);
  const [trajectoryOpen, setTrajectoryOpen] = useState(false);
  const [openSourceId, setOpenSourceId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [docText, setDocText] = useState('');
  const [showExtractForm, setShowExtractForm] = useState(false);

  useEffect(() => {
    void apiFetch<{ leads: LeadItem[] }>('/api/leads').then((res) => {
      setLeads(res.leads);
      const urlLead = new URLSearchParams(window.location.search).get('lead');
      const initial = res.leads.find((l) => l.id === urlLead)?.id ?? res.leads[0]?.id ?? '';
      setSelectedId(initial);
    });
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    void apiFetch<{ lead: LeadItem; messages: MessageItem[]; extractions: ExtractionItem[] }>(
      `/api/leads/${selectedId}/messages`,
    ).then((res) => {
      setThread(res.messages);
      setExtractions(res.extractions);
    });
  }, [selectedId]);

  const humanCount = leads.filter((l) => l.needsHuman === 1).length;
  const visibleLeads = leads.filter((l) => {
    if (onlyHuman && l.needsHuman !== 1) return false;
    if (!query.trim()) return true;
    return l.name.toLowerCase().includes(query.toLowerCase()) || l.channel.toLowerCase().includes(query.toLowerCase());
  });

  const activeLead = leads.find((l) => l.id === selectedId) ?? null;

  async function toggleTakeover(): Promise<void> {
    if (!activeLead) return;
    const next = activeLead.assignedHuman !== 1;
    const res = await apiFetch<{ lead: LeadItem }>(`/api/leads/${activeLead.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ assignedHuman: next, needsHuman: false }),
    });
    setLeads((prev) => prev.map((l) => (l.id === activeLead.id ? res.lead : l)));
  }

  async function sendHumanReply(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!activeLead || !replyText.trim()) return;
    const res = await apiFetch<{ message: MessageItem }>(`/api/leads/${activeLead.id}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content: replyText.trim() }),
    });
    setThread((prev) => [...prev, res.message]);
    setReplyText('');
    setLeads((prev) =>
      prev.map((l) => (l.id === activeLead.id ? { ...l, assignedHuman: 1, needsHuman: 0 } : l)),
    );
  }

  async function handleExtract(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!activeLead || !docText.trim()) return;
    await apiFetch(`/api/leads/${activeLead.id}/extract`, {
      method: 'POST',
      body: JSON.stringify({ rawText: docText.trim() }),
    });
    const refreshed = await apiFetch<{ extractions: ExtractionItem[] }>(`/api/leads/${activeLead.id}/messages`);
    setExtractions(refreshed.extractions);
    setDocText('');
    setShowExtractForm(false);
  }

  async function approveExtraction(extId: string): Promise<void> {
    if (!activeLead) return;
    await apiFetch(`/api/leads/${activeLead.id}/extract/${extId}/review`, { method: 'PATCH' });
    setExtractions((prev) => prev.map((ex) => (ex.id === extId ? { ...ex, needsReview: 0 } : ex)));
  }

  const latestTrajectory = [...thread]
    .reverse()
    .map((m) => (m.trajectoryJson ? (JSON.parse(m.trajectoryJson) as { confidence?: number; model?: string; steps?: Array<{ tool: string; resultSummary: string }> }) : null))
    .find(Boolean);

  const activeStageIndex = activeLead ? STAGE_ORDER.findIndex((s) => s.id === activeLead.stage) : 0;

  return (
    <div>
      <div className="cabeca-pagina">
        <h1>{t(locale, 'conv.title')}</h1>
      </div>

      <div className={`conversa-grid ${trajectoryOpen ? '' : 'trajetoria-fechada'}`}>
        <aside>
          <span className="busca" style={{ marginBottom: 10 }}>
            <SearchIcon />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t(locale, 'conv.search')}
              aria-label={t(locale, 'conv.search')}
            />
          </span>

          <button
            type="button"
            className={`filtro-humano ${onlyHuman ? 'ativo' : ''}`}
            style={{ width: '100%', justifyContent: 'space-between', marginBottom: 12 }}
            aria-pressed={onlyHuman}
            onClick={() => setOnlyHuman((v) => !v)}
          >
            <span>{t(locale, 'funnel.needsHuman')}</span>
            <span className={`chip ${humanCount > 0 ? 'chip-falha' : ''}`}>{humanCount}</span>
          </button>

          <div className="lista-conversas">
            {visibleLeads.map((lead) => (
              <button
                key={lead.id}
                type="button"
                className="ima-conversa"
                aria-current={lead.id === selectedId ? 'true' : undefined}
                onClick={() => setSelectedId(lead.id)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong style={{ fontSize: '0.9375rem' }}>{lead.name}</strong>
                  <span className="pino">
                    <ChannelIcon kind={lead.channel} />
                  </span>
                </div>
                {lead.needsHuman === 1 && (
                  <span className="chip chip-falha" style={{ marginTop: 6 }}>Passou para o time</span>
                )}
                <div style={{ fontSize: 'var(--micro)', color: 'var(--tinta-2)', marginTop: 4 }}>
                  {lead.summary || lead.channel}
                </div>
              </button>
            ))}
          </div>
        </aside>

        <section className="fio">
          {activeLead ? (
            <>
              <div className="regua-horizontal" aria-label="Etapas do atendimento">
                {STAGE_ORDER.map((st, idx) => (
                  <span
                    key={st.id}
                    className={`etapa-ponto ${idx < activeStageIndex ? 'feita' : ''} ${idx === activeStageIndex ? 'atual' : ''}`}
                  >
                    <span>{idx <= activeStageIndex ? '●' : '○'}</span>
                    {st.label}
                  </span>
                ))}
              </div>

              <div className="fio-cab">
                <div>
                  <h2 style={{ fontSize: 'var(--sub)' }}>{activeLead.name}</h2>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 4 }}>
                    <span className="pino">
                      <ChannelIcon kind={activeLead.channel} />
                      {activeLead.channel}
                    </span>
                    {activeLead.needsHuman === 1 && <span className="chip chip-falha">Passou para o time</span>}
                    {activeLead.assignedHuman === 1 && <span className="chip chip-aguardando">Você assumiu</span>}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-fantasma" onClick={() => setShowExtractForm((v) => !v)}>
                    Extrair comprovante
                  </button>
                  <button type="button" className="btn btn-contorno" onClick={() => void toggleTakeover()}>
                    {activeLead.assignedHuman === 1 ? t(locale, 'conv.returnAgent') : t(locale, 'conv.takeover')}
                  </button>
                </div>
              </div>

              {showExtractForm && (
                <form onSubmit={handleExtract} style={{ marginTop: 12, padding: 12, background: 'var(--recua)', borderRadius: 10 }}>
                  <label htmlFor="extract-raw" style={{ fontWeight: 700, fontSize: 'var(--micro)' }}>
                    Cole o texto do comprovante ou orçamento enviado pelo lead
                  </label>
                  <textarea
                    id="extract-raw"
                    value={docText}
                    onChange={(e) => setDocText(e.target.value)}
                    placeholder="Ex.: Comprovante Pix - Pagador: João - Valor: R$ 240,00 - 11/12/2026"
                    style={{ marginTop: 6 }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
                    <button type="button" className="btn btn-fantasma" onClick={() => setShowExtractForm(false)}>Cancelar</button>
                    <button type="submit" className="btn btn-primario">Extrair JSON</button>
                  </div>
                </form>
              )}

              {extractions.length > 0 && (
                <div style={{ marginTop: 12, display: 'grid', gap: 8 }}>
                  {extractions.map((ex) => {
                    const parsed = JSON.parse(ex.extractedJson) as {
                      payerOrClient?: string | null;
                      amountCents?: number | null;
                      paymentMethod?: string;
                    };
                    return (
                      <div key={ex.id} className="ima" style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                        <div style={{ fontSize: 'var(--micro)' }}>
                          <strong>Documento extraído ({ex.docType})</strong> · Pagador: {parsed.payerOrClient ?? 'não identificado'} ·{' '}
                          {parsed.amountCents != null ? formatBrl(parsed.amountCents) : 'valor pendente'} · confiança {Math.round(ex.confidence * 100)}%
                        </div>
                        {ex.needsReview === 1 ? (
                          <button type="button" className="btn btn-contorno" style={{ minHeight: 36 }} onClick={() => void approveExtraction(ex.id)}>
                            Revisar e aprovar
                          </button>
                        ) : (
                          <span className="chip chip-ok">Revisado</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="mensagens-wrap">
                <div className="mensagens">
                  {thread.map((m) => (
                    <div key={m.id} className={`msg ${m.sender === 'lead' ? 'msg-lead' : 'msg-pronto'}`}>
                      <div>{m.content}</div>
                      {m.sourceAnchor && (
                        <div style={{ position: 'relative' }}>
                          <button
                            type="button"
                            className="fonte-chip"
                            onClick={() => setOpenSourceId(openSourceId === m.id ? null : m.id)}
                          >
                            Fonte: {m.sourceAnchor} <InfoIcon />
                          </button>
                          {openSourceId === m.id && (
                            <div className="popover-box" role="note">
                              <div className="popover-titulo">{m.sourceAnchor}</div>
                              <div>{m.sourceExcerpt}</div>
                            </div>
                          )}
                        </div>
                      )}
                      <time>
                        {m.createdAt.slice(11, 16)}
                        {m.latencyMs ? ` · ${(m.latencyMs / 1000).toFixed(1)} s` : ''}
                      </time>
                    </div>
                  ))}
                  {thread.length === 0 && (
                    <p style={{ color: 'var(--tinta-2)', fontSize: 'var(--pequeno)' }}>
                      Ainda não há mensagens neste fio.
                    </p>
                  )}
                </div>
                <div className="mensagens-fade" aria-hidden="true" />
              </div>

              <form onSubmit={sendHumanReply} style={{ display: 'flex', gap: 8, marginTop: 12, paddingTop: 12, borderTop: '1.5px dashed var(--traco)' }}>
                <label className="invisivel" htmlFor="human-reply">Responder ao cliente</label>
                <input
                  id="human-reply"
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Responder como equipe…"
                />
                <button type="submit" className="btn btn-primario" aria-label="Enviar resposta">
                  <SendIcon />
                </button>
              </form>
            </>
          ) : (
            <p style={{ color: 'var(--tinta-2)' }}>Selecione uma conversa ao lado.</p>
          )}
        </section>

        <aside className="trajetoria">
          <div className="trajetoria-cab">
            {trajectoryOpen && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <h2 style={{ fontSize: 'var(--pequeno)', fontWeight: 800 }}>{t(locale, 'conv.trajectory')}</h2>
                <PopoverInfo
                  label="Sobre a trajetória"
                  title="Trajetória do agente"
                  body="Mostra as ferramentas chamadas, a fonte consultada e a confiança de cada resposta."
                />
              </span>
            )}
            <button
              type="button"
              className="btn btn-fantasma"
              style={{ minWidth: 36, minHeight: 36, padding: 6 }}
              aria-expanded={trajectoryOpen}
              aria-label="Alternar trajetória do agente"
              onClick={() => setTrajectoryOpen((v) => !v)}
            >
              {trajectoryOpen ? '→' : '←'}
            </button>
          </div>
          {trajectoryOpen && (
            <div style={{ marginTop: 12, display: 'grid', gap: 10, fontSize: 'var(--micro)', color: 'var(--tinta-2)' }}>
              {latestTrajectory ? (
                <>
                  <div>
                    <strong style={{ color: 'var(--tinta)' }}>Confiança:</strong>{' '}
                    {Math.round((latestTrajectory.confidence ?? 0) * 100)}%
                  </div>
                  {(latestTrajectory.steps ?? []).map((st, idx) => (
                    <div key={idx} className="ima" style={{ padding: 10 }}>
                      <strong style={{ color: 'var(--tinta)' }}>{st.tool}</strong>
                      <div>{st.resultSummary}</div>
                    </div>
                  ))}
                </>
              ) : (
                <div>Nenhuma execução registrada neste fio ainda.</div>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
