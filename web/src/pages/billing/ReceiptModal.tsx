import type { ReactNode } from 'react';
import { Modal } from '../../components/Modal.js';
import { formatBrl, formatDate } from '../../lib/format.js';
import { METHOD_LABEL, planName } from './labels.js';
import type { InvoiceInfo } from './types.js';

function receiptRows(invoice: InvoiceInfo): Array<[string, string]> {
  const rows: Array<[string, string]> = [
    [
      'Plano',
      `${planName(invoice.planId)} · ${invoice.billingCycle === 'annual' ? 'anual' : 'mensal'}`,
    ],
    ['Forma', METHOD_LABEL[invoice.paymentMethod] ?? invoice.paymentMethod],
    ['Valor total', formatBrl(invoice.amountCents)],
    ['Pago', formatBrl(invoice.paidCents)],
  ];
  if (invoice.paidAt) rows.push(['Data do pagamento', formatDate(invoice.paidAt)]);
  if (invoice.remainingCents > 0) {
    const due = invoice.secondDueAt ? ` até ${formatDate(invoice.secondDueAt)}` : '';
    rows.push([`Restante${due}`, formatBrl(invoice.remainingCents)]);
  }
  return rows;
}

export function ReceiptModal({
  invoice,
  onClose,
}: {
  invoice: InvoiceInfo | null;
  onClose: () => void;
}): ReactNode {
  return (
    <Modal
      open={Boolean(invoice)}
      title={`Comprovante · ${invoice?.receiptNumber ?? ''}`}
      onClose={onClose}
    >
      {invoice && (
        <dl className="recibo">
          {receiptRows(invoice).map(([term, value]) => (
            <div key={term}>
              <dt>{term}</dt>
              <dd className="tab">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="dialog-acoes">
        <button type="button" className="btn btn-contorno" onClick={onClose}>
          Fechar
        </button>
      </div>
    </Modal>
  );
}
