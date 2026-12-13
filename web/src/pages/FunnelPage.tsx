import { channelLabel } from '../lib/format.js';
import { Selo } from '../components/Selo.js';
import { StageScroller } from '../components/StageScroller.js';
import { Toast } from '../components/Toast.js';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { ChannelIcon, SearchIcon } from '../components/Icons.js';
import { Modal } from '../components/Modal.js';
import { AvatarLead, FotoCampo, Seletor } from '../components/Controles.js';
import { apiFetch, formatBrl } from '../lib/api.js';
import { t, type Locale } from '../i18n/messages.js';

export interface LeadItem {
  id: string;
  name: string;
  contact: string;
  channel: string;
  stage: 'nova' | 'em-conversa' | 'agendada' | 'cliente' | 'perdida';
  estimatedValueCents: number;
  summary: string;
  needsHuman: number;
  assignedHuman: number;
  lastMessageAt: string;
  photoUrl?: string;
}

const STAGES: Array<{ id: LeadItem['stage']; label: string }> = [
  { id: 'nova', label: 'Nova' },
  { id: 'em-conversa', label: 'Em conversa' },
  { id: 'agendada', label: 'Agendada' },
  { id: 'cliente', label: 'Cliente' },
  { id: 'perdida', label: 'Perdida' },
];

export function FunnelPage({
  locale,
  navigate,
}: {
  locale: Locale;
  navigate: (path: string) => void;
}): ReactNode {
  const [leads, setLeads] = useState<LeadItem[]>([]);
  const [query, setQuery] = useState('');
  const [onlyHuman, setOnlyHuman] = useState(false);
  const [mobileStage, setMobileStage] = useState<LeadItem['stage']>('nova');
  const [recentLeadId, setRecentLeadId] = useState<string | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [pendingLostLead, setPendingLostLead] = useState<LeadItem | null>(null);
  const [detailLead, setDetailLead] = useState<LeadItem | null>(null);
  const [menuLeadId, setMenuLeadId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; label: string; run: () => void } | null>(null);
  const notify = (text: string, label: string, run: () => void) => {
    setToast({ text, label, run });
    window.setTimeout(() => setToast(null), 6000);
  };

  const [newName, setNewName] = useState('');
  const [newChannel, setNewChannel] = useState('whatsapp');
  const [newSummary, setNewSummary] = useState('');
  const [newValue, setNewValue] = useState('420');
  const [newPhoto, setNewPhoto] = useState('');
  const [formError, setFormError] = useState('');

  async function loadLeads(): Promise<void> {
    const res = await apiFetch<{ leads: LeadItem[] }>('/api/leads');
    setLeads(res.leads);
  }

  useEffect(() => {
    void loadLeads();
  }, []);

  useEffect(() => {
    if (!menuLeadId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuLeadId(null);
    };
    const onClick = (e: MouseEvent) => {
      if (!(e.target instanceof Element) || !e.target.closest('.menu-wrap')) {
        setMenuLeadId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onClick);
    };
  }, [menuLeadId]);

  const humanCount = leads.filter((l) => l.needsHuman === 1).length;
  const filtered = leads.filter((l) => {
    if (onlyHuman && l.needsHuman !== 1) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      l.name.toLowerCase().includes(q) ||
      l.channel.toLowerCase().includes(q) ||
      l.summary.toLowerCase().includes(q)
    );
  });

  async function moveLead(lead: LeadItem, nextStage: LeadItem['stage']): Promise<void> {
    if (nextStage === 'perdida') {
      setPendingLostLead(lead);
      return;
    }
    await applyStageMove(lead.id, nextStage, lead.stage);
  }

  async function applyStageMove(
    leadId: string,
    nextStage: LeadItem['stage'],
    undoTo?: LeadItem['stage'],
  ): Promise<void> {
    const res = await apiFetch<{ lead: LeadItem }>(`/api/leads/${leadId}`, {
      method: 'PATCH',
      body: JSON.stringify({ stage: nextStage }),
    });
    setLeads((prev) => prev.map((l) => (l.id === leadId ? res.lead : l)));
    setDetailLead((curr) => (curr?.id === leadId ? res.lead : curr));
    setRecentLeadId(leadId);
    setTimeout(() => setRecentLeadId((curr) => (curr === leadId ? null : curr)), 500);
    if (undoTo) {
      notify(`${t(locale, 'funnel.moved')}: ${res.lead.name}`, t(locale, 'funnel.undo'), () => {
        void applyStageMove(leadId, undoTo);
      });
    }
  }

  async function handleCreateLead(e: FormEvent): Promise<void> {
    e.preventDefault();
    setFormError('');
    if (newName.trim().length < 2) {
      setFormError('Informe o nome do lead.');
      return;
    }
    const cents = Math.max(0, Math.round(Number(newValue.replace(',', '.')) * 100) || 0);
    const res = await apiFetch<{ lead: LeadItem }>('/api/leads', {
      method: 'POST',
      body: JSON.stringify({
        name: newName.trim(),
        channel: newChannel,
        summary: newSummary.trim(),
        estimatedValueCents: cents,
        photoUrl: newPhoto,
      }),
    });
    setLeads((prev) => [res.lead, ...prev]);
    setRecentLeadId(res.lead.id);
    setNewName('');
    setNewSummary('');
    setNewPhoto('');
    setShowNewModal(false);
    setMobileStage('nova');
    notify(`${t(locale, 'funnel.created')}: ${res.lead.name}`, t(locale, 'funnel.openThread'), () =>
      navigate(`/conversas?lead=${res.lead.id}`),
    );
  }

  const nextStageOf = (stage: LeadItem['stage']): LeadItem['stage'] => {
    const idx = STAGES.findIndex((s) => s.id === stage);
    return STAGES[Math.min(idx + 1, STAGES.length - 2)]?.id ?? 'cliente';
  };

  return (
    <div>
      <div className="cabeca-pagina">
        <h1>{t(locale, 'funnel.title')}</h1>
      </div>

      <div className="funil-topo">
        <span className="busca">
          <SearchIcon />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(locale, 'funnel.search')}
            aria-label={t(locale, 'funnel.search')}
          />
          {query && (
            <button
              type="button"
              className="limpa"
              onClick={() => setQuery('')}
              aria-label="Limpar busca"
            >
              ×
            </button>
          )}
        </span>

        <button
          type="button"
          className={`filtro-humano ${onlyHuman ? 'ativo' : ''}`}
          aria-pressed={onlyHuman}
          onClick={() => setOnlyHuman((v) => !v)}
        >
          <span>{t(locale, 'funnel.needsHuman')}</span>
          {humanCount > 0 ? (
            <Selo tom="aguardando">{humanCount}</Selo>
          ) : (
            <span className="chip">{humanCount}</span>
          )}
        </button>

        <span className="funil-contagem tab">
          {filtered.length} {t(locale, 'funnel.leadsCount')}
        </span>

        <button
          type="button"
          className="btn btn-primario btn-novo-lead"
          onClick={() => setShowNewModal(true)}
        >
          + {t(locale, 'funnel.newLead')}
        </button>
      </div>

      <StageScroller label={t(locale, 'funnel.stages')}>
        {STAGES.map((st) => {
          const items = filtered.filter((l) => l.stage === st.id);
          const sum = items.reduce((acc, l) => acc + l.estimatedValueCents, 0);
          return (
            <button
              key={st.id}
              type="button"
              className={mobileStage === st.id ? 'ativa' : ''}
              aria-pressed={mobileStage === st.id}
              onClick={() => setMobileStage(st.id)}
            >
              {st.label} · {items.length} ({formatBrl(sum)})
            </button>
          );
        })}
      </StageScroller>

      <div className="funil">
        {STAGES.map((st) => {
          const items = filtered.filter((l) => l.stage === st.id);
          return (
            <section
              key={st.id}
              className="coluna"
              data-stage={st.id}
              aria-label={st.label}
              style={{ display: undefined }}
              data-mobile-hidden={mobileStage !== st.id ? '1' : '0'}
            >
              <header className="coluna-cab">
                <h2>{st.label}</h2>
                <span className="chip tab">{items.length}</span>
              </header>
              <div className="corpo-coluna">
                {items.map((lead) => (
                  <article
                    key={lead.id}
                    className={`painel painel-interativo cartao-lead ${recentLeadId === lead.id ? 'realce' : ''}`}
                    data-canal={lead.channel}
                  >
                    <div className="cartao-topo">
                      <button
                        type="button"
                        className="nome nome-com-foto cartao-abre"
                        onClick={() => setDetailLead(lead)}
                      >
                        <AvatarLead nome={lead.name} foto={lead.photoUrl} />
                        <span className="cartao-titulo">
                          <span className="cartao-nome">{lead.name}</span>
                          {lead.needsHuman === 1 && (
                            <span className="ponto-humano" aria-hidden="true" />
                          )}
                        </span>
                      </button>
                      <span className="menu-wrap">
                        <button
                          type="button"
                          className="btn btn-fantasma menu-btn"
                          aria-haspopup="menu"
                          aria-expanded={menuLeadId === lead.id}
                          aria-label={`${t(locale, 'funnel.actions')} ${lead.name}`}
                          onClick={() => setMenuLeadId(menuLeadId === lead.id ? null : lead.id)}
                        >
                          …
                        </button>
                        {menuLeadId === lead.id && (
                          <span className="menu-pop" role="menu">
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setMenuLeadId(null);
                                navigate(`/conversas?lead=${lead.id}`);
                              }}
                            >
                              {t(locale, 'funnel.openThread')}
                            </button>
                            {lead.stage !== 'cliente' && lead.stage !== 'perdida' && (
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setMenuLeadId(null);
                                  void moveLead(lead, nextStageOf(lead.stage));
                                }}
                              >
                                {t(locale, 'funnel.advance')}
                              </button>
                            )}
                            {lead.stage !== 'perdida' && (
                              <button
                                type="button"
                                role="menuitem"
                                className="danger"
                                onClick={() => {
                                  setMenuLeadId(null);
                                  void moveLead(lead, 'perdida');
                                }}
                              >
                                {t(locale, 'funnel.lost')}
                              </button>
                            )}
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="cartao-meta">
                      <span className="canal" title={channelLabel(lead.channel)}>
                        <ChannelIcon kind={lead.channel} />
                        <span>{channelLabel(lead.channel)}</span>
                      </span>
                      <span className="cartao-valor tab">
                        {formatBrl(lead.estimatedValueCents)}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="painel" style={{ padding: 32, textAlign: 'center', marginTop: 16 }}>
          <strong>{leads.length === 0 ? 'Nenhum lead no funil' : 'Nenhum lead encontrado'}</strong>
          <p style={{ color: 'var(--texto-2)' }}>
            {leads.length === 0
              ? 'Conecte um canal ou cadastre um lead para começar o funil.'
              : 'Limpe a busca ou os filtros para ver todo o funil.'}
          </p>
          <button type="button" className="btn btn-primario" onClick={() => setShowNewModal(true)}>
            + {t(locale, 'funnel.newLead')}
          </button>{' '}
          {leads.length === 0 ? (
            <button type="button" className="btn btn-contorno" onClick={() => navigate('/canais')}>
              {t(locale, 'funnel.connectChannel')}
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-contorno"
              onClick={() => {
                setQuery('');
                setOnlyHuman(false);
              }}
            >
              Limpar filtros
            </button>
          )}
        </div>
      )}

      <Modal open={showNewModal} title="Novo lead" onClose={() => setShowNewModal(false)}>
        <form onSubmit={handleCreateLead} noValidate>
          <div className="campo">
            <label htmlFor="novo-lead-nome">Nome do lead</label>
            <input
              id="novo-lead-nome"
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Ex.: Mariana Silva"
              required
            />
          </div>
          <div className="campo">
            <label>Foto do lead (opcional)</label>
            <FotoCampo
              label="Foto do lead"
              value={newPhoto}
              nome={newName}
              onChange={setNewPhoto}
            />
          </div>
          <div className="campo">
            <label htmlFor="novo-lead-canal">Canal de origem</label>
            <Seletor
              id="novo-lead-canal"
              label="Canal de origem"
              value={newChannel}
              options={[
                { value: 'whatsapp', label: 'WhatsApp' },
                { value: 'widget', label: 'Widget do site' },
                { value: 'instagram', label: 'Instagram' },
                { value: 'telegram', label: 'Telegram' },
                { value: 'voz', label: 'Voz (telefone)' },
              ]}
              onChange={setNewChannel}
            />
          </div>
          <div className="campo">
            <label htmlFor="novo-lead-valor">Valor estimado (R$)</label>
            <input
              id="novo-lead-valor"
              type="text"
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
            />
          </div>
          <div className="campo">
            <label htmlFor="novo-lead-resumo">Resumo (opcional)</label>
            <input
              id="novo-lead-resumo"
              type="text"
              value={newSummary}
              onChange={(e) => setNewSummary(e.target.value)}
              placeholder="O que o lead procura?"
            />
          </div>
          {formError && (
            <div className="erro-campo" role="alert">
              {formError}
            </div>
          )}
          <div className="dialog-acoes">
            <button
              type="button"
              className="btn btn-fantasma"
              onClick={() => setShowNewModal(false)}
            >
              Cancelar
            </button>
            <button type="submit" className="btn btn-primario">
              Adicionar lead
            </button>
          </div>
        </form>
      </Modal>

      {detailLead && (
        <div
          className="drawer-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetailLead(null);
          }}
        >
          <aside className="drawer" role="dialog" aria-modal="true" aria-label={detailLead.name}>
            <div className="drawer-head">
              <span className="nome nome-com-foto">
                <AvatarLead nome={detailLead.name} foto={detailLead.photoUrl} />
                <strong>{detailLead.name}</strong>
              </span>
              <button
                type="button"
                className="btn btn-fantasma"
                aria-label="×"
                onClick={() => setDetailLead(null)}
              >
                ×
              </button>
            </div>
            {detailLead.needsHuman === 1 && <Selo tom="aguardando">Passou para o time</Selo>}
            <dl className="drawer-fatos">
              <div>
                <dt>Canal</dt>
                <dd>
                  <ChannelIcon kind={detailLead.channel} /> {channelLabel(detailLead.channel)}
                </dd>
              </div>
              <div>
                <dt>Valor estimado</dt>
                <dd className="tab">{formatBrl(detailLead.estimatedValueCents)}</dd>
              </div>
              <div>
                <dt>Contato</dt>
                <dd>{detailLead.contact || '—'}</dd>
              </div>
              <div>
                <dt>Etapa</dt>
                <dd>{STAGES.find((st) => st.id === detailLead.stage)?.label}</dd>
              </div>
            </dl>
            {detailLead.summary && <p className="resumo">{detailLead.summary}</p>}
            <div className="dialog-acoes">
              {detailLead.stage !== 'perdida' && (
                <button
                  type="button"
                  className="btn btn-fantasma"
                  onClick={() => void moveLead(detailLead, 'perdida')}
                >
                  {t(locale, 'funnel.lost')}
                </button>
              )}
              {detailLead.stage !== 'cliente' && detailLead.stage !== 'perdida' && (
                <button
                  type="button"
                  className="btn btn-contorno"
                  onClick={() => void moveLead(detailLead, nextStageOf(detailLead.stage))}
                >
                  {t(locale, 'funnel.advance')}
                </button>
              )}
              <button
                type="button"
                className="btn btn-primario"
                onClick={() => navigate(`/conversas?lead=${detailLead.id}`)}
              >
                {t(locale, 'funnel.openThread')}
              </button>
            </div>
          </aside>
        </div>
      )}

      {toast && (
        <Toast
          text={toast.text}
          actionLabel={toast.label}
          onAction={toast.run}
          onClose={() => setToast(null)}
        />
      )}

      <Modal
        open={Boolean(pendingLostLead)}
        title="Mover para Perdida?"
        onClose={() => setPendingLostLead(null)}
      >
        <p>
          <strong>{pendingLostLead?.name}</strong> sai do fluxo ativo de vendas. O histórico
          continua guardado e pode ser reaberto quando quiser.
        </p>
        <div className="dialog-acoes">
          <button
            type="button"
            className="btn btn-fantasma"
            onClick={() => setPendingLostLead(null)}
          >
            Manter no funil
          </button>
          <button
            type="button"
            className="btn btn-perigo"
            onClick={() => {
              if (pendingLostLead) {
                void applyStageMove(pendingLostLead.id, 'perdida', pendingLostLead.stage);
                setPendingLostLead(null);
              }
            }}
          >
            Mover para Perdida
          </button>
        </div>
      </Modal>
    </div>
  );
}
