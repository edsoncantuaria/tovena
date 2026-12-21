import type { ReactNode } from 'react';
import { Selo } from '../../components/Selo.js';
import { formatBrl } from '../../lib/format.js';
import { useT } from '../../i18n/messages.js';
import type { BillingData } from './types.js';

function Meter({
  label,
  used,
  max,
}: {
  label: string;
  used: number;
  max: number | null;
}): ReactNode {
  const t = useT();
  const ratio = max === null ? 0 : Math.min(1, used / Math.max(1, max));
  return (
    <div className="medidor">
      <span>
        {label}{' '}
        {ratio >= 1 ? (
          <Selo tom="falha">{t('billing.limitReached')}</Selo>
        ) : ratio >= 0.75 ? (
          <Selo tom="aguardando">{t('billing.nearLimit')}</Selo>
        ) : null}
      </span>
      <strong className="tab">
        {t('billing.usedOf', { used, max: max ?? t('billing.unlimited') })}
      </strong>
      <div className="pista-uso">
        <div
          className={`preenchido ${ratio >= 1 ? 'no-limite' : ratio >= 0.75 ? 'perto' : ''}`}
          style={{ transform: `scaleX(${ratio})` }}
        />
      </div>
    </div>
  );
}

export function UsageCard({ data }: { data: BillingData }): ReactNode {
  const t = useT();
  const { currentPlan, billingCycle, usage } = data;
  const annual = billingCycle === 'annual';
  return (
    <section className="secao-config cob-resumo" aria-labelledby="plano-atual">
      <div>
        <h2 id="plano-atual">{t('billing.plan', { name: currentPlan.name })}</h2>
        <p className="tab">
          {formatBrl(annual ? currentPlan.annualCents : currentPlan.monthlyCents)}
          {annual ? t('billing.perYear') : t('billing.perMonth')}
        </p>
      </div>
      <Meter
        label={t('billing.conversations')}
        used={usage.conversations}
        max={usage.maxConversations}
      />
      <Meter
        label={t('billing.channelsOn')}
        used={usage.activeChannels}
        max={usage.maxChannels > 20 ? null : usage.maxChannels}
      />
    </section>
  );
}
