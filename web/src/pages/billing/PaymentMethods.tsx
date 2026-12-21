import type { ReactNode } from 'react';
import { formatBrl } from '../../lib/format.js';
import { PROVIDER_LABEL, type Provider } from './types.js';
import { Seletor } from '../../components/Controles.js';
import { useT } from '../../i18n/messages.js';

export type Method = 'pix' | 'card_installments' | 'partial_50';

interface PaymentMethodsProps {
  annual: boolean;
  totalCents: number;
  method: Method;
  onMethod: (method: Method) => void;
  installments: number;
  onInstallments: (count: number) => void;
  providers: Provider[];
  provider: Provider | undefined;
  onProvider: (provider: Provider) => void;
}

export function PaymentMethods(props: PaymentMethodsProps): ReactNode {
  const t = useT();
  const half = Math.ceil(props.totalCents / 2);
  const options: Array<{ id: Method; title: string; detail: string }> = [
    { id: 'pix', title: t('billing.method.pix'), detail: t('billing.method.pixDetail') },
    ...(props.annual
      ? [
          {
            id: 'card_installments' as const,
            title: t('billing.method.card'),
            detail: t('billing.method.cardDetail'),
          },
        ]
      : []),
    {
      id: 'partial_50',
      title: t('billing.method.half'),
      detail: t('billing.method.halfDetail', {
        first: formatBrl(half),
        second: formatBrl(props.totalCents - half),
      }),
    },
  ];

  return (
    <>
      {props.providers.length > 1 && (
        <div className="provedores" role="group" aria-label={t('billing.provider')}>
          {props.providers.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={props.provider === p}
              onClick={() => props.onProvider(p)}
            >
              {PROVIDER_LABEL[p]}
            </button>
          ))}
        </div>
      )}
      <div className="opcoes" role="radiogroup" aria-label={t('billing.payMethod')}>
        {options.map((o) => (
          <label key={o.id} className="opcao">
            <input
              type="radio"
              name="method"
              checked={props.method === o.id}
              onChange={() => props.onMethod(o.id)}
            />
            <span className="opcao-texto">
              <strong>{o.title}</strong>
              <small>{o.detail}</small>
            </span>
          </label>
        ))}
      </div>
      {props.method === 'card_installments' && (
        <label className="parcelas surgir">
          {t('billing.installments')}
          <Seletor
            label={t('billing.installmentsLabel')}
            value={String(props.installments)}
            options={Array.from({ length: 11 }, (_, index) => index + 2).map((n) => ({
              value: String(n),
              label: t('billing.installmentOption', {
                n,
                value: formatBrl(Math.round(props.totalCents / n)),
              }),
            }))}
            onChange={(v) => props.onInstallments(Number(v))}
          />
        </label>
      )}
    </>
  );
}
