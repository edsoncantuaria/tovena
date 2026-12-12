import { channelLabel } from '../lib/format.js';
import { Selo } from '../components/Selo.js';
import { StageScroller } from '../components/StageScroller.js';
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
    await applyStageMove(lead.id, nextStage);
  }

  async function applyStageMove(leadId: string, nextStage: LeadItem['stage']): Promise<void> {
    const res = await apiFetch<{ lead: LeadItem }>(`/api/leads/${leadId}`, {
      method: 'PATCH',
      body: JSON.stringify({ stage: nextStage }),
    });
    setLeads((prev) => prev.map((l) => (l.id === leadId ? res.lead : l)));
    setRecentLeadId(leadId);
    setTimeout(() => setRecentLeadId((curr) => (curr === leadId ? null : curr)), 500);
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
            <Selo tom="falha">{humanCount}</Selo>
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

      <StageScroller label="Etapas do funil">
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
          const totalCents = items.reduce((acc, l) => acc + l.estimatedValueCents, 0);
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
                <div>
                  <h2>{st.label}</h2>
                  <span className="valor-coluna tab">{formatBrl(totalCents)}</span>
                </div>
                <span className="chip tab">{items.length}</span>
              </header>
              <div className="corpo-coluna">
                {items.map((lead) => (
                  <article
                    key={lead.id}
                    className={`painel painel-interativo cartao-lead ${recentLeadId === lead.id ? 'realce' : ''}`}
                    data-canal={lead.channel}
                  >
                    <div className="nome nome-com-foto">
                      <AvatarLead nome={lead.name} foto={lead.photoUrl} />
                      <span>{lead.name}</span>
                    </div>
                    <div className="linha2">
                      <span className="canal">
                        <ChannelIcon kind={lead.channel} />
                        {channelLabel(lead.channel)}
                      </span>
                      {lead.estimatedValueCents > 0 && (
                        <span className="tab" style={{ fontSize: 'var(--micro)', fontWeight: 700 }}>
                          {formatBrl(lead.estimatedValueCents)}
                        </span>
                      )}
                    </div>
                    {lead.needsHuman === 1 && (
                      <div style={{ marginTop: 6 }}>
                        <Selo tom="falha">Passou para o time</Selo>
                      </div>
                    )}
                    {lead.summary && <p className="resumo">{lead.summary}</p>}
                    <div className="pe">
                      <button
                        type="button"
                        className="btn btn-fantasma"
                        onClick={() => navigate(`/conversas?lead=${lead.id}`)}
                      >
                        Abrir fio
                      </button>
                      {lead.stage !== 'cliente' && lead.stage !== 'perdida' && (
                        <button
                          type="button"
                          className="btn btn-contorno"
                          onClick={() => void moveLead(lead, nextStageOf(lead.stage))}
                        >
                          Avançar →
                        </button>
                      )}
                      {lead.stage !== 'perdida' && (
                        <button
                          type="button"
                          className="btn btn-fantasma pe-perdida"
                          onClick={() => void moveLead(lead, 'perdida')}
                        >
                          Perdida
                        </button>
                      )}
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
          <strong>Nenhum lead encontrado</strong>
          <p style={{ color: 'var(--texto-2)' }}>
            Limpe a busca ou os filtros para ver todo o funil.
          </p>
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
                void applyStageMove(pendingLostLead.id, 'perdida');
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
