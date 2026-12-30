import { useState, type ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { PLANS } from '../../../../src/billing/plans.js';
import type { LandingCopy } from '../../i18n/landing.js';
import type { Locale } from '../../i18n/messages.js';
import type { Go } from './Hero.js';
import { Surge } from './Surge.js';

/** Funil em cinco etapas, num trilho numerado. */
export function FunnelSection({ copy }: { copy: LandingCopy }): ReactNode {
  const { funnel } = copy;
  return (
    <section className="lp-secao lp-funil" id="funil">
      <div className="lp-conteudo">
        <Surge className="lp-secao-cab">
          <p className="rotulo-mono">{funnel.eyebrow}</p>
          <h2>{funnel.title}</h2>
          <p>{funnel.intro}</p>
        </Surge>
        <ol className="lp-etapas">
          {funnel.stages.map((stage, i) => (
            <Surge as="li" key={stage.name} ordem={i} data-perdida={i === 4}>
              <span className="lp-numero">{String(i + 1).padStart(2, '0')}</span>
              <h3>{stage.name}</h3>
              <p>{stage.line}</p>
              {i < 4 && <span className="lp-ficha-exemplo">{funnel.sampleLeads[i]}</span>}
            </Surge>
          ))}
        </ol>
        <div className="lp-tres">
          {funnel.rows.map((row, i) => (
            <Surge key={row.title} ordem={i}>
              <h3>{row.title}</h3>
              <p>{row.body}</p>
            </Surge>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Canais como linhas tipográficas, não grade de cards. */
export function Channels({ copy }: { copy: LandingCopy }): ReactNode {
  return (
    <section className="lp-secao lp-canais" id="canais">
      <div className="lp-conteudo">
        <Surge as="h2">{copy.channelsTitle}</Surge>
        <ul>
          {copy.channels.map((channel, i) => (
            <Surge as="li" key={channel.kind} ordem={i} data-canal={channel.kind}>
              <strong>
                <i aria-hidden="true" />
                {channel.name}
              </strong>
              <p>{channel.desc}</p>
            </Surge>
          ))}
        </ul>
      </div>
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
    <section className="lp-secao lp-planos" id="planos">
      <div className="lp-conteudo">
        <Surge className="lp-secao-cab">
          <h2>{copy.plansTitle}</h2>
          <p>{copy.plansIntro}</p>
        </Surge>
        <div className="lp-planos-lista">
          {Object.values(PLANS).map((plan, i) => {
            const destaque = plan.id === 'estudio';
            return (
              <Surge
                as="article"
                key={plan.id}
                ordem={i}
                className="lp-plano"
                data-destaque={destaque}
              >
                {destaque && <span className="lp-etiqueta rotulo-mono">{copy.planHighlight}</span>}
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
                <a
                  className={destaque ? 'btn btn-primario' : 'btn btn-contorno'}
                  href="/cadastro"
                  onClick={go('/cadastro')}
                >
                  {copy.startWith(plan.name)}
                </a>
              </Surge>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function Faq({ copy }: { copy: LandingCopy }): ReactNode {
  const [aberta, setAberta] = useState(0);
  return (
    <section className="lp-secao lp-perguntas" id="perguntas">
      <Surge className="lp-conteudo">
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
                <Plus size={18} aria-hidden="true" />
              </button>
              {aberta === i && <p>{item.a}</p>}
            </div>
          ))}
        </div>
      </Surge>
    </section>
  );
}
