import type { ReactNode } from 'react';
import { Selo } from '../../components/Selo.js';
import { formatBrl } from '../../lib/format.js';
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
  const ratio = max === null ? 0 : Math.min(1, used / Math.max(1, max));
  return (
    <div className="medidor">
      <span>
        {label}{' '}
        {ratio >= 1 ? (
          <Selo tom="falha">Limite atingido</Selo>
        ) : ratio >= 0.75 ? (
          <Selo tom="aguardando">Perto do limite</Selo>
        ) : null}
      </span>
      <strong className="tab">
        {used} de {max ?? 'ilimitados'}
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
  const { currentPlan, billingCycle, usage } = data;
  const annual = billingCycle === 'annual';
  return (
    <section className="secao-config cob-resumo" aria-labelledby="plano-atual">
      <div>
        <h2 id="plano-atual">Plano {currentPlan.name}</h2>
        <p className="tab">
          {formatBrl(annual ? currentPlan.annualCents : currentPlan.monthlyCents)}
          {annual ? ' por ano' : ' por mês'}
        </p>
      </div>
      <Meter label="Conversas" used={usage.conversations} max={usage.maxConversations} />
      <Meter
        label="Canais ligados"
        used={usage.activeChannels}
        max={usage.maxChannels > 20 ? null : usage.maxChannels}
      />
    </section>
  );
}
