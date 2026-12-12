import type { MouseEvent, ReactNode } from 'react';
import { PLANS } from '../../../../src/billing/plans.js';
import { ChannelIcon } from '../../components/Icons.js';
import type { LandingCopy } from '../../i18n/landing.js';
import type { Locale } from '../../i18n/messages.js';

export type Go = (path: string) => (e: MouseEvent) => void;

function Heading({ children }: { children: string }): ReactNode {
  return (
    <>
      <h2>{children}</h2>
      <span className="traco" />
    </>
  );
}

export function Channels({ copy }: { copy: LandingCopy }): ReactNode {
  return (
    <section id="canais">
      <Heading>{copy.channelsTitle}</Heading>
      <ul className="canais-faixa">
        {copy.channels.map((channel) => (
          <li key={channel.kind} className="ima" data-canal={channel.kind}>
            <span className="pino">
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
      <Heading>{copy.howTitle}</Heading>
      <ol className="passos-lousa">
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
      <Heading>{copy.plansTitle}</Heading>
      <p className="secao-intro">{copy.plansIntro}</p>
      <div className="planos">
        {Object.values(PLANS).map((plan) => (
          <div key={plan.id} className={`plano ima ${plan.id === 'estudio' ? 'selecionado' : ''}`}>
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
  return (
    <section id="perguntas">
      <Heading>{copy.faqTitle}</Heading>
      <div className="perguntas">
        {copy.faq.map((item) => (
          <details key={item.q} className="ima">
            <summary>{item.q}</summary>
            <p>{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
