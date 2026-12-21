import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { CalendarPlus } from 'lucide-react';
import { AppointmentModal } from '../components/AppointmentModal.js';
import { AppointmentRow } from '../components/AppointmentRow.js';
import { Seletor } from '../components/Controles.js';
import { SearchIcon } from '../components/Icons.js';
import { useShellCta } from '../components/ShellCta.js';
import { useToast } from '../components/useToast.js';
import { apiFetch } from '../lib/api.js';
import { listAppointments, type AppointmentItem } from '../lib/appointments.js';
import { formatSlot } from '../lib/format.js';
import type { LeadItem } from '../lib/leads.js';
import { useLocale, useT } from '../i18n/messages.js';

const STATUSES = ['confirmed', 'done', 'cancelled'] as const;

export function AgendaPage({ navigate }: { navigate: (path: string) => void }): ReactNode {
  const t = useT();
  const locale = useLocale();
  const { notify, toast } = useToast();
  const [status, setStatus] = useState<(typeof STATUSES)[number]>('confirmed');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<AppointmentItem[] | null>(null);
  const [leads, setLeads] = useState<LeadItem[]>([]);
  const [booking, setBooking] = useState(false);

  const load = useCallback(
    () =>
      listAppointments(`?status=${status}`)
        .then(setItems)
        .catch(() => setItems([])),
    [status],
  );
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    void apiFetch<{ leads: LeadItem[] }>('/api/leads').then((r) => setLeads(r.leads));
  }, []);

  useShellCta({ label: t('nav.cta.newAppointment'), onClick: () => setBooking(true) });

  const term = query.trim().toLowerCase();
  const visible = useMemo(
    () =>
      (items ?? []).filter(
        (a) => a.title.toLowerCase().includes(term) || a.leadName.toLowerCase().includes(term),
      ),
    [items, term],
  );
  const leadOptions = leads.map((l) => ({ id: l.id, name: l.name }));

  return (
    <div className="agenda">
      <div className="cabeca-pagina">
        <div>
          <h1>{t('agenda.title')}</h1>
          <p className="sub">{t('agenda.sub')}</p>
        </div>
      </div>

      <div className="filtros-linha">
        <span className="busca">
          <SearchIcon />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('agenda.search')}
            aria-label={t('agenda.search')}
          />
        </span>
        <Seletor
          label={t('agenda.statusLabel')}
          value={status}
          options={STATUSES.map((s) => ({ value: s, label: t(`agenda.status.${s}`) }))}
          onChange={(v) => {
            setItems(null);
            setStatus(v as (typeof STATUSES)[number]);
          }}
        />
      </div>

      <section className="secao-config">
        {items === null && <div className="esqueleto cob-esqueleto" aria-busy="true" />}
        {visible.map((item) => (
          <AppointmentRow
            key={item.id}
            item={item}
            leads={leadOptions}
            notify={notify}
            onChanged={() => void load()}
            onOpenThread={() => navigate(`/conversas?lead=${item.leadId}`)}
          />
        ))}
        {items !== null && visible.length === 0 && (
          <div className="vazio-guiado">
            <strong>{t('agenda.emptyTitle')}</strong>
            <p>{t('agenda.emptyBody')}</p>
            <button type="button" className="btn btn-primario" onClick={() => setBooking(true)}>
              <CalendarPlus size={16} aria-hidden="true" /> {t('agenda.emptyCta')}
            </button>
          </div>
        )}
      </section>

      <AppointmentModal
        open={booking}
        leads={leadOptions}
        onClose={() => setBooking(false)}
        onDone={(apt) => {
          setBooking(false);
          notify(t('agenda.booked', { when: formatSlot(apt.startsAt, locale) }));
          void load();
        }}
      />
      {toast}
    </div>
  );
}
