import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Download, Ellipsis, Plus, X } from 'lucide-react';
import { AvatarLead, FotoCampo, Seletor } from '../components/Controles.js';
import { ChannelIcon, SearchIcon } from '../components/Icons.js';
import { LeadPanel } from '../components/LeadPanel.js';
import { LostReasonModal } from '../components/LostReasonModal.js';
import { Modal } from '../components/Modal.js';
import { PrimeirosPassos } from '../components/PrimeirosPassos.js';
import { ReportModal } from '../components/ReportModal.js';
import { Selo } from '../components/Selo.js';
import { useShellCta } from '../components/ShellCta.js';
import { StageScroller } from '../components/StageScroller.js';
import { AppointmentModal } from '../components/AppointmentModal.js';
import { useToast } from '../components/useToast.js';
import { apiFetch } from '../lib/api.js';
import { channelLabel, formatBrl } from '../lib/format.js';
import { CHANNELS, nextStep, patchLead, STAGES, type LeadItem, type Stage } from '../lib/leads.js';
import { useLocale, useT } from '../i18n/messages.js';

export type { LeadItem } from '../lib/leads.js';

export function FunnelPage({ navigate }: { navigate: (path: string) => void }): ReactNode {
  const t = useT();
  const locale = useLocale();
  const { notify, toast } = useToast();
  const [leads, setLeads] = useState<LeadItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [query, setQuery] = useState('');
  const [channel, setChannel] = useState('');
  const [onlyHuman, setOnlyHuman] = useState(false);
  const [mobileStage, setMobileStage] = useState<Stage>('nova');
  const [recentLeadId, setRecentLeadId] = useState<string | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [lostLead, setLostLead] = useState<LeadItem | null>(null);
  const [scheduleLead, setScheduleLead] = useState<LeadItem | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [menuLeadId, setMenuLeadId] = useState<string | null>(null);
  const [toolsOpen, setToolsOpen] = useState(false);

  const [newName, setNewName] = useState('');
  const [newChannel, setNewChannel] = useState('whatsapp');
  const [newSummary, setNewSummary] = useState('');
  const [newValue, setNewValue] = useState('420');
  const [newPhoto, setNewPhoto] = useState('');
  const [formError, setFormError] = useState('');

  useShellCta({ label: t('funnel.newLead'), onClick: () => setShowNewModal(true) });

  async function loadLeads(): Promise<void> {
    const res = await apiFetch<{ leads: LeadItem[] }>('/api/leads');
    setLeads(res.leads);
    setLoaded(true);
  }
  useEffect(() => {
    void loadLeads();
  }, []);

  useEffect(() => {
    if (!menuLeadId && !toolsOpen) return;
    const close = () => {
      setMenuLeadId(null);
      setToolsOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    const onClick = (e: MouseEvent) => {
      if (!(e.target instanceof Element) || !e.target.closest('.menu-wrap')) close();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onClick);
    };
  }, [menuLeadId, toolsOpen]);

  const humanCount = leads.filter((l) => l.needsHuman === 1).length;
  const term = query.trim().toLowerCase();
  const filtered = leads.filter(
    (l) =>
      (!onlyHuman || l.needsHuman === 1) &&
      (!channel || l.channel === channel) &&
      (!term ||
        l.name.toLowerCase().includes(term) ||
        channelLabel(l.channel, locale).toLowerCase().includes(term) ||
        l.summary.toLowerCase().includes(term)),
  );
  const detail = leads.find((l) => l.id === detailId) ?? null;
  const replaceLead = (lead: LeadItem) =>
    setLeads((prev) => prev.map((l) => (l.id === lead.id ? lead : l)));

  async function moveLead(lead: LeadItem, stage: Stage, reason?: string): Promise<void> {
    try {
      const updated = await patchLead(lead.id, { stage, lostReason: reason });
      replaceLead(updated);
      setRecentLeadId(lead.id);
      window.setTimeout(() => setRecentLeadId((c) => (c === lead.id ? null : c)), 500);
      notify(
        stage === 'perdida'
          ? t('lead.recordedLost', { name: lead.name })
          : lead.stage === 'perdida'
            ? t('lead.resumed', { name: lead.name })
            : `${t('funnel.moved')}: ${lead.name}`,
        t('funnel.undo'),
        () => void patchLead(lead.id, { stage: lead.stage }).then(replaceLead),
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : t('lead.moveFailed'));
    }
  }

  function advance(lead: LeadItem): void {
    const step = nextStep(lead.stage);
    if (step?.kind === 'stage') void moveLead(lead, step.stage);
    if (step?.kind === 'schedule') setScheduleLead(lead);
  }

  async function handleCreateLead(e: FormEvent): Promise<void> {
    e.preventDefault();
    setFormError('');
    if (newName.trim().length < 2) {
      setFormError(t('funnel.errName'));
      return;
    }
    const cents = Math.max(0, Math.round(Number(newValue.replace(',', '.')) * 100) || 0);
    try {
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
      notify(`${t('funnel.created')}: ${res.lead.name}`, t('funnel.openThread'), () =>
        navigate(`/conversas?lead=${res.lead.id}`),
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : t('common.serverError'));
    }
  }

  const chips: Array<{ id: string; label: string; clear: () => void }> = [
    ...(channel
      ? [{ id: 'canal', label: channelLabel(channel, locale), clear: () => setChannel('') }]
      : []),
    ...(onlyHuman
      ? [{ id: 'humano', label: t('funnel.needsHuman'), clear: () => setOnlyHuman(false) }]
      : []),
  ];
  const clearAll = () => {
    setQuery('');
    setChannel('');
    setOnlyHuman(false);
  };

  return (
    <div>
      <div className="cabeca-pagina">
        <h1>{t('funnel.title')}</h1>
        <span className="menu-wrap">
          <button
            type="button"
            className="btn btn-fantasma menu-btn"
            aria-haspopup="menu"
            aria-expanded={toolsOpen}
            aria-label={t('funnel.toolsMenu')}
            onClick={() => setToolsOpen((v) => !v)}
          >
            <Ellipsis size={18} aria-hidden="true" />
          </button>
          {toolsOpen && (
            <span className="menu-pop menu-pop-direita" role="menu">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setToolsOpen(false);
                  setShowReport(true);
                }}
              >
                {t('funnel.report')}
              </button>
              <a role="menuitem" href="/api/export/leads.csv" download>
                <Download size={14} aria-hidden="true" /> {t('funnel.exportLeads')}
              </a>
              <a role="menuitem" href="/api/export/conversations.csv" download>
                <Download size={14} aria-hidden="true" /> {t('funnel.exportConversations')}
              </a>
            </span>
          )}
        </span>
      </div>

      <div className="funil-topo">
        <span className="busca">
          <SearchIcon />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('funnel.search')}
            aria-label={t('funnel.search')}
          />
          {query && (
            <button
              type="button"
              className="limpa"
              onClick={() => setQuery('')}
              aria-label={t('funnel.clearSearch')}
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </span>
        <Seletor
          label={t('funnel.channelFilter')}
          value={channel}
          options={[
            { value: '', label: t('funnel.allChannels') },
            ...CHANNELS.map((c) => ({ value: c, label: channelLabel(c, locale) })),
          ]}
          onChange={setChannel}
        />
        <button
          type="button"
          className={`filtro-humano ${onlyHuman ? 'ativo' : ''}`}
          aria-pressed={onlyHuman}
          onClick={() => setOnlyHuman((v) => !v)}
        >
          <span>{t('funnel.needsHuman')}</span>
          {humanCount > 0 ? (
            <Selo tom="aguardando">{humanCount}</Selo>
          ) : (
            <span className="chip">{humanCount}</span>
          )}
        </button>
        <span className="funil-contagem tab">
          {filtered.length} {t('funnel.leadsCount')}
        </span>
      </div>

      {chips.length > 0 && (
        <ul className="chips-ativos" aria-label={t('funnel.chipsLabel')}>
          {chips.map((chip) => (
            <li key={chip.id}>
              <button
                type="button"
                className="chip-botao ativo"
                aria-label={t('funnel.removeFilter', { name: chip.label })}
                onClick={chip.clear}
              >
                {chip.label} <X size={12} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <StageScroller label={t('funnel.stages')}>
        {STAGES.map((st) => {
          const items = filtered.filter((l) => l.stage === st);
          const sum = items.reduce((acc, l) => acc + l.estimatedValueCents, 0);
          return (
            <button
              key={st}
              type="button"
              className={mobileStage === st ? 'ativa' : ''}
              aria-pressed={mobileStage === st}
              onClick={() => setMobileStage(st)}
            >
              {t(`stage.${st}`)} · {items.length} ({formatBrl(sum)})
            </button>
          );
        })}
      </StageScroller>

      <div className="funil">
        {STAGES.map((st) => {
          const items = filtered.filter((l) => l.stage === st);
          return (
            <section
              key={st}
              className="coluna"
              data-stage={st}
              aria-label={t(`stage.${st}`)}
              data-mobile-hidden={mobileStage !== st ? '1' : '0'}
            >
              <header className="coluna-cab">
                <h2>{t(`stage.${st}`)}</h2>
                <span className="chip tab">{items.length}</span>
              </header>
              <div className="corpo-coluna">
                {items.map((lead) => {
                  const step = nextStep(lead.stage);
                  return (
                    <article
                      key={lead.id}
                      className={`painel painel-interativo cartao-lead ${recentLeadId === lead.id ? 'realce' : ''}`}
                      data-canal={lead.channel}
                    >
                      <div className="cartao-topo">
                        <button
                          type="button"
                          className="nome nome-com-foto cartao-abre"
                          onClick={() => setDetailId(lead.id)}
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
                            aria-label={`${t('funnel.actions')} ${lead.name}`}
                            onClick={() => setMenuLeadId(menuLeadId === lead.id ? null : lead.id)}
                          >
                            <Ellipsis size={18} aria-hidden="true" />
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
                                {t('funnel.openThread')}
                              </button>
                              {step && (
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setMenuLeadId(null);
                                    advance(lead);
                                  }}
                                >
                                  {step.kind === 'schedule'
                                    ? t('lead.schedule')
                                    : step.stage === 'cliente'
                                      ? t('funnel.won')
                                      : t('funnel.advance')}
                                </button>
                              )}
                              {lead.stage === 'perdida' ? (
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setMenuLeadId(null);
                                    void moveLead(lead, 'em-conversa');
                                  }}
                                >
                                  {t('funnel.resume')}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  role="menuitem"
                                  className="danger"
                                  onClick={() => {
                                    setMenuLeadId(null);
                                    setLostLead(lead);
                                  }}
                                >
                                  {t('funnel.lost')}
                                </button>
                              )}
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="cartao-meta">
                        <span className="canal" title={channelLabel(lead.channel, locale)}>
                          <ChannelIcon kind={lead.channel} />
                          <span>{channelLabel(lead.channel, locale)}</span>
                        </span>
                        <span className="cartao-valor tab">
                          {formatBrl(lead.estimatedValueCents)}
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {loaded && leads.length === 0 && (
        <PrimeirosPassos
          navigate={navigate}
          hasLeads={false}
          onNewLead={() => setShowNewModal(true)}
        />
      )}
      {loaded && filtered.length === 0 && leads.length > 0 && (
        <div className="vazio-guiado">
          <strong>{leads.length === 0 ? t('funnel.emptyTitle') : t('funnel.noMatchTitle')}</strong>
          <p>{leads.length === 0 ? t('funnel.emptyBody') : t('funnel.noMatchBody')}</p>
          <div className="dialog-acoes">
            {leads.length === 0 ? (
              <>
                <button
                  type="button"
                  className="btn btn-primario"
                  onClick={() => setShowNewModal(true)}
                >
                  <Plus size={16} aria-hidden="true" /> {t('funnel.newLead')}
                </button>
                <button
                  type="button"
                  className="btn btn-contorno"
                  onClick={() => navigate('/canais')}
                >
                  {t('funnel.connectChannel')}
                </button>
              </>
            ) : (
              <button type="button" className="btn btn-primario" onClick={clearAll}>
                {t('funnel.clearFilters')}
              </button>
            )}
          </div>
        </div>
      )}

      <Modal
        open={showNewModal}
        title={t('funnel.modalNew')}
        onClose={() => setShowNewModal(false)}
      >
        <form onSubmit={(e) => void handleCreateLead(e)} noValidate>
          <div className="campo">
            <label htmlFor="novo-lead-nome">{t('funnel.fieldName')}</label>
            <input
              id="novo-lead-nome"
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={t('funnel.fieldNamePh')}
              required
            />
          </div>
          <div className="campo">
            <label>{t('funnel.fieldPhoto')}</label>
            <FotoCampo
              label={t('funnel.fieldPhotoLabel')}
              value={newPhoto}
              nome={newName}
              onChange={setNewPhoto}
            />
          </div>
          <div className="campo">
            <label htmlFor="novo-lead-canal">{t('funnel.fieldChannel')}</label>
            <Seletor
              id="novo-lead-canal"
              label={t('funnel.fieldChannel')}
              value={newChannel}
              options={[
                { value: 'whatsapp', label: t('channel.whatsapp') },
                { value: 'widget', label: t('channel.widgetFull') },
                { value: 'instagram', label: t('channel.instagram') },
                { value: 'telegram', label: t('channel.telegram') },
                { value: 'voz', label: t('channel.vozFull') },
              ]}
              onChange={setNewChannel}
            />
          </div>
          <div className="campo">
            <label htmlFor="novo-lead-valor">{t('funnel.fieldValue')}</label>
            <input
              id="novo-lead-valor"
              type="text"
              inputMode="decimal"
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
            />
          </div>
          <div className="campo">
            <label htmlFor="novo-lead-resumo">{t('funnel.fieldSummary')}</label>
            <input
              id="novo-lead-resumo"
              type="text"
              value={newSummary}
              onChange={(e) => setNewSummary(e.target.value)}
              placeholder={t('funnel.fieldSummaryPh')}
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
              {t('common.cancel')}
            </button>
            <button type="submit" className="btn btn-primario">
              {t('funnel.submitNew')}
            </button>
          </div>
        </form>
      </Modal>

      {detail && (
        <div
          className="drawer-backdrop"
          onClick={(e) => e.target === e.currentTarget && setDetailId(null)}
        >
          <aside className="drawer" role="dialog" aria-modal="true" aria-label={detail.name}>
            <LeadPanel
              lead={detail}
              onChange={replaceLead}
              notify={notify}
              onClose={() => setDetailId(null)}
              onOpenThread={() => navigate(`/conversas?lead=${detail.id}`)}
            />
          </aside>
        </div>
      )}

      <LostReasonModal
        leadName={lostLead?.name ?? null}
        onCancel={() => setLostLead(null)}
        onConfirm={(reason) => {
          if (lostLead) void moveLead(lostLead, 'perdida', reason);
          setLostLead(null);
        }}
      />
      <AppointmentModal
        open={Boolean(scheduleLead)}
        leads={leads.map((l) => ({ id: l.id, name: l.name }))}
        leadId={scheduleLead?.id}
        onClose={() => setScheduleLead(null)}
        onDone={(apt) => {
          setScheduleLead(null);
          notify(
            t('agenda.booked', { when: apt.startsAt.slice(0, 16).replace('T', ' ') }),
            t('funnel.openThread'),
            () => navigate(`/conversas?lead=${apt.leadId}`),
          );
          void loadLeads();
        }}
      />
      <ReportModal open={showReport} onClose={() => setShowReport(false)} />
      {toast}
    </div>
  );
}
