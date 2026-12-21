import { useState, type ReactNode } from 'react';
import { Modal } from '../../components/Modal.js';
import { formatBrl } from '../../lib/format.js';
import { useLocale, useT } from '../../i18n/messages.js';
import { PaymentMethods, type Method } from './PaymentMethods.js';
import type { BillingData, Provider } from './types.js';

export interface CheckoutChoice {
  planId: string;
  billingCycle: 'monthly' | 'annual';
  paymentMethod: Method;
  installments: number;
  provider: Provider;
}

export function PlanChange({
  data,
  onCheckout,
}: {
  data: BillingData;
  onCheckout: (choice: CheckoutChoice) => Promise<void>;
}): ReactNode {
  const t = useT();
  const locale = useLocale();
  const [planId, setPlanId] = useState(data.currentPlan.id);
  const [cycle, setCycle] = useState(data.billingCycle);
  const [method, setMethod] = useState<Method>('pix');
  const [installments, setInstallments] = useState(12);
  const [provider, setProvider] = useState<Provider | undefined>(data.providers[0]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const plan = data.plans.find((p) => p.id === planId) ?? data.currentPlan;
  const annual = cycle === 'annual';
  const totalCents = annual ? plan.annualCents : plan.monthlyCents;
  const dueNowCents = method === 'partial_50' ? Math.ceil(totalCents / 2) : totalCents;
  const changed = planId !== data.currentPlan.id || cycle !== data.billingCycle;

  function chooseCycle(next: 'monthly' | 'annual'): void {
    setCycle(next);
    if (next === 'monthly' && method === 'card_installments') setMethod('pix');
  }

  async function confirm(): Promise<void> {
    if (!provider) return;
    setBusy(true);
    await onCheckout({
      planId,
      billingCycle: cycle,
      paymentMethod: method,
      installments: method === 'card_installments' ? installments : 1,
      provider,
    });
    setBusy(false);
    setConfirmOpen(false);
  }

  return (
    <section className="secao-config cob-troca" aria-labelledby="trocar-plano">
      <div className="cob-cab">
        <h2 id="trocar-plano">{t('billing.changePlan')}</h2>

        <div className="segmento" data-lado={cycle} role="group" aria-label={t('billing.cycle')}>
          <button type="button" aria-pressed={!annual} onClick={() => chooseCycle('monthly')}>
            {t('billing.monthly')}
          </button>
          <button type="button" aria-pressed={annual} onClick={() => chooseCycle('annual')}>
            {t('billing.annual')}
          </button>
        </div>
      </div>

      <div className="opcoes" role="radiogroup" aria-label={t('billing.choosePlan')}>
        {data.plans.map((p) => (
          <label key={p.id} className="opcao">
            <input
              type="radio"
              name="plan"
              checked={planId === p.id}
              onChange={() => setPlanId(p.id)}
            />
            <span className="opcao-texto">
              <strong>
                {p.name}
                {p.id === data.currentPlan.id && (
                  <span className="chip">{t('billing.currentPlan')}</span>
                )}
              </strong>
              <small>{(p.features[locale] ?? []).join(' · ')}</small>
            </span>
            <span className="opcao-preco tab">
              {formatBrl(annual ? p.annualCents : p.monthlyCents)}
              <small>/{annual ? t('billing.perYearShort') : t('billing.perMonthShort')}</small>
            </span>
          </label>
        ))}
      </div>

      <h3>{t('billing.payMethod')}</h3>
      <PaymentMethods
        annual={annual}
        totalCents={totalCents}
        method={method}
        onMethod={setMethod}
        installments={installments}
        onInstallments={setInstallments}
        providers={data.providers}
        provider={provider}
        onProvider={setProvider}
      />

      <div className="cob-fecho">
        <div>
          <small>{t('billing.dueNow')}</small>
          <strong key={dueNowCents} className="tab troca-valor">
            {formatBrl(dueNowCents)}
          </strong>
        </div>
        <button
          type="button"
          className="btn btn-primario"
          disabled={!changed || !provider}
          onClick={() => setConfirmOpen(true)}
        >
          {t('billing.confirm')}
        </button>
        {!changed && <p>{t('billing.changeHint')}</p>}
        {!provider && <p>{t('billing.noProvider')}</p>}
      </div>

      <Modal
        open={confirmOpen}
        title={t('billing.confirmTitle')}
        onClose={() => setConfirmOpen(false)}
      >
        <p>
          {t('billing.confirmBody', {
            plan: plan.name,
            cycle: annual ? t('billing.cycleAnnual') : t('billing.cycleMonthly'),
            total: formatBrl(totalCents),
            now: formatBrl(dueNowCents),
          })}
        </p>
        <div className="dialog-acoes">
          <button type="button" className="btn btn-fantasma" onClick={() => setConfirmOpen(false)}>
            {t('billing.review')}
          </button>
          <button
            type="button"
            className="btn btn-primario"
            disabled={busy}
            onClick={() => void confirm()}
          >
            {busy ? t('billing.opening') : t('billing.confirmGo')}
          </button>
        </div>
      </Modal>
    </section>
  );
}
