import { useState, type MouseEvent, type ReactNode } from 'react';
import { PLANS } from '../../../../src/billing/plans.js';
import { ChannelIcon } from '../../components/Icons.js';
import type { LandingCopy } from '../../i18n/landing.js';
import type { Locale } from '../../i18n/messages.js';

export type Go = (path: string) => (e: MouseEvent) => void;

export function Channels({ copy }: { copy: LandingCopy }): ReactNode {
  return (
    <section id="canais">
      <h2>{copy.channelsTitle}</h2>
      <ul className="canais-faixa">
        {copy.channels.map((channel) => (
          <li key={channel.kind} data-canal={channel.kind}>
            <span className="canal">
              <ChannelIcon kind={channel.kind} />
              {channel.name}
            </span>
            <p>{channel.desc}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Steps({ copy }: { copy: LandingCopy }): ReactNode {
  return (
    <section id="como">
      <h2>{copy.howTitle}</h2>
      <ol className="etapas-produto">
        {copy.steps.map((step) => (
          <li key={step.title}>
            <h3>{step.title}</h3>
            <p>{step.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Plans({
  copy,
  locale,
  go,
}: {
  copy: LandingCopy;
  locale: Locale;
  go: Go;
}): ReactNode {
  return (
    <section id="planos">
      <h2>{copy.plansTitle}</h2>
      <p className="secao-intro">{copy.plansIntro}</p>
      <div className="planos">
        {Object.values(PLANS).map((plan) => (
          <div
            key={plan.id}
            className={`plano painel ${plan.id === 'estudio' ? 'selecionado' : ''}`}
          >
            <strong>{plan.name}</strong>
            <span className="price">
              R$ {plan.monthlyCents / 100}
              <small>{copy.perMonth}</small>
            </span>
            <ul>
              {plan.features[locale].map((feature) => (
                <li key={feature}>– {feature}</li>
              ))}
            </ul>
            <a
              className={`btn ${plan.id === 'estudio' ? 'btn-primario' : 'btn-contorno'}`}
              href="/cadastro"
              onClick={go('/cadastro')}
            >
              {copy.startWith(plan.name)}
            </a>
          </div>
        ))}
      </div>
    </section>
  );
}

export function Faq({ copy }: { copy: LandingCopy }): ReactNode {
  const [aberta, setAberta] = useState(0);
  return (
    <section id="perguntas">
      <h2>{copy.faqTitle}</h2>
      <div className="perguntas">
        {copy.faq.map((item, i) => (
          <div key={item.q} className="painel">
            <button
              type="button"
              className="pergunta-botao"
              aria-expanded={aberta === i}
              onClick={() => setAberta(aberta === i ? -1 : i)}
            >
              <span>{item.q}</span>
              <span className="pergunta-sinal" aria-hidden="true">
                {aberta === i ? '−' : '+'}
              </span>
            </button>
            {aberta === i && <p>{item.a}</p>}
          </div>
        ))}
      </div>
    </section>
  );
}
