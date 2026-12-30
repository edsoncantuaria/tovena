import { useEffect, useState, type ReactNode } from 'react';
import { Modal } from '../../components/Modal.js';
import { apiFetch } from '../../lib/api.js';
import { formatBrl, formatDate } from '../../lib/format.js';
import { useLocale, useT, type MsgKey } from '../../i18n/messages.js';
import { planName } from './labels.js';
import type { InvoiceInfo } from './types.js';

interface Receipt {
  receiptNumber: string;
  business: string;
  planId: string;
  billingCycle: string;
  paymentMethod: string;
  amountCents: number;
  paidCents: number;
  remainingCents: number;
  secondDueAt: string | null;
  paidAt: string | null;
}

/** O comprovante vem do servidor (isolado por conta), não de dados já presentes na tela. */
export function ReceiptModal({
  invoice,
  onClose,
}: {
  invoice: InvoiceInfo | null;
  onClose: () => void;
}): ReactNode {
  const t = useT();
  const locale = useLocale();
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setReceipt(null);
    setError('');
    if (!invoice) return;
    let stale = false;
    void apiFetch<{ receipt: Receipt }>(`/api/billing/invoices/${invoice.id}/receipt`)
      .then((r) => !stale && setReceipt(r.receipt))
      .catch(
        (err: unknown) =>
          !stale && setError(err instanceof Error ? err.message : t('common.serverError')),
      );
    return () => {
      stale = true;
    };
  }, [invoice?.id]);

  const rows: Array<[string, string]> = receipt
    ? [
        [t('billing.receiptBusiness'), receipt.business],
        [
          t('billing.receiptPlan'),
          `${planName(receipt.planId)} · ${t(receipt.billingCycle === 'annual' ? 'billing.cycleAnnual' : 'billing.cycleMonthly')}`,
        ],
        [t('billing.receiptForm'), t(`billing.methodShort.${receipt.paymentMethod}` as MsgKey)],
        [t('billing.receiptTotal'), formatBrl(receipt.amountCents)],
        [t('billing.receiptPaid'), formatBrl(receipt.paidCents)],
        ...(receipt.paidAt
          ? [[t('billing.receiptPaidAt'), formatDate(receipt.paidAt, locale)] as [string, string]]
          : []),
        ...(receipt.remainingCents > 0
          ? [
              [
                receipt.secondDueAt
                  ? t('billing.receiptRemainingUntil', {
                      date: formatDate(receipt.secondDueAt, locale),
                    })
                  : t('billing.receiptRemaining'),
                formatBrl(receipt.remainingCents),
              ] as [string, string],
            ]
          : []),
      ]
    : [];

  return (
    <Modal
      open={Boolean(invoice)}
      title={t('billing.receiptTitle', { number: invoice?.receiptNumber ?? '' })}
      onClose={onClose}
    >
      {!receipt && !error && <p className="ajuda">{t('billing.receiptLoading')}</p>}
      {error && (
        <p className="erro-campo" role="alert">
          {error}
        </p>
      )}
      {receipt && (
        <dl className="recibo">
          {rows.map(([term, value]) => (
            <div key={term}>
              <dt>{term}</dt>
              <dd className="tab">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="dialog-acoes">
        <button type="button" className="btn btn-contorno" onClick={onClose}>
          {t('common.close')}
        </button>
        {receipt && (
          <button type="button" className="btn btn-primario" onClick={() => window.print()}>
            {t('common.print')}
          </button>
        )}
      </div>
    </Modal>
  );
}
