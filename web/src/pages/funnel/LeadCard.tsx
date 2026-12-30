import type { ReactNode } from 'react';
import { Ellipsis } from 'lucide-react';
import { AvatarLead } from '../../components/Controles.js';
import { ChannelIcon } from '../../components/Icons.js';
import { Menu } from '../../components/Menu.js';
import { channelLabel, formatBrl } from '../../lib/format.js';
import { nextStep, type LeadItem } from '../../lib/leads.js';
import { useLocale, useT } from '../../i18n/messages.js';

interface Props {
  lead: LeadItem;
  recent: boolean;
  onOpen: () => void;
  onThread: () => void;
  onAdvance: () => void;
  onResume: () => void;
  onLost: () => void;
}

export function LeadCard(props: Props): ReactNode {
  const { lead } = props;
  const t = useT();
  const locale = useLocale();
  const step = nextStep(lead.stage);
  const stepLabel =
    step?.kind === 'schedule'
      ? t('lead.schedule')
      : step?.stage === 'cliente'
        ? t('funnel.won')
        : t('funnel.advance');

  return (
    <article className={`painel painel-interativo cartao-lead${props.recent ? ' realce' : ''}`}>
      <div className="cartao-topo">
        <button type="button" className="nome nome-com-foto cartao-abre" onClick={props.onOpen}>
          <AvatarLead nome={lead.name} foto={lead.photoUrl} />
          <span className="cartao-titulo">
            <span className="cartao-nome">{lead.name}</span>
            {lead.needsHuman === 1 && <span className="ponto-humano" aria-hidden="true" />}
          </span>
        </button>
        <Menu
          rotulo={`${t('funnel.actions')} ${lead.name}`}
          classeBotao="btn btn-fantasma menu-btn"
          botao={<Ellipsis size={18} aria-hidden="true" />}
        >
          {(fechar) => {
            const agir = (acao: () => void) => () => {
              fechar();
              acao();
            };
            return (
              <>
                <button type="button" role="menuitem" onClick={agir(props.onThread)}>
                  {t('funnel.openThread')}
                </button>
                {step && (
                  <button type="button" role="menuitem" onClick={agir(props.onAdvance)}>
                    {stepLabel}
                  </button>
                )}
                {lead.stage === 'perdida' ? (
                  <button type="button" role="menuitem" onClick={agir(props.onResume)}>
                    {t('funnel.resume')}
                  </button>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    className="danger"
                    onClick={agir(props.onLost)}
                  >
                    {t('funnel.lost')}
                  </button>
                )}
              </>
            );
          }}
        </Menu>
      </div>
      <div className="cartao-meta">
        <span className="canal" data-canal={lead.channel}>
          <ChannelIcon kind={lead.channel} />
          <span>{channelLabel(lead.channel, locale)}</span>
        </span>
        <span className="cartao-valor tab">{formatBrl(lead.estimatedValueCents)}</span>
      </div>
    </article>
  );
}
