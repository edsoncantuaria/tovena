import type { ReactNode } from 'react';
import { formatBrl } from '../../lib/format.js';
import { PROVIDER_LABEL, type Provider } from './types.js';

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
  const half = Math.ceil(props.totalCents / 2);
  const options: Array<{ id: Method; title: string; detail: string }> = [
    { id: 'pix', title: 'Pix à vista', detail: 'cai na hora, confirmado pelo provedor' },
    ...(props.annual
      ? [
          {
            id: 'card_installments' as const,
            title: 'Cartão parcelado — 2 a 12× sem juros',
            detail: 'o parcelamento é escolhido na página do provedor',
          },
        ]
      : []),
    {
      id: 'partial_50',
      title: 'Metade agora, metade depois',
      detail: `${formatBrl(half)} hoje e ${formatBrl(props.totalCents - half)} em 15 dias, sem juros`,
    },
  ];

  return (
    <>
      {props.providers.length > 1 && (
        <div className="provedores" role="group" aria-label="Provedor de pagamento">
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
      <div className="opcoes" role="radiogroup" aria-label="Forma de pagamento">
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
          Parcelar em até
          <select
            value={props.installments}
            onChange={(e) => props.onInstallments(Number(e.target.value))}
          >
            {Array.from({ length: 11 }, (_, index) => index + 2).map((n) => (
              <option key={n} value={n}>
                {n}× de {formatBrl(Math.round(props.totalCents / n))}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}
