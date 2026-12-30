import { useState, type ReactNode } from 'react';
import { CalendarPlus, Download, Printer } from 'lucide-react';
import { AppointmentModal } from '../components/AppointmentModal.js';
import { AppointmentRow } from '../components/AppointmentRow.js';
import { Seletor } from '../components/Controles.js';
import { SearchIcon } from '../components/Icons.js';
import { useShellCta } from '../components/ShellCta.js';
import { useAviso } from '../components/Avisos.js';
import { Carregando, EstadoErro } from '../components/Estados.js';
import { useRecurso } from '../lib/recurso.js';
import { apiFetch } from '../lib/api.js';
import { listAppointments } from '../lib/appointments.js';
import { formatSlot } from '../lib/format.js';
import type { LeadItem } from '../lib/leads.js';
import { useLocale, useT } from '../i18n/messages.js';

const STATUSES = ['confirmed', 'done', 'cancelled'] as const;

export function AgendaPage({ navigate }: { navigate: (path: string) => void }): ReactNode {
  const t = useT();
  const locale = useLocale();
  const notify = useAviso();
  const [status, setStatus] = useState<(typeof STATUSES)[number]>('confirmed');
  const [query, setQuery] = useState('');
  const [booking, setBooking] = useState(false);
  const recurso = useRecurso((signal) => listAppointments(`?status=${status}`, signal), [status]);
  const leadsRecurso = useRecurso(
    (signal) => apiFetch<{ leads: LeadItem[] }>('/api/leads', { signal }),
    [],
  );
  const leads = leadsRecurso.dados?.leads ?? [];
  const items = recurso.dados;
  const load = () => {
    void recurso.recarregar();
    void leadsRecurso.recarregar();
  };

  useShellCta({ label: t('nav.cta.newAppointment'), onClick: () => setBooking(true) });

  const term = query.trim().toLowerCase();
  const visible = (items ?? []).filter(
    (a) => a.title.toLowerCase().includes(term) || a.leadName.toLowerCase().includes(term),
  );
  const leadOptions = leads.map((l) => ({ id: l.id, name: l.name }));

  return (
    <div className="agenda">
      <div className="cabeca-pagina">
        <div>
          <h1>{t('agenda.title')}</h1>
          <p className="sub">{t('agenda.sub')}</p>
        </div>
        <div className="cabeca-acoes">
          <a
            className="btn btn-contorno"
            href={`/api/export/appointments.csv?status=${status}`}
            download
          >
            <Download size={15} aria-hidden="true" /> CSV
          </a>
          <button type="button" className="btn btn-contorno" onClick={() => window.print()}>
            <Printer size={15} aria-hidden="true" /> {t('common.print')}
          </button>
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
          onChange={(v) => setStatus(v as (typeof STATUSES)[number])}
        />
      </div>

      <section className="secao-config">
        {recurso.erro && (
          <EstadoErro texto={recurso.erro} onTentar={() => void recurso.recarregar()} />
        )}
        {recurso.carregando && <Carregando />}
        {!recurso.carregando &&
          visible.map((item) => (
            <AppointmentRow
              key={item.id}
              item={item}
              leads={leadOptions}
              notify={notify}
              onChanged={load}
              onOpenThread={() => navigate(`/conversas?lead=${item.leadId}`)}
            />
          ))}
        {!recurso.carregando && !recurso.erro && visible.length === 0 && (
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
          load();
        }}
      />
    </div>
  );
}
