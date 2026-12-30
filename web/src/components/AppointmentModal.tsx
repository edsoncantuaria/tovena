import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { Modal } from './Modal.js';
import { DataCampo, Seletor, isoDay } from './Controles.js';
import { LeadModal } from './LeadModal.js';
import {
  bookAppointment,
  fetchSlots,
  moveAppointment,
  slotEnd,
  type AppointmentItem,
} from '../lib/appointments.js';
import { formatSlot } from '../lib/format.js';
import { useLocale, useT } from '../i18n/messages.js';

export interface LeadOption {
  id: string;
  name: string;
}

interface Props {
  open: boolean;
  leads: LeadOption[];
  /** Lead fixo (aberto a partir do funil ou da conversa). */
  leadId?: string;
  /** Quando presente, o modal remarca em vez de criar. */
  editing?: AppointmentItem | null;
  onClose: () => void;
  onDone: (appointment: AppointmentItem, kind: 'booked' | 'moved') => void;
}

export function AppointmentModal(props: Props): ReactNode {
  const t = useT();
  const locale = useLocale();
  const today = isoDay(new Date());
  const [leadId, setLeadId] = useState('');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(today);
  const [slots, setSlots] = useState<string[] | null>(null);
  const [slot, setSlot] = useState('');
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const moving = Boolean(props.editing);
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<LeadOption[]>([]);
  const leads = [...created.filter((c) => !props.leads.some((l) => l.id === c.id)), ...props.leads];

  useEffect(() => {
    if (!props.open) return;
    const fixed = props.editing?.leadId ?? props.leadId ?? props.leads[0]?.id ?? '';
    setLeadId(fixed);
    const name = leads.find((l) => l.id === fixed)?.name ?? '';
    setTitle(props.editing?.title ?? t('agenda.defaultTitle', { lead: name }));
    setDate(props.editing ? props.editing.startsAt.slice(0, 10) : today);
    setSlot('');
    setTouched(Boolean(props.editing));
    setError('');
  }, [props.open, props.editing, props.leadId]);

  useEffect(() => {
    if (!props.open) return;
    let stale = false;
    setSlots(null);
    void fetchSlots(date)
      .then((free) => {
        if (stale) return;
        // hoje sem horário livre: sugere o dia seguinte, a menos que a pessoa já tenha escolhido o dia
        if (free.length === 0 && !touched && !props.editing) {
          setDate(isoDay(new Date(new Date(`${date}T12:00:00`).getTime() + 86_400_000)));
          return;
        }
        setSlots(free);
        setSlot((current) => (free.includes(current) ? current : (free[0] ?? '')));
      })
      .catch(() => !stale && setSlots([]));
    return () => {
      stale = true;
    };
  }, [props.open, date]);

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!slot || !leadId || busy) return;
    setBusy(true);
    setError('');
    try {
      const startsAt = `${date}T${slot}:00`;
      const done = props.editing
        ? await moveAppointment(props.editing.id, startsAt)
        : await bookAppointment({
            leadId,
            title: title.trim(),
            startsAt,
            endsAt: slotEnd(date, slot),
          });
      props.onDone({ ...done, leadName: done.leadName ?? '' }, moving ? 'moved' : 'booked');
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.serverError'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={props.open}
      title={moving ? t('agenda.modalMove') : t('agenda.modalNew')}
      onClose={props.onClose}
    >
      {leads.length === 0 && !moving ? (
        <div className="vazio-guiado">
          <p>{t('agenda.noLeads')}</p>
          <button type="button" className="btn btn-primario" onClick={() => setCreating(true)}>
            <Plus size={16} aria-hidden="true" /> {t('funnel.newLead')}
          </button>
        </div>
      ) : (
        <form onSubmit={(e) => void submit(e)} noValidate>
          {!props.leadId && !moving && (
            <div className="campo">
              <label htmlFor="apt-lead">{t('agenda.lead')}</label>
              <Seletor
                id="apt-lead"
                label={t('agenda.leadPick')}
                value={leadId}
                options={leads.map((l) => ({ value: l.id, label: l.name }))}
                onChange={setLeadId}
                acao={{ rotulo: t('funnel.newLead'), onClick: () => setCreating(true) }}
              />
            </div>
          )}
          <div className="campo">
            <label htmlFor="apt-title">{t('agenda.titleField')}</label>
            <input
              id="apt-title"
              type="text"
              value={title}
              disabled={moving}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="campo-dupla">
            <div className="campo">
              <label htmlFor="apt-date">{t('agenda.date')}</label>
              <DataCampo
                id="apt-date"
                label={t('agenda.date')}
                value={date}
                min={today}
                onChange={setDate}
              />
            </div>
            <div className="campo">
              <label htmlFor="apt-slot">{t('agenda.slot')}</label>
              {slots === null ? (
                <span className="ajuda">{t('agenda.slotLoading')}</span>
              ) : slots.length === 0 ? (
                <span className="ajuda">{t('agenda.slotNone')}</span>
              ) : (
                <Seletor
                  id="apt-slot"
                  label={t('agenda.slot')}
                  value={slot}
                  options={slots.map((s) => ({ value: s, label: s }))}
                  onChange={setSlot}
                />
              )}
            </div>
          </div>
          {slot && <p className="ajuda tab">{formatSlot(`${date}T${slot}`, locale)}</p>}
          {error && (
            <div className="erro-campo" role="alert">
              {error}
            </div>
          )}
          <div className="dialog-acoes">
            <button type="button" className="btn btn-fantasma" onClick={props.onClose}>
              {t('common.cancel')}
            </button>
            <button type="submit" className="btn btn-primario" disabled={busy || !slot}>
              {moving ? t('agenda.submitMove') : t('agenda.submitNew')}
            </button>
          </div>
        </form>
      )}
      <LeadModal
        open={creating}
        onClose={() => setCreating(false)}
        onSaved={(lead) => {
          setCreating(false);
          setCreated((prev) => [{ id: lead.id, name: lead.name }, ...prev]);
          setLeadId(lead.id);
          setTitle(t('agenda.defaultTitle', { lead: lead.name }));
        }}
      />
    </Modal>
  );
}
