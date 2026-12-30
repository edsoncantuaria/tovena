import { useState, type ReactNode } from 'react';
import { Ellipsis } from 'lucide-react';
import { Modal } from './Modal.js';
import { Menu } from './Menu.js';
import { Selo } from './Selo.js';
import { AppointmentModal, type LeadOption } from './AppointmentModal.js';
import { ChannelIcon } from './Icons.js';
import type { Notify } from './Avisos.js';
import { closeAppointment, type AppointmentItem } from '../lib/appointments.js';
import { formatSlot } from '../lib/format.js';
import { patchLead } from '../lib/leads.js';
import { useLocale, useT } from '../i18n/messages.js';

interface Props {
  item: AppointmentItem;
  leads: LeadOption[];
  notify: Notify;
  onChanged: () => void;
  onOpenThread?: () => void;
  compact?: boolean;
}

export function AppointmentRow({
  item,
  leads,
  notify,
  onChanged,
  onOpenThread,
  compact,
}: Props): ReactNode {
  const t = useT();
  const locale = useLocale();
  const [moving, setMoving] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const when = formatSlot(item.startsAt, locale);
  const confirmed = item.status === 'confirmed';

  async function run(action: 'cancel' | 'complete'): Promise<void> {
    try {
      await closeAppointment(item.id, action);
      if (action === 'complete') {
        notify(t('agenda.completed'), t('agenda.markCustomer'), () => {
          void patchLead(item.leadId, { stage: 'cliente' }).then(onChanged);
        });
      } else {
        notify(t('agenda.cancelled'));
      }
      onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : t('common.serverError'));
    }
  }

  return (
    <div
      className={`lista-linha agenda-linha${compact ? ' compacta' : ''}`}
      data-status={item.status}
    >
      <span className="agenda-hora tab">{when}</span>
      <span className="cresce">
        <strong>{item.title}</strong>
        {!compact && (
          <span className="agenda-lead">
            <ChannelIcon kind={item.leadChannel} /> {item.leadName}
          </span>
        )}
      </span>
      {!confirmed && (
        <Selo tom={item.status === 'done' ? 'ok' : 'falha'}>
          {t(`agenda.status.${item.status}`)}
        </Selo>
      )}
      {confirmed && (
        <Menu
          rotulo={`${t('agenda.actions')}: ${item.title}`}
          classeBotao="btn btn-fantasma menu-btn"
          botao={<Ellipsis size={18} aria-hidden="true" />}
        >
          {(fechar) => {
            const agir = (acao: () => void) => () => {
              fechar();
              acao();
            };
            return (
              <>
                {onOpenThread && (
                  <button type="button" role="menuitem" onClick={agir(onOpenThread)}>
                    {t('agenda.openThread')}
                  </button>
                )}
                <button type="button" role="menuitem" onClick={agir(() => setMoving(true))}>
                  {t('agenda.reschedule')}
                </button>
                <button type="button" role="menuitem" onClick={agir(() => void run('complete'))}>
                  {t('agenda.complete')}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="danger"
                  onClick={agir(() => setCancelling(true))}
                >
                  {t('agenda.cancel')}
                </button>
              </>
            );
          }}
        </Menu>
      )}
      <AppointmentModal
        open={moving}
        leads={leads}
        editing={item}
        onClose={() => setMoving(false)}
        onDone={(apt) => {
          setMoving(false);
          notify(t('agenda.moved', { when: formatSlot(apt.startsAt, locale) }));
          onChanged();
        }}
      />
      <Modal open={cancelling} title={t('agenda.cancelTitle')} onClose={() => setCancelling(false)}>
        <p>{t('agenda.cancelBody', { title: item.title, when, lead: item.leadName })}</p>
        <div className="dialog-acoes">
          <button type="button" className="btn btn-fantasma" onClick={() => setCancelling(false)}>
            {t('agenda.cancelKeep')}
          </button>
          <button
            type="button"
            className="btn btn-perigo"
            onClick={() => {
              setCancelling(false);
              void run('cancel');
            }}
          >
            {t('agenda.cancelConfirm')}
          </button>
        </div>
      </Modal>
    </div>
  );
}
