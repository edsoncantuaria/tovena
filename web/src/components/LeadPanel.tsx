import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { CalendarPlus, CircleCheck, MessageCircle, Pencil, Phone, Undo2, X } from 'lucide-react';
import { AvatarLead } from './Controles.js';
import { ChannelIcon } from './Icons.js';
import { Selo } from './Selo.js';
import { AppointmentModal, type LeadOption } from './AppointmentModal.js';
import { AppointmentRow } from './AppointmentRow.js';
import { LostReasonModal } from './LostReasonModal.js';
import { LeadModal } from './LeadModal.js';
import type { Notify } from './Avisos.js';
import { exibirContato, linksTelefone } from '../lib/mascaras.js';
import { useOcupado } from '../lib/useOcupado.js';
import { listAppointments, type AppointmentItem } from '../lib/appointments.js';
import { channelLabel, formatBrl } from '../lib/format.js';
import { fetchLead, nextStep, patchLead, type LeadItem, type Stage } from '../lib/leads.js';
import { useLocale, useT } from '../i18n/messages.js';

interface Props {
  lead: LeadItem;
  onChange: (lead: LeadItem) => void;
  notify: Notify;
  onOpenThread?: () => void;
  onClose?: () => void;
}

/** Contexto do lead sob demanda: dados, agenda e próximos passos. Usado na gaveta do funil e na conversa. */
export function LeadPanel({ lead, onChange, notify, onOpenThread, onClose }: Props): ReactNode {
  const t = useT();
  const locale = useLocale();
  const [appointments, setAppointments] = useState<AppointmentItem[]>([]);
  const [scheduling, setScheduling] = useState(false);
  const [asking, setAsking] = useState(false);
  const [editing, setEditing] = useState(false);
  const [ocupado, executar] = useOcupado();
  const links = linksTelefone(lead.contact);

  const reload = useCallback(
    () =>
      listAppointments(`?leadId=${lead.id}`)
        .then(setAppointments)
        .catch(() => undefined),
    [lead.id],
  );
  useEffect(() => {
    void reload();
  }, [reload, lead.stage]);

  /** A etapa pode mudar no servidor ao marcar, cancelar ou concluir um horário. */
  const refresh = useCallback(async () => {
    await reload();
    onChange(await fetchLead(lead.id));
  }, [reload, onChange, lead.id]);

  async function move(stage: Stage, reason?: string): Promise<void> {
    const before = lead.stage;
    try {
      const updated = await patchLead(lead.id, { stage, lostReason: reason });
      onChange(updated);
      const message =
        stage === 'perdida'
          ? t('lead.recordedLost', { name: lead.name })
          : stage === 'cliente'
            ? t('lead.won', { name: lead.name })
            : before === 'perdida'
              ? t('lead.resumed', { name: lead.name })
              : `${t('funnel.moved')}: ${lead.name}`;
      notify(message, t('funnel.undo'), () => {
        void patchLead(lead.id, { stage: before }).then(onChange);
      });
    } catch (err) {
      notify(
        err instanceof Error ? err.message : t('lead.moveFailed'),
        undefined,
        undefined,
        'erro',
      );
    }
  }

  const step = nextStep(lead.stage);
  const options: LeadOption[] = [{ id: lead.id, name: lead.name }];
  const open = appointments.filter((a) => a.status === 'confirmed');
  const past = appointments.filter((a) => a.status !== 'confirmed');

  return (
    <div className="lead-painel">
      <div className="drawer-head">
        <span className="nome nome-com-foto">
          <AvatarLead nome={lead.name} foto={lead.photoUrl} />
          <strong>{lead.name}</strong>
        </span>
        {onClose && (
          <button
            type="button"
            className="btn btn-fantasma"
            aria-label={t('lead.closePanel')}
            onClick={onClose}
          >
            <X size={16} aria-hidden="true" />
          </button>
        )}
      </div>
      {lead.needsHuman === 1 && <Selo tom="aguardando">{t('lead.handedOff')}</Selo>}
      <dl className="drawer-fatos">
        <div>
          <dt>{t('lead.channel')}</dt>
          <dd>
            <ChannelIcon kind={lead.channel} /> {channelLabel(lead.channel, locale)}
          </dd>
        </div>
        <div>
          <dt>{t('lead.value')}</dt>
          <dd className="tab">{formatBrl(lead.estimatedValueCents)}</dd>
        </div>
        <div>
          <dt>{t('lead.contact')}</dt>
          <dd className="tab">{exibirContato(lead.contact) || '—'}</dd>
        </div>
        <div>
          <dt>{t('lead.stage')}</dt>
          <dd>{t(`stage.${lead.stage}`)}</dd>
        </div>
        {lead.origin && (
          <div>
            <dt>{t('lead.origin')}</dt>
            <dd>{channelLabel(lead.origin, locale)}</dd>
          </div>
        )}
        {lead.externalRef && (
          <div>
            <dt>{t('lead.externalRef')}</dt>
            <dd className="mono">{lead.externalRef}</dd>
          </div>
        )}
        {lead.correlationId && (
          <div>
            <dt>{t('lead.correlationId')}</dt>
            <dd className="mono">{lead.correlationId}</dd>
          </div>
        )}
        {lead.stage === 'perdida' && lead.lostReason && (
          <div>
            <dt>{t('lead.lostReason')}</dt>
            <dd>{lead.lostReason}</dd>
          </div>
        )}
      </dl>
      {lead.summary && <p className="resumo">{lead.summary}</p>}

      <div className="lead-atalhos">
        <button type="button" className="btn btn-contorno" onClick={() => setEditing(true)}>
          <Pencil size={14} aria-hidden="true" /> {t('lead.edit')}
        </button>
        {links && (
          <>
            <a className="btn btn-contorno" href={links.tel}>
              <Phone size={14} aria-hidden="true" /> {t('lead.call')}
            </a>
            <a className="btn btn-contorno" href={links.whatsapp} target="_blank" rel="noreferrer">
              <MessageCircle size={14} aria-hidden="true" /> {t('lead.whatsapp')}
            </a>
          </>
        )}
      </div>

      <section className="lead-agenda" aria-label={t('agenda.upcomingForLead')}>
        <h3>{t('agenda.upcomingForLead')}</h3>
        {open.length === 0 && <p className="ajuda">{t('agenda.noneForLead')}</p>}
        {[...open, ...past].map((item) => (
          <AppointmentRow
            key={item.id}
            item={item}
            compact
            leads={options}
            notify={notify}
            onChanged={() => void refresh()}
          />
        ))}
      </section>

      <div className="dialog-acoes lead-acoes">
        {lead.stage === 'perdida' ? (
          <button
            type="button"
            className="btn btn-contorno"
            disabled={Boolean(ocupado)}
            onClick={() => executar('etapa', () => move('em-conversa'))}
          >
            <Undo2 size={15} aria-hidden="true" /> {t('funnel.resume')}
          </button>
        ) : (
          <button type="button" className="btn btn-fantasma" onClick={() => setAsking(true)}>
            {t('funnel.lost')}
          </button>
        )}
        {lead.stage !== 'perdida' && (
          <button type="button" className="btn btn-contorno" onClick={() => setScheduling(true)}>
            <CalendarPlus size={15} aria-hidden="true" /> {t('lead.schedule')}
          </button>
        )}
        {step?.kind === 'stage' && (
          <button
            type="button"
            className="btn btn-contorno"
            disabled={Boolean(ocupado)}
            onClick={() => executar('etapa', () => move(step.stage))}
          >
            {step.stage === 'cliente' ? (
              <>
                <CircleCheck size={15} aria-hidden="true" /> {t('funnel.won')}
              </>
            ) : (
              t('funnel.advance')
            )}
          </button>
        )}
        {onOpenThread && (
          <button type="button" className="btn btn-primario" onClick={onOpenThread}>
            {t('funnel.openThread')}
          </button>
        )}
      </div>

      <AppointmentModal
        open={scheduling}
        leads={options}
        leadId={lead.id}
        onClose={() => setScheduling(false)}
        onDone={(apt) => {
          setScheduling(false);
          void refresh();
          notify(t('agenda.booked', { when: apt.startsAt.slice(0, 16).replace('T', ' ') }));
        }}
      />
      <LeadModal
        open={editing}
        lead={lead}
        onClose={() => setEditing(false)}
        onSaved={(updated) => {
          setEditing(false);
          onChange(updated);
        }}
      />
      <LostReasonModal
        leadName={asking ? lead.name : null}
        onCancel={() => setAsking(false)}
        onConfirm={(reason) => {
          setAsking(false);
          void move('perdida', reason);
        }}
      />
    </div>
  );
}
