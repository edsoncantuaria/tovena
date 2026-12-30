import { useState, type ReactNode } from 'react';
import { apiFetch } from '../lib/api.js';
import { EstadoErro } from '../components/Estados.js';
import { useRecurso } from '../lib/recurso.js';
import { useAviso } from '../components/Avisos.js';
import { useT, type MsgKey } from '../i18n/messages.js';
import { InvoiceSection } from './billing/InvoiceSection.js';
import { PlanChange, type CheckoutChoice } from './billing/PlanChange.js';
import { ReceiptModal } from './billing/ReceiptModal.js';
import type { BillingData, InvoiceInfo } from './billing/types.js';
import { UsageCard } from './billing/UsageCard.js';

export function BillingPage(): ReactNode {
  const t = useT();
  const notify = useAviso();
  const [receipt, setReceipt] = useState<InvoiceInfo | null>(null);
  const [error, setError] = useState('');
  const returned = new URLSearchParams(window.location.search).get('pagamento') ?? '';
  const returnKey = `billing.return.${returned}` as MsgKey;
  const hasReturnNotice = ['ok', 'pendente', 'falhou', 'cancelado'].includes(returned);

  const recurso = useRecurso((signal) => apiFetch<BillingData>('/api/billing', { signal }), []);
  const data = recurso.dados;

  async function openCheckout(url: string, body?: CheckoutChoice): Promise<void> {
    setError('');
    try {
      const res = await apiFetch<{ checkoutUrl: string | null }>(url, {
        method: 'POST',
        body: body ? JSON.stringify(body) : undefined,
      });
      if (res.checkoutUrl) window.location.assign(res.checkoutUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('billing.openError'));
    }
  }

  async function cancelCharge(id: string): Promise<void> {
    setError('');
    try {
      await apiFetch(`/api/billing/invoices/${id}/cancel`, { method: 'POST', body: '{}' });
      notify(t('billing.cancelDone'));
      await recurso.recarregar();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('billing.cancelFailed'));
    }
  }

  return (
    <div className="cobranca">
      <div className="cabeca-pagina">
        <h1>{t('billing.title')}</h1>
      </div>

      {hasReturnNotice && (
        <p className="cob-aviso surgir" role="status">
          {t(returnKey)}
        </p>
      )}
      {error && (
        <p className="cob-aviso erro-campo surgir" role="alert">
          {error}
        </p>
      )}

      {recurso.erro && (
        <EstadoErro texto={recurso.erro} onTentar={() => void recurso.recarregar()} />
      )}

      {data ? (
        <div className="cobranca-grid">
          <UsageCard data={data} />
          <PlanChange
            data={data}
            onCheckout={(choice) => openCheckout('/api/billing/checkout', choice)}
          />
          <InvoiceSection
            invoices={data.invoices}
            onPay={(id) => openCheckout(`/api/billing/invoices/${id}/pay`)}
            onCancel={cancelCharge}
            onReceipt={setReceipt}
          />
        </div>
      ) : (
        !recurso.erro && (
          <div className="cobranca-grid" aria-busy="true" aria-label={t('billing.loading')}>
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
