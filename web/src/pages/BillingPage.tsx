import { useEffect, useState, type ReactNode } from 'react';
import { Modal } from '../components/Modal.js';
import { SearchIcon } from '../components/Icons.js';
import { apiFetch, formatBrl } from '../lib/api.js';
import { t, type Locale } from '../i18n/messages.js';

interface PlanInfo {
  id: 'base' | 'estudio' | 'rede';
  name: string;
  monthlyCents: number;
  annualCents: number;
  maxChannels: number;
  maxConversationsPerMonth: number;
  features: Record<string, string[]>;
}

interface InvoiceInfo {
  id: string;
  receiptNumber: string;
  planId: string;
  billingCycle: string;
  amountCents: number;
  paymentMethod: string;
  installments: number;
  paidCents: number;
  remainingCents: number;
  secondDueAt: string | null;
  status: string;
  dueAt: string;
  paidAt: string | null;
}

interface BillingData {
  currentPlan: PlanInfo;
  billingCycle: 'monthly' | 'annual';
  usage: { conversations: number; maxConversations: number; activeChannels: number; maxChannels: number };
  plans: PlanInfo[];
  invoices: InvoiceInfo[];
}

export function BillingPage({ locale }: { locale: Locale }): ReactNode {
  const [data, setData] = useState<BillingData | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<'base' | 'estudio' | 'rede'>('estudio');
  const [cycle, setCycle] = useState<'monthly' | 'annual'>('monthly');
  const [method, setMethod] = useState<'pix' | 'card_installments' | 'partial_50'>('pix');
  const [installments, setInstallments] = useState(12);
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [receiptInvoice, setReceiptInvoice] = useState<InvoiceInfo | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function loadBilling(): Promise<void> {
    const res = await apiFetch<BillingData>('/api/billing');
    setData(res);
    setSelectedPlan(res.currentPlan.id);
    setCycle(res.billingCycle);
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
    try {
      const res = await apiFetch<{ invoice: InvoiceInfo }>('/api/billing/checkout', {
        method: 'POST',
        body: JSON.stringify({
          planId: selectedPlan,
          billingCycle: cycle,
          paymentMethod: method,
          installments: method === 'card_installments' ? installments : 1,
          provider: 'mercadopago',
        }),
      });
      setConfirmOpen(false);
      setReceiptInvoice(res.invoice);
      await loadBilling();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao atualizar plano.');
    }
  }

  async function retryInvoice(id: string): Promise<void> {
    await apiFetch(`/api/billing/invoices/${id}/retry`, { method: 'POST' });
    await loadBilling();
  }

  const visibleInvoices = data.invoices.filter(
    (inv) =>
      inv.receiptNumber.toLowerCase().includes(invoiceSearch.toLowerCase()) ||
      inv.paymentMethod.toLowerCase().includes(invoiceSearch.toLowerCase()) ||
      inv.status.toLowerCase().includes(invoiceSearch.toLowerCase()),
  );

  const convRatio = Math.min(1, data.usage.conversations / Math.max(1, data.usage.maxConversations));
  const chanRatio = Math.min(1, data.usage.activeChannels / Math.max(1, data.usage.maxChannels));

  return (
    <div>
      <div className="cabeca-pagina">
        <div>
          <h1>{t(locale, 'billing.title')}</h1>
          <p className="sub">Plano atual, consumo do ciclo e histórico de faturas.</p>
        </div>
      </div>

      <div className="cobranca-grid">
        <div>
          <section className="secao-config">
            <h2>Plano atual</h2>
            <p style={{ color: 'var(--tinta-2)', fontSize: 'var(--pequeno)', margin: '4px 0 12px' }}>
              Ciclo {data.billingCycle === 'annual' ? 'anual' : 'mensal'}
            </p>
            <span className="chip chip-tinta">
              {data.currentPlan.name} · {formatBrl(data.currentPlan.monthlyCents)}/mês
            </span>

            <div className="barra-uso">
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--pequeno)', fontWeight: 600 }}>
                <span>Conversas do ciclo</span>
                <strong className="tab">
                  {data.usage.conversations} de {data.usage.maxConversations}
                </strong>
              </div>
              <div className="pista-uso">
                <div className={`preenchido ${convRatio >= 1 ? 'no-limite' : ''}`} style={{ transform: `scaleX(${convRatio})` }} />
              </div>
            </div>

            <div className="barra-uso">
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--pequeno)', fontWeight: 600 }}>
                <span>Canais ligados</span>
                <strong className="tab">
                  {data.usage.activeChannels} de {data.usage.maxChannels > 20 ? 'ilimitados' : data.usage.maxChannels}
                </strong>
              </div>
              <div className="pista-uso">
                <div className={`preenchido ${chanRatio >= 1 ? 'no-limite' : ''}`} style={{ transform: `scaleX(${chanRatio})` }} />
              </div>
            </div>
          </section>

          <section className="secao-config">
            <h2>Faturas</h2>
            <p style={{ color: 'var(--tinta-2)', fontSize: 'var(--pequeno)', margin: '4px 0 12px' }}>
              Role para ver todo o histórico · comprovante por fatura
            </p>
            <span className="busca" style={{ maxWidth: 320, marginBottom: 10 }}>
              <SearchIcon />
              <input
                type="text"
                value={invoiceSearch}
                onChange={(e) => setInvoiceSearch(e.target.value)}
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
                      {inv.status === 'partial' && <span className="chip chip-aguardando">parcial (50%)</span>}
                      {inv.status === 'failed' && <span className="chip chip-falha">falhou</span>}
                    </span>
                    <span>
                      {inv.status === 'failed' ? (
                        <button type="button" className="btn btn-contorno" onClick={() => void retryInvoice(inv.id)}>
                          Tentar de novo
                        </button>
                      ) : (
                        <button type="button" className="btn btn-contorno" onClick={() => setReceiptInvoice(inv)}>
                          Comprovante
                        </button>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        <section className="secao-config">
          <h2>Trocar de plano</h2>
          <div style={{ display: 'flex', gap: 8, margin: '12px 0 16px' }} role="group" aria-label="Periodicidade">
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
                  <span style={{ fontWeight: 800, fontSize: 'var(--pequeno)', color: 'var(--tinta-2)' }}>{p.name}</span>
                  <span className="price" style={{ fontSize: 'var(--h3)', fontWeight: 800 }}>
                    {formatBrl(price)}
                    <small style={{ fontSize: 'var(--micro)', color: 'var(--tinta-2)' }}>
                      /{cycle === 'annual' ? 'ano' : 'mês'}
                    </small>
                  </span>
                  {p.id === data.currentPlan.id && <span className="chip">plano atual</span>}
                  <ul>
                    {(p.features['pt-BR'] ?? []).map((f) => <li key={f}>– {f}</li>)}
                  </ul>
                </label>
              );
            })}
          </div>

          <div style={{ marginTop: 20, display: 'grid', gap: 10 }}>
            <h3 style={{ fontSize: 'var(--sub)' }}>Forma de pagamento</h3>

            <label className="ima" style={{ padding: 12, display: 'flex', gap: 10, cursor: 'pointer' }}>
              <input type="radio" name="method" checked={method === 'pix'} onChange={() => setMethod('pix')} />
              <span>
                <strong>Pix à vista</strong>
                <div style={{ fontSize: 'var(--micro)', color: 'var(--tinta-2)' }}>
                  cai na hora, renovação automática no próximo ciclo
                </div>
              </span>
            </label>

            {cycle === 'annual' && (
              <label className="ima" style={{ padding: 12, display: 'flex', gap: 10, cursor: 'pointer' }}>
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

            <label className="ima" style={{ padding: 12, display: 'flex', gap: 10, cursor: 'pointer' }}>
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

          {errorMsg && <div className="erro-campo" role="alert" style={{ marginTop: 10 }}>{errorMsg}</div>}

          <div style={{ marginTop: 20, paddingTop: 14, borderTop: '1.5px dashed var(--traco)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: 'var(--micro)', color: 'var(--tinta-2)' }}>Total selecionado</div>
              <strong className="tab" style={{ fontSize: 'var(--sub)' }}>{formatBrl(totalCents)}</strong>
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

      <Modal open={confirmOpen} title="Confirmar alteração de plano?" onClose={() => setConfirmOpen(false)}>
        <p>
          Você escolheu o plano <strong>{chosenPlan.name}</strong> ({cycle === 'annual' ? 'anual' : 'mensal'}) no valor de{' '}
          <strong>{formatBrl(totalCents)}</strong>.
        </p>
        <div className="dialog-acoes">
          <button type="button" className="btn btn-fantasma" onClick={() => setConfirmOpen(false)}>Revisar</button>
          <button type="button" className="btn btn-primario" onClick={() => void confirmCheckout()}>Confirmar</button>
        </div>
      </Modal>

      <Modal
        open={Boolean(receiptInvoice)}
        title={`Comprovante · ${receiptInvoice?.receiptNumber ?? ''}`}
        onClose={() => setReceiptInvoice(null)}
      >
        {receiptInvoice && (
          <dl style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '8px 20px', fontSize: 'var(--pequeno)' }}>
            <dt style={{ color: 'var(--tinta-2)' }}>Plano</dt>
            <dd style={{ margin: 0, textAlign: 'right', fontWeight: 700 }}>{receiptInvoice.planId}</dd>
            <dt style={{ color: 'var(--tinta-2)' }}>Valor total</dt>
            <dd style={{ margin: 0, textAlign: 'right', fontWeight: 700 }} className="tab">
              {formatBrl(receiptInvoice.amountCents)}
            </dd>
            <dt style={{ color: 'var(--tinta-2)' }}>Pago agora</dt>
            <dd style={{ margin: 0, textAlign: 'right', fontWeight: 700 }} className="tab">
              {formatBrl(receiptInvoice.paidCents)}
            </dd>
            {receiptInvoice.remainingCents > 0 && (
              <>
                <dt style={{ color: 'var(--tinta-2)' }}>Restante em 15 dias</dt>
                <dd style={{ margin: 0, textAlign: 'right', fontWeight: 700 }} className="tab">
                  {formatBrl(receiptInvoice.remainingCents)}
                </dd>
              </>
            )}
          </dl>
        )}
        <div className="dialog-acoes" style={{ marginTop: 16 }}>
          <button type="button" className="btn btn-contorno" onClick={() => setReceiptInvoice(null)}>Fechar</button>
        </div>
      </Modal>
    </div>
  );
}

function formatShortDate(iso: string): string {
  const parts = iso.slice(0, 10).split('-');
  return `${parts[2] ?? '01'}/${parts[1] ?? '01'}/${parts[0] ?? '2026'}`;
}
