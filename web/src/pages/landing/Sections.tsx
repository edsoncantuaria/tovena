import { useState, type ReactNode } from 'react';
import { Minus, Plus } from 'lucide-react';
import { PLANS } from '../../../../src/billing/plans.js';
import { ChannelIcon } from '../../components/Icons.js';
import type { LandingCopy } from '../../i18n/landing.js';
import type { Locale } from '../../i18n/messages.js';
import type { Go } from './Hero.js';
import { useInView } from './motion.js';

/** Funil em cinco etapas; as fichas de exemplo assentam uma a uma ao entrar na tela. */
export function FunnelSection({ copy }: { copy: LandingCopy }): ReactNode {
  const [ref, seen] = useInView<HTMLDivElement>();
  const { funnel } = copy;
  return (
    <section className="lp-funil" id="funil" ref={ref} data-visto={seen}>
      <div className="lp-secao-cab">
        <h2>{funnel.title}</h2>
        <p>{funnel.intro}</p>
      </div>
      <ol className="lp-etapas">
        {funnel.stages.map((stage, i) => (
          <li key={stage.name} data-perdida={i === 4} style={{ '--n': i } as React.CSSProperties}>
            <span className="lp-numero mono">{String(i + 1).padStart(2, '0')}</span>
            <h3>{stage.name}</h3>
            <p>{stage.line}</p>
            {i < 4 && <span className="lp-ficha-exemplo">{funnel.sampleLeads[i]}</span>}
          </li>
        ))}
      </ol>
      <div className="lp-tres">
        {funnel.rows.map((row) => (
          <div key={row.title}>
            <h3>{row.title}</h3>
            <p>{row.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Canais como linhas tipográficas, não grade de cards. */
export function Channels({ copy }: { copy: LandingCopy }): ReactNode {
  return (
    <section className="lp-canais" id="canais">
      <h2>{copy.channelsTitle}</h2>
      <ul>
        {copy.channels.map((channel, i) => (
          <li key={channel.kind} data-canal-linha={channel.kind}>
            <span className="lp-numero mono">{String(i + 1).padStart(2, '0')}</span>
            <strong>
              <ChannelIcon kind={channel.kind} size={22} />
              {channel.name}
            </strong>
            <p>{channel.desc}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Planos reais do código, em linhas de tabela. */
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
    <section className="lp-planos" id="planos">
      <div className="lp-secao-cab">
        <h2>{copy.plansTitle}</h2>
        <p>{copy.plansIntro}</p>
      </div>
      <div className="lp-planos-lista">
        {Object.values(PLANS).map((plan) => (
          <article key={plan.id} className="lp-plano" data-destaque={plan.id === 'estudio'}>
            <h3>{plan.name}</h3>
            <span className="price mono">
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
    <section className="lp-perguntas" id="perguntas">
      <h2>{copy.faqTitle}</h2>
      <div className="lp-perguntas-lista">
        {copy.faq.map((item, i) => (
          <div key={item.q} className="lp-pergunta" data-aberta={aberta === i}>
            <button
              type="button"
              className="pergunta-botao"
              aria-expanded={aberta === i}
              onClick={() => setAberta(aberta === i ? -1 : i)}
            >
              <span>{item.q}</span>
              {aberta === i ? (
                <Minus size={18} aria-hidden="true" />
              ) : (
                <Plus size={18} aria-hidden="true" />
              )}
            </button>
            {aberta === i && <p>{item.a}</p>}
          </div>
        ))}
      </div>
    </section>
  );
}
