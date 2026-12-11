import type { ReactNode } from 'react';
import { Modal } from '../../components/Modal.js';
import { formatBrl } from '../../lib/api.js';
import type { InvoiceInfo } from './types.js';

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
      onClose={() => onClose()}
    >
      {invoice && (
        <dl
          style={{
            display: 'grid',
            gridTemplateColumns: 'auto 1fr',
            gap: '8px 20px',
            fontSize: 'var(--pequeno)',
          }}
        >
          <dt style={{ color: 'var(--tinta-2)' }}>Plano</dt>
          <dd style={{ margin: 0, textAlign: 'right', fontWeight: 700 }}>{invoice.planId}</dd>
          <dt style={{ color: 'var(--tinta-2)' }}>Valor total</dt>
          <dd style={{ margin: 0, textAlign: 'right', fontWeight: 700 }} className="tab">
            {formatBrl(invoice.amountCents)}
          </dd>
          <dt style={{ color: 'var(--tinta-2)' }}>Pago agora</dt>
          <dd style={{ margin: 0, textAlign: 'right', fontWeight: 700 }} className="tab">
            {formatBrl(invoice.paidCents)}
          </dd>
          {invoice.remainingCents > 0 && (
            <>
              <dt style={{ color: 'var(--tinta-2)' }}>Restante em 15 dias</dt>
              <dd style={{ margin: 0, textAlign: 'right', fontWeight: 700 }} className="tab">
                {formatBrl(invoice.remainingCents)}
              </dd>
            </>
          )}
        </dl>
      )}
      <div className="dialog-acoes" style={{ marginTop: 16 }}>
        <button type="button" className="btn btn-contorno" onClick={() => onClose()}>
          Fechar
        </button>
      </div>
    </Modal>
  );
}
