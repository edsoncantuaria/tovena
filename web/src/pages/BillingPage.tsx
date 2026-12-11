import { useEffect, useState, type ReactNode } from 'react';
import { apiFetch } from '../lib/api.js';
import { t, type Locale } from '../i18n/messages.js';
import { InvoiceSection } from './billing/InvoiceSection.js';
import { PlanChange, type CheckoutChoice } from './billing/PlanChange.js';
import { ReceiptModal } from './billing/ReceiptModal.js';
import type { BillingData, InvoiceInfo } from './billing/types.js';
import { UsageCard } from './billing/UsageCard.js';

const RETURN_NOTICE: Record<string, string> = {
  ok: 'Voltamos do pagamento. A fatura passa a paga assim que o provedor confirmar.',
  pendente: 'Pagamento em análise no provedor. A fatura atualiza quando ele confirmar.',
  falhou: 'O pagamento não foi concluído. Você pode tentar de novo na fatura.',
  cancelado: 'Pagamento cancelado. A fatura continua em aberto.',
};

export function BillingPage({ locale }: { locale: Locale }): ReactNode {
  const [data, setData] = useState<BillingData | null>(null);
  const [receipt, setReceipt] = useState<InvoiceInfo | null>(null);
  const [error, setError] = useState('');
  const returned = new URLSearchParams(window.location.search).get('pagamento') ?? '';

  async function openCheckout(url: string, body?: CheckoutChoice): Promise<void> {
    setError('');
    try {
      const res = await apiFetch<{ checkoutUrl: string | null }>(url, {
        method: 'POST',
        body: body ? JSON.stringify(body) : undefined,
      });
      if (res.checkoutUrl) window.location.assign(res.checkoutUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao abrir o pagamento.');
    }
  }

  useEffect(() => {
    apiFetch<BillingData>('/api/billing')
      .then(setData)
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : 'Erro ao carregar a cobrança.'),
      );
  }, []);

  return (
    <div className="cobranca">
      <div className="cabeca-pagina">
        <h1>{t(locale, 'billing.title')}</h1>
      </div>

      {RETURN_NOTICE[returned] && (
        <p className="cob-aviso surgir" role="status">
          {RETURN_NOTICE[returned]}
        </p>
      )}
      {error && (
        <p className="cob-aviso erro-campo surgir" role="alert">
          {error}
        </p>
      )}

      {data ? (
        <div className="cobranca-grid">
          <UsageCard data={data} />
          <PlanChange
            data={data}
            locale={locale}
            onCheckout={(choice) => openCheckout('/api/billing/checkout', choice)}
          />
          <InvoiceSection
            invoices={data.invoices}
            onPay={(id) => openCheckout(`/api/billing/invoices/${id}/pay`)}
            onReceipt={setReceipt}
          />
        </div>
      ) : (
        !error && (
          <div className="cobranca-grid" aria-busy="true" aria-label="Carregando cobrança">
            <div className="esqueleto cob-resumo cob-esqueleto" />
            <div className="esqueleto cob-esqueleto alto" />
            <div className="esqueleto cob-esqueleto alto" />
          </div>
        )
      )}

      <ReceiptModal invoice={receipt} onClose={() => setReceipt(null)} />
    </div>
  );
}
