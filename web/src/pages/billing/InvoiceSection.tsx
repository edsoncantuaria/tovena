import { useState, type ReactNode } from 'react';
import { SearchIcon } from '../../components/Icons.js';
import { formatBrl } from '../../lib/api.js';
import type { InvoiceInfo } from './types.js';

interface InvoiceSectionProps {
  invoices: InvoiceInfo[];
  onPay: (id: string) => void;
  onReceipt: (invoice: InvoiceInfo) => void;
}

export function InvoiceSection({ invoices, onPay, onReceipt }: InvoiceSectionProps): ReactNode {
  const [search, setSearch] = useState('');
  const term = search.toLowerCase();
  const visibleInvoices = invoices.filter(
    (inv) =>
      inv.receiptNumber.toLowerCase().includes(term) ||
      inv.paymentMethod.toLowerCase().includes(term) ||
      inv.status.toLowerCase().includes(term),
  );

  return (
    <section className="secao-config">
      <h2>Faturas</h2>
      <p style={{ color: 'var(--tinta-2)', fontSize: 'var(--pequeno)', margin: '4px 0 12px' }}>
        Role para ver todo o histórico · comprovante por fatura
      </p>
      <span className="busca" style={{ maxWidth: 320, marginBottom: 10 }}>
        <SearchIcon />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar fatura"
          aria-label="Buscar fatura"
        />
      </span>
      <div className="lista-faturas-wrap">
        {visibleInvoices.map((inv) => {
          const dateLabel =
            inv.status === 'paid' && inv.paidAt
              ? `pago em ${formatShortDate(inv.paidAt)}`
              : `vencimento em ${formatShortDate(inv.dueAt)}`;
          return (
            <div key={inv.id} className="lista-linha">
              <span className="cresce">
                <strong style={{ fontSize: '0.9375rem' }}>{inv.receiptNumber}</strong>
                <span style={{ fontSize: 'var(--micro)', color: 'var(--tinta-2)' }}>
                  {dateLabel} · Plano {inv.planId}
                </span>
              </span>
              <strong className="tab">{formatBrl(inv.amountCents)}</strong>
              <span>
                {inv.status === 'paid' && <span className="chip chip-ok">pago</span>}
                {inv.status === 'partial' && (
                  <span className="chip chip-aguardando">parcial (50%)</span>
                )}
                {inv.status === 'pending' && (
                  <span className="chip chip-aguardando">aguardando pagamento</span>
                )}
                {inv.status === 'failed' && <span className="chip chip-falha">falhou</span>}
              </span>
              <span className="acoes-fatura">
                {inv.status !== 'paid' && (
                  <button type="button" className="btn btn-contorno" onClick={() => onPay(inv.id)}>
                    {inv.status === 'partial'
                      ? 'Pagar o restante'
                      : inv.status === 'failed'
                        ? 'Tentar de novo'
                        : 'Concluir pagamento'}
                  </button>
                )}
                {(inv.status === 'paid' || inv.status === 'partial') && (
                  <button type="button" className="btn btn-contorno" onClick={() => onReceipt(inv)}>
                    Comprovante
                  </button>
                )}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function formatShortDate(iso: string): string {
  const parts = iso.slice(0, 10).split('-');
  return `${parts[2] ?? '01'}/${parts[1] ?? '01'}/${parts[0] ?? '2026'}`;
}
