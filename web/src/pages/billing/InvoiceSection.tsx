import { useState, type ReactNode } from 'react';
import { Selo } from '../../components/Selo.js';
import { SearchIcon } from '../../components/Icons.js';
import { formatBrl, formatDate } from '../../lib/format.js';
import { METHOD_LABEL, planName, STATUS_CHIP } from './labels.js';
import type { InvoiceInfo } from './types.js';

interface InvoiceSectionProps {
  invoices: InvoiceInfo[];
  onPay: (id: string) => Promise<void>;
  onReceipt: (invoice: InvoiceInfo) => void;
}

const PAY_LABEL: Record<string, string> = {
  partial: 'Pagar o restante',
  failed: 'Tentar de novo',
  pending: 'Concluir pagamento',
};

function dateLine(inv: InvoiceInfo): string {
  if (inv.status === 'paid' && inv.paidAt) return `pago em ${formatDate(inv.paidAt)}`;
  const due = inv.status === 'partial' ? (inv.secondDueAt ?? inv.dueAt) : inv.dueAt;
  return `vencimento em ${formatDate(due)}`;
}

export function InvoiceSection({ invoices, onPay, onReceipt }: InvoiceSectionProps): ReactNode {
  const [search, setSearch] = useState('');
  const [paying, setPaying] = useState<string | null>(null);
  const term = search.trim().toLowerCase();
  const visible = invoices.filter((inv) =>
    [
      inv.receiptNumber,
      planName(inv.planId),
      METHOD_LABEL[inv.paymentMethod],
      STATUS_CHIP[inv.status]?.label,
    ]
      .join(' ')
      .toLowerCase()
      .includes(term),
  );

  async function pay(id: string): Promise<void> {
    setPaying(id);
    await onPay(id);
    setPaying(null);
  }

  return (
    <section className="secao-config cob-faturas" aria-labelledby="faturas">
      <h2 id="faturas">Faturas</h2>
      <span className="busca">
        <SearchIcon />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar fatura"
          aria-label="Buscar fatura"
        />
      </span>
      <div className="faturas-rolagem">
        <ul>
          {visible.map((inv) => (
            <li key={inv.id} className="fatura">
              <span className="fatura-id">
                <strong>{inv.receiptNumber}</strong>
                <small>
                  {dateLine(inv)} · {planName(inv.planId)} · {METHOD_LABEL[inv.paymentMethod]}
                </small>
              </span>
              <strong className="tab fatura-valor">{formatBrl(inv.amountCents)}</strong>
              <Selo tom={STATUS_CHIP[inv.status]?.tone ?? 'aguardando'}>
                {STATUS_CHIP[inv.status]?.label ?? inv.status}
              </Selo>
              <span className="fatura-acoes">
                {inv.status !== 'paid' && (
                  <button
                    type="button"
                    className="btn btn-contorno"
                    disabled={paying === inv.id}
                    onClick={() => void pay(inv.id)}
                  >
                    {paying === inv.id ? 'Abrindo…' : PAY_LABEL[inv.status]}
                  </button>
                )}
                {(inv.status === 'paid' || inv.status === 'partial') && (
                  <button type="button" className="btn btn-fantasma" onClick={() => onReceipt(inv)}>
                    Comprovante
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
        {visible.length === 0 && (
          <p className="conv-vazio">
            {invoices.length === 0 ? 'Nenhuma fatura ainda.' : 'Nenhuma fatura com essa busca.'}
          </p>
        )}
      </div>
    </section>
  );
}
