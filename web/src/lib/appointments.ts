import { apiFetch } from './api.js';

export interface AppointmentItem {
  id: string;
  leadId: string;
  leadName: string;
  leadChannel: string;
  title: string;
  startsAt: string;
  endsAt: string;
  status: 'confirmed' | 'done' | 'cancelled';
}

export const listAppointments = (query = '', signal?: AbortSignal) =>
  apiFetch<{ appointments: AppointmentItem[] }>(`/api/appointments${query}`, { signal }).then(
    (r) => r.appointments,
  );

export const fetchSlots = (date: string) =>
  apiFetch<{ available: string[] }>(`/api/appointments/availability?date=${date}`).then(
    (r) => r.available,
  );

export const bookAppointment = (body: {
  leadId: string;
  title: string;
  startsAt: string;
  endsAt: string;
}) =>
  apiFetch<{ appointment: AppointmentItem }>('/api/appointments', {
    method: 'POST',
    body: JSON.stringify(body),
  }).then((r) => r.appointment);

export const moveAppointment = (id: string, startsAt: string) =>
  apiFetch<{ appointment: AppointmentItem }>(`/api/appointments/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ startsAt }),
  }).then((r) => r.appointment);

export const closeAppointment = (id: string, action: 'cancel' | 'complete') =>
  apiFetch<{ appointment: AppointmentItem }>(`/api/appointments/${id}/${action}`, {
    method: 'POST',
    body: '{}',
  }).then((r) => r.appointment);

/** Fim de um slot de uma hora, no mesmo formato local da agenda. */
export function slotEnd(date: string, time: string): string {
  const [h = '0', m = '00'] = time.split(':');
  return `${date}T${String((Number(h) + 1) % 24).padStart(2, '0')}:${m}:00`;
}
