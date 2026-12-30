import { useState, type ReactNode } from 'react';
import { Download, Ellipsis, Plus, X } from 'lucide-react';
import { AppointmentModal } from '../components/AppointmentModal.js';
import { useAviso } from '../components/Avisos.js';
import { Seletor } from '../components/Controles.js';
import { Carregando, EstadoErro } from '../components/Estados.js';
import { Gaveta } from '../components/Gaveta.js';
import { SearchIcon } from '../components/Icons.js';
import { LeadModal } from '../components/LeadModal.js';
import { LeadPanel } from '../components/LeadPanel.js';
import { LostReasonModal } from '../components/LostReasonModal.js';
import { Menu } from '../components/Menu.js';
import { PrimeirosPassos } from '../components/PrimeirosPassos.js';
import { ReportModal } from '../components/ReportModal.js';
import { useShellCta } from '../components/ShellCta.js';
import { StageScroller } from '../components/StageScroller.js';
import { apiFetch } from '../lib/api.js';
import { channelLabel, formatBrl } from '../lib/format.js';
import { CHANNELS, nextStep, patchLead, STAGES, type LeadItem, type Stage } from '../lib/leads.js';
import { useRecurso } from '../lib/recurso.js';
import { useOcupado } from '../lib/useOcupado.js';
import { useLocale, useT } from '../i18n/messages.js';
import { LeadCard } from './funnel/LeadCard.js';

export type { LeadItem } from '../lib/leads.js';

export function FunnelPage({ navigate }: { navigate: (path: string) => void }): ReactNode {
  const t = useT();
  const locale = useLocale();
  const notify = useAviso();
  const recurso = useRecurso(
    (signal) => apiFetch<{ leads: LeadItem[] }>('/api/leads', { signal }),
    [],
  );
  const leads = recurso.dados?.leads ?? [];
  const loaded = recurso.dados !== null;
  const [, executar] = useOcupado();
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

  useShellCta({ label: t('funnel.newLead'), onClick: () => setShowNewModal(true) });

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
    recurso.alterar((d) => ({ leads: d.leads.map((l) => (l.id === lead.id ? lead : l)) }));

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
      notify(
        err instanceof Error ? err.message : t('lead.moveFailed'),
        undefined,
        undefined,
        'erro',
      );
    }
  }

  const move = (lead: LeadItem, stage: Stage, reason?: string) =>
    executar(lead.id, () => moveLead(lead, stage, reason));

  function advance(lead: LeadItem): void {
    const step = nextStep(lead.stage);
    if (step?.kind === 'stage') move(lead, step.stage);
    if (step?.kind === 'schedule') setScheduleLead(lead);
  }

  function created(lead: LeadItem): void {
    recurso.alterar((d) => ({ leads: [lead, ...d.leads] }));
    setShowNewModal(false);
    setRecentLeadId(lead.id);
    setMobileStage('nova');
    notify(`${t('funnel.created')}: ${lead.name}`, t('funnel.openThread'), () =>
      navigate(`/conversas?lead=${lead.id}`),
    );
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
        <Menu
          rotulo={t('funnel.toolsMenu')}
          classeBotao="btn btn-contorno menu-btn"
          botao={<Ellipsis size={18} aria-hidden="true" />}
        >
          {(fechar) => (
            <>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  fechar();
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
            </>
          )}
        </Menu>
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
          {humanCount > 0 && (
            <>
              <span className="ponto-pendente" aria-hidden="true" />
              <span className="invisivel">{t('funnel.humanPending')}</span>
            </>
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

      {recurso.erro && (
        <EstadoErro texto={recurso.erro} onTentar={() => void recurso.recarregar()} />
      )}
      {recurso.carregando && !loaded && <Carregando />}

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
              {t(`stage.${st}`)} ({formatBrl(sum)})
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
                {items.map((lead) => (
                  <LeadCard
                    key={lead.id}
                    lead={lead}
                    recent={recentLeadId === lead.id}
                    onOpen={() => setDetailId(lead.id)}
                    onThread={() => navigate(`/conversas?lead=${lead.id}`)}
                    onAdvance={() => advance(lead)}
                    onResume={() => move(lead, 'em-conversa')}
                    onLost={() => setLostLead(lead)}
                  />
                ))}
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

      <LeadModal open={showNewModal} onClose={() => setShowNewModal(false)} onSaved={created} />

      {detail && (
        <Gaveta title={detail.name} onClose={() => setDetailId(null)}>
          <LeadPanel
            lead={detail}
            onChange={replaceLead}
            notify={notify}
            onClose={() => setDetailId(null)}
            onOpenThread={() => navigate(`/conversas?lead=${detail.id}`)}
          />
        </Gaveta>
      )}

      <LostReasonModal
        leadName={lostLead?.name ?? null}
        onCancel={() => setLostLead(null)}
        onConfirm={(reason) => {
          if (lostLead) move(lostLead, 'perdida', reason);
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
          void recurso.recarregar();
        }}
      />
      <ReportModal open={showReport} onClose={() => setShowReport(false)} />
    </div>
  );
}
