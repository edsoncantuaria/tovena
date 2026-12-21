import { useEffect, useState, type ReactNode } from 'react';
import { Modal } from './Modal.js';
import { Seletor } from './Controles.js';
import { apiFetch } from '../lib/api.js';
import { channelLabel, formatBrl } from '../lib/format.js';
import type { Stage } from '../lib/leads.js';
import { useLocale, useT } from '../i18n/messages.js';

interface Report {
  newLeads: number;
  customers: number;
  conversionPercent: number;
  paidCents: number;
  byStage: Array<{ stage: Stage; count: number; valueCents: number }>;
  byChannel: Array<{ channel: string; leads: number; customers: number }>;
  appointments: { confirmed: number; done: number; cancelled: number };
}

const PERIODS = ['7', '30', '90'] as const;

/** Relatório sob demanda calculado no servidor com os dados reais da conta. */
export function ReportModal({ open, onClose }: { open: boolean; onClose: () => void }): ReactNode {
  const t = useT();
  const locale = useLocale();
  const [days, setDays] = useState<(typeof PERIODS)[number]>('30');
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    let stale = false;
    setReport(null);
    setError('');
    void apiFetch<{ report: Report }>(`/api/reports/funnel?days=${days}`)
      .then((r) => !stale && setReport(r.report))
      .catch(() => !stale && setError(t('report.error')));
    return () => {
      stale = true;
    };
  }, [open, days]);

  return (
    <Modal open={open} title={t('report.title')} onClose={onClose}>
      <div className="campo">
        <label htmlFor="report-days">{t('report.period')}</label>
        <Seletor
          id="report-days"
          label={t('report.period')}
          value={days}
          options={PERIODS.map((d) => ({
            value: d,
            label: t(`report.days${d}` as 'report.days7'),
          }))}
          onChange={(v) => setDays(v as (typeof PERIODS)[number])}
        />
      </div>
      {error && (
        <div className="erro-campo" role="alert">
          {error}
        </div>
      )}
      {report && (
        <div className="relatorio">
          <dl className="relatorio-numeros">
            <div>
              <dt>{t('report.newLeads')}</dt>
              <dd className="tab">{report.newLeads}</dd>
            </div>
            <div>
              <dt>{t('report.customers')}</dt>
              <dd className="tab">{report.customers}</dd>
            </div>
            <div>
              <dt>{t('report.conversion')}</dt>
              <dd className="tab">{report.conversionPercent}%</dd>
            </div>
            <div>
              <dt>{t('report.paid')}</dt>
              <dd className="tab">{formatBrl(report.paidCents)}</dd>
            </div>
          </dl>
          <h3>{t('report.byStage')}</h3>
          <ul className="relatorio-lista">
            {report.byStage.map((row) => (
              <li key={row.stage}>
                <span>{t(`stage.${row.stage}`)}</span>
                <span className="tab">
                  {row.count} · {formatBrl(row.valueCents)}
                </span>
              </li>
            ))}
          </ul>
          <h3>{t('report.byChannel')}</h3>
          {report.byChannel.length === 0 ? (
            <p className="ajuda">{t('report.empty')}</p>
          ) : (
            <table className="relatorio-tabela">
              <thead>
                <tr>
                  <th>{t('report.channelCol')}</th>
                  <th className="tab">{t('report.leadsCol')}</th>
                  <th className="tab">{t('report.customersCol')}</th>
                </tr>
              </thead>
              <tbody>
                {report.byChannel.map((row) => (
                  <tr key={row.channel}>
                    <td>{channelLabel(row.channel, locale)}</td>
                    <td className="tab">{row.leads}</td>
                    <td className="tab">{row.customers}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <h3>{t('report.appointments')}</h3>
          <p className="tab">
            {report.appointments.confirmed} {t('report.apt.confirmed')} · {report.appointments.done}{' '}
            {t('report.apt.done')} · {report.appointments.cancelled} {t('report.apt.cancelled')}
          </p>
        </div>
      )}
      <div className="dialog-acoes">
        <button type="button" className="btn btn-contorno" onClick={onClose}>
          {t('common.close')}
        </button>
      </div>
    </Modal>
  );
}
