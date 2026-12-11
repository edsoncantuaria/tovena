import { useEffect, useState, type ReactNode } from 'react';
import { Modal } from '../components/Modal.js';
import { InvoiceSection } from './billing/InvoiceSection.js';
import { ReceiptModal } from './billing/ReceiptModal.js';
import {
  PROVIDER_LABEL,
  type BillingData,
  type InvoiceInfo,
  type Provider,
} from './billing/types.js';
import { apiFetch, formatBrl } from '../lib/api.js';
import { t, type Locale } from '../i18n/messages.js';

export function BillingPage({ locale }: { locale: Locale }): ReactNode {
  const [data, setData] = useState<BillingData | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<'base' | 'estudio' | 'rede'>('estudio');
  const [cycle, setCycle] = useState<'monthly' | 'annual'>('monthly');
  const [method, setMethod] = useState<'pix' | 'card_installments' | 'partial_50'>('pix');
  const [installments, setInstallments] = useState(12);
  const [provider, setProvider] = useState<Provider | null>(null);
  const returned = new URLSearchParams(window.location.search).get('pagamento');
  const [receiptInvoice, setReceiptInvoice] = useState<InvoiceInfo | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function loadBilling(): Promise<void> {
    const res = await apiFetch<BillingData>('/api/billing');
    setData(res);
    setSelectedPlan(res.currentPlan.id);
    setCycle(res.billingCycle);
    setProvider((current) => current ?? res.providers[0] ?? null);
  }

  useEffect(() => {
    void loadBilling();
  }, []);

  if (!data) {
    return <p style={{ color: 'var(--tinta-2)' }}>Carregando cobrança…</p>;
  }

  const chosenPlan = data.plans.find((p) => p.id === selectedPlan) ?? data.currentPlan;
  const totalCents = cycle === 'annual' ? chosenPlan.annualCents : chosenPlan.monthlyCents;
  const hasChange = selectedPlan !== data.currentPlan.id || cycle !== data.billingCycle;

  function handleCycleChange(nextCycle: 'monthly' | 'annual'): void {
    setCycle(nextCycle);
    if (nextCycle === 'monthly' && method === 'card_installments') {
      setMethod('pix');
    }
  }

  async function confirmCheckout(): Promise<void> {
    setErrorMsg('');
    if (!provider) {
      setConfirmOpen(false);
      setErrorMsg('Nenhum provedor de pagamento está configurado neste servidor.');
      return;
    }
    try {
      const res = await apiFetch<{ checkoutUrl: string | null }>('/api/billing/checkout', {
        method: 'POST',
        body: JSON.stringify({
          planId: selectedPlan,
          billingCycle: cycle,
          paymentMethod: method,
          installments: method === 'card_installments' ? installments : 1,
          provider,
        }),
      });
      setConfirmOpen(false);
      if (res.checkoutUrl) window.location.assign(res.checkoutUrl);
    } catch (err) {
      setConfirmOpen(false);
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao atualizar plano.');
    }
  }

  async function payInvoice(id: string): Promise<void> {
    setErrorMsg('');
    try {
      const res = await apiFetch<{ checkoutUrl: string | null }>(
        `/api/billing/invoices/${id}/pay`,
        { method: 'POST' },
      );
      if (res.checkoutUrl) window.location.assign(res.checkoutUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao abrir o pagamento.');
    }
  }

  const convRatio = Math.min(
    1,
    data.usage.conversations / Math.max(1, data.usage.maxConversations),
  );
  const chanRatio = Math.min(1, data.usage.activeChannels / Math.max(1, data.usage.maxChannels));

  return (
    <div>
      <div className="cabeca-pagina">
        <div>
          <h1>{t(locale, 'billing.title')}</h1>
          <p className="sub">Plano atual, consumo do ciclo e histórico de faturas.</p>
        </div>
      </div>

      {returned === 'ok' && (
        <p
          className="erro-campo"
          role="status"
          style={{ color: 'var(--tinta-2)', marginBottom: 12 }}
        >
          Voltamos do pagamento. A fatura passa a paga assim que o provedor confirmar.
        </p>
      )}
      {errorMsg && (
        <div className="erro-campo" role="alert" style={{ marginBottom: 12 }}>
          {errorMsg}
        </div>
      )}

      <div className="cobranca-grid">
        <div>
          <section className="secao-config">
            <h2>Plano atual</h2>
            <p
              style={{ color: 'var(--tinta-2)', fontSize: 'var(--pequeno)', margin: '4px 0 12px' }}
            >
              Ciclo {data.billingCycle === 'annual' ? 'anual' : 'mensal'}
            </p>
            <span className="chip chip-tinta">
              {data.currentPlan.name} · {formatBrl(data.currentPlan.monthlyCents)}/mês
            </span>

            <div className="barra-uso">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 'var(--pequeno)',
                  fontWeight: 600,
                }}
              >
                <span>Conversas do ciclo</span>
                <strong className="tab">
                  {data.usage.conversations} de {data.usage.maxConversations}
                </strong>
              </div>
              <div className="pista-uso">
                <div
                  className={`preenchido ${convRatio >= 1 ? 'no-limite' : ''}`}
                  style={{ transform: `scaleX(${convRatio})` }}
                />
              </div>
            </div>

            <div className="barra-uso">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 'var(--pequeno)',
                  fontWeight: 600,
                }}
              >
                <span>Canais ligados</span>
                <strong className="tab">
                  {data.usage.activeChannels} de{' '}
                  {data.usage.maxChannels > 20 ? 'ilimitados' : data.usage.maxChannels}
                </strong>
              </div>
              <div className="pista-uso">
                <div
                  className={`preenchido ${chanRatio >= 1 ? 'no-limite' : ''}`}
                  style={{ transform: `scaleX(${chanRatio})` }}
                />
              </div>
            </div>
          </section>

          <InvoiceSection
            invoices={data.invoices}
            onPay={(id) => void payInvoice(id)}
            onReceipt={setReceiptInvoice}
          />
        </div>

        <section className="secao-config">
          <h2>Trocar de plano</h2>
          <div
            style={{ display: 'flex', gap: 8, margin: '12px 0 16px' }}
            role="group"
            aria-label="Periodicidade"
          >
            <button
              type="button"
              className={`btn ${cycle === 'monthly' ? 'btn-primario' : 'btn-contorno'}`}
              onClick={() => handleCycleChange('monthly')}
            >
              Mensal
            </button>
            <button
              type="button"
              className={`btn ${cycle === 'annual' ? 'btn-primario' : 'btn-contorno'}`}
              onClick={() => handleCycleChange('annual')}
            >
              Anual (até 12× sem juros)
            </button>
          </div>

          <div className="planos" role="radiogroup" aria-label="Escolher plano">
            {data.plans.map((p) => {
              const price = cycle === 'annual' ? p.annualCents : p.monthlyCents;
              return (
                <label
                  key={p.id}
                  className={`plano ima ${selectedPlan === p.id ? 'selecionado' : ''}`}
                >
                  <input
                    className="invisivel"
                    type="radio"
                    name="plan"
                    checked={selectedPlan === p.id}
                    onChange={() => setSelectedPlan(p.id)}
                  />
                  <span
                    style={{ fontWeight: 800, fontSize: 'var(--pequeno)', color: 'var(--tinta-2)' }}
                  >
                    {p.name}
                  </span>
                  <span className="price">
                    {formatBrl(price)}
                    <small style={{ fontSize: 'var(--micro)', color: 'var(--tinta-2)' }}>
                      /{cycle === 'annual' ? 'ano' : 'mês'}
                    </small>
                  </span>
                  {p.id === data.currentPlan.id && <span className="chip">plano atual</span>}
                  <ul>
                    {(p.features['pt-BR'] ?? []).map((f) => (
                      <li key={f}>– {f}</li>
                    ))}
                  </ul>
                </label>
              );
            })}
          </div>

          <div style={{ marginTop: 20, display: 'grid', gap: 10 }}>
            <h3 style={{ fontSize: 'var(--sub)' }}>Forma de pagamento</h3>

            {data.providers.length > 1 && (
              <div
                style={{ display: 'flex', gap: 8 }}
                role="group"
                aria-label="Provedor de pagamento"
              >
                {data.providers.map((p) => (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={provider === p}
                    className={`btn ${provider === p ? 'btn-primario' : 'btn-contorno'}`}
                    onClick={() => setProvider(p)}
                  >
                    {PROVIDER_LABEL[p]}
                  </button>
                ))}
              </div>
            )}

            <label
              className="ima"
              style={{ padding: 12, display: 'flex', gap: 10, cursor: 'pointer' }}
            >
              <input
                type="radio"
                name="method"
                checked={method === 'pix'}
                onChange={() => setMethod('pix')}
              />
              <span>
                <strong>Pix à vista</strong>
                <div style={{ fontSize: 'var(--micro)', color: 'var(--tinta-2)' }}>
                  cai na hora, renovação automática no próximo ciclo
                </div>
              </span>
            </label>

            {cycle === 'annual' && (
              <label
                className="ima"
                style={{ padding: 12, display: 'flex', gap: 10, cursor: 'pointer' }}
              >
                <input
                  type="radio"
                  name="method"
                  checked={method === 'card_installments'}
                  onChange={() => setMethod('card_installments')}
                />
                <span style={{ flex: 1 }}>
                  <strong>Cartão parcelado — 2 a 12× sem juros</strong>
                  <div style={{ fontSize: 'var(--micro)', color: 'var(--tinta-2)' }}>
                    processado por Stripe ou Mercado Pago
                  </div>
                  {method === 'card_installments' && (
                    <select
                      aria-label="Número de parcelas"
                      value={installments}
                      onChange={(e) => setInstallments(Number(e.target.value))}
                      style={{ marginTop: 8, width: 'auto' }}
                    >
                      {Array.from({ length: 11 }, (_, idx) => idx + 2).map((n) => (
                        <option key={n} value={n}>
                          {n}× de {formatBrl(Math.round(totalCents / n))}
                        </option>
                      ))}
                    </select>
                  )}
                </span>
              </label>
            )}

            <label
              className="ima"
              style={{ padding: 12, display: 'flex', gap: 10, cursor: 'pointer' }}
            >
              <input
                type="radio"
                name="method"
                checked={method === 'partial_50'}
                onChange={() => setMethod('partial_50')}
              />
              <span>
                <strong>Metade agora, metade depois</strong>
                <div style={{ fontSize: 'var(--micro)', color: 'var(--tinta-2)' }}>
                  {formatBrl(Math.ceil(totalCents / 2))} hoje e o restante em 15 dias — sem juros
                </div>
              </span>
            </label>
          </div>

          <div
            style={{
              marginTop: 20,
              paddingTop: 14,
              borderTop: '1.5px dashed var(--traco)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div>
              <div style={{ fontSize: 'var(--micro)', color: 'var(--tinta-2)' }}>
                Total selecionado
              </div>
              <strong className="tab" style={{ fontSize: 'var(--sub)' }}>
                {formatBrl(totalCents)}
              </strong>
            </div>
            <button
              type="button"
              className="btn btn-primario"
              disabled={!hasChange}
              onClick={() => setConfirmOpen(true)}
            >
              {t(locale, 'billing.confirm')}
            </button>
          </div>
        </section>
      </div>

      <Modal
        open={confirmOpen}
        title="Confirmar alteração de plano?"
        onClose={() => setConfirmOpen(false)}
      >
        <p>
          Você escolheu o plano <strong>{chosenPlan.name}</strong> (
          {cycle === 'annual' ? 'anual' : 'mensal'}) no valor de{' '}
          <strong>{formatBrl(totalCents)}</strong>.
        </p>
        <div className="dialog-acoes">
          <button type="button" className="btn btn-fantasma" onClick={() => setConfirmOpen(false)}>
            Revisar
          </button>
          <button type="button" className="btn btn-primario" onClick={() => void confirmCheckout()}>
            Confirmar
          </button>
        </div>
      </Modal>

      <ReceiptModal invoice={receiptInvoice} onClose={() => setReceiptInvoice(null)} />
    </div>
  );
}
