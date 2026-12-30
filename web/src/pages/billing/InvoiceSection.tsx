import { useState, type ReactNode } from 'react';
import { Download } from 'lucide-react';
import { Modal } from '../../components/Modal.js';
import { Selo } from '../../components/Selo.js';
import { SearchIcon } from '../../components/Icons.js';
import { formatBrl, formatDate } from '../../lib/format.js';
import { useLocale, useT, type MsgKey } from '../../i18n/messages.js';
import { planName, STATUS_TONE } from './labels.js';
import type { InvoiceInfo } from './types.js';

interface InvoiceSectionProps {
  invoices: InvoiceInfo[];
  onPay: (id: string) => Promise<void>;
  onCancel: (id: string) => Promise<void>;
  onReceipt: (invoice: InvoiceInfo) => void;
}

const PAY_LABEL: Record<string, MsgKey> = {
  partial: 'billing.payRest',
  failed: 'billing.retry',
  pending: 'billing.finish',
};

export function InvoiceSection({
  invoices,
  onPay,
  onCancel,
  onReceipt,
}: InvoiceSectionProps): ReactNode {
  const t = useT();
  const locale = useLocale();
  const [search, setSearch] = useState('');
  const [paying, setPaying] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<InvoiceInfo | null>(null);
  const term = search.trim().toLowerCase();
  const methodLabel = (m: string) => t(`billing.methodShort.${m}` as MsgKey);
  const statusLabel = (s: string) => t(`billing.status.${s}` as MsgKey);
  const visible = invoices.filter((inv) =>
    [
      inv.receiptNumber,
      planName(inv.planId),
      methodLabel(inv.paymentMethod),
      statusLabel(inv.status),
    ]
      .join(' ')
      .toLowerCase()
      .includes(term),
  );

  function dateLine(inv: InvoiceInfo): string {
    if (inv.status === 'paid' && inv.paidAt)
      return t('billing.invoicePaidOn', { date: formatDate(inv.paidAt, locale) });
    const due = inv.status === 'partial' ? (inv.secondDueAt ?? inv.dueAt) : inv.dueAt;
    return t('billing.invoiceDueOn', { date: formatDate(due, locale) });
  }

  async function pay(id: string): Promise<void> {
    if (paying) return;
    setPaying(id);
    await onPay(id);
    setPaying(null);
  }

  const hasOpenCharge = (inv: InvoiceInfo) =>
    inv.status === 'pending' || inv.status === 'failed' || inv.status === 'partial';

  return (
    <section className="secao-config cob-faturas" aria-labelledby="faturas">
      <div className="secao-cab">
        <h2 id="faturas">{t('billing.invoices')}</h2>
        <a className="btn btn-fantasma" href="/api/export/invoices.csv" download>
          <Download size={15} aria-hidden="true" /> {t('billing.invoiceExport')}
        </a>
      </div>
      <span className="busca">
        <SearchIcon />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('billing.invoiceSearch')}
          aria-label={t('billing.invoiceSearch')}
        />
      </span>
      <div className="faturas-rolagem">
        <ul>
          {visible.map((inv) => (
            <li key={inv.id} className="fatura">
              <span className="fatura-id">
                <strong>{inv.receiptNumber}</strong>
                <small>
                  {dateLine(inv)} · {planName(inv.planId)} · {methodLabel(inv.paymentMethod)}
                </small>
              </span>
              <strong className="tab fatura-valor">{formatBrl(inv.amountCents)}</strong>
              <Selo tom={STATUS_TONE[inv.status] ?? 'aguardando'}>{statusLabel(inv.status)}</Selo>
              <span className="fatura-acoes">
                {inv.status !== 'paid' && inv.status !== 'cancelled' && (
                  <button
                    type="button"
                    className="btn btn-contorno"
                    disabled={paying === inv.id}
                    onClick={() => void pay(inv.id)}
                  >
                    {paying === inv.id
                      ? t('billing.opening')
                      : t(PAY_LABEL[inv.status] ?? 'billing.finish')}
                  </button>
                )}
                {hasOpenCharge(inv) && (
                  <button
                    type="button"
                    className="btn btn-fantasma"
                    onClick={() => setCancelling(inv)}
                  >
                    {t('billing.cancelCharge')}
                  </button>
                )}
                {(inv.status === 'paid' || inv.status === 'partial') && (
                  <button type="button" className="btn btn-fantasma" onClick={() => onReceipt(inv)}>
                    {t('billing.receipt')}
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
        {visible.length === 0 && (
          <p className="conv-vazio">
            {invoices.length === 0 ? t('billing.invoiceNone') : t('billing.invoiceNoMatch')}
          </p>
        )}
      </div>

      <Modal
        open={Boolean(cancelling)}
        title={t('billing.cancelTitle')}
        onClose={() => setCancelling(null)}
      >
        <p>{t('billing.cancelBody', { receipt: cancelling?.receiptNumber ?? '' })}</p>
        <div className="dialog-acoes">
          <button type="button" className="btn btn-fantasma" onClick={() => setCancelling(null)}>
            {t('billing.cancelKeep')}
          </button>
          <button
            type="button"
            className="btn btn-perigo"
            onClick={() => {
              const target = cancelling;
              setCancelling(null);
              if (target) void onCancel(target.id);
            }}
          >
            {t('billing.cancelCharge')}
          </button>
        </div>
      </Modal>
    </section>
  );
}
