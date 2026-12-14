import { useState, type MouseEvent, type ReactNode } from 'react';
import { PLANS } from '../../../../src/billing/plans.js';
import { ChannelIcon } from '../../components/Icons.js';
import { MorphIcon } from 'morphicons/react';
import type { LandingCopy } from '../../i18n/landing.js';
import type { Locale } from '../../i18n/messages.js';

export type Go = (path: string) => (e: MouseEvent) => void;

/** Canais como etiquetas de origem: linhas com ícone + nome, não grade de cards. */
export function Channels({ copy }: { copy: LandingCopy }): ReactNode {
  return (
    <section id="canais">
      <h2>{copy.channelsTitle}</h2>
      <ul className="canais-linha">
        {copy.channels.map((channel) => (
          <li key={channel.kind} data-canal={channel.kind}>
            <span className="canal canal-origem">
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

/** Como funciona: trechos do dia empilhados na espinha, não colunas. */
export function Steps({ copy }: { copy: LandingCopy }): ReactNode {
  return (
    <section id="como">
      <h2>{copy.howTitle}</h2>
      <ol className="etapas-dia">
        {copy.steps.map((step, i) => (
          <li key={step.title}>
            <span className="etapa-marca" aria-hidden="true">
              {i + 1}
            </span>
            <div>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Planos reais do código, em linhas de lista — um por negócio. */
export function Plans({
  copy,
  locale,
  go,
}: {
  copy: LandingCopy;
  locale: Locale;
  go: Go;
}): ReactNode {
  void locale;
  return (
    <section id="planos">
      <h2>{copy.plansTitle}</h2>
      <p className="secao-intro">{copy.plansIntro}</p>
      <div className="planos-dia">
        {Object.values(PLANS).map((plan) => (
          <article
            key={plan.id}
            className={`plano-linha ${plan.id === 'estudio' ? 'destaque' : ''}`}
          >
            <h3>{plan.name}</h3>
            <span className="price">
              R$ {plan.monthlyCents / 100}
              <small>{copy.perMonth}</small>
            </span>
            <ul>
              {plan.features[locale].map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
            <a className="btn btn-contorno" href="/cadastro" onClick={go('/cadastro')}>
              {copy.startWith(plan.name)}
            </a>
          </article>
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
              <MorphIcon
                className="pergunta-sinal"
                icon={aberta === i ? 'M5 12h14' : 'M12 5v14M5 12h14'}
                size={16}
                strokeWidth={2}
                reducedMotion="user"
                aria-hidden="true"
              />
            </button>
            {aberta === i && <p>{item.a}</p>}
          </div>
        ))}
      </div>
    </section>
  );
}
