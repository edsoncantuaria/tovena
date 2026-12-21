import { useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Selo } from '../../components/Selo.js';
import { AvatarLead, Seletor } from '../../components/Controles.js';
import { ChannelIcon, SearchIcon } from '../../components/Icons.js';
import { channelLabel, formatElapsed } from '../../lib/format.js';
import { CHANNELS, type LeadItem } from '../../lib/leads.js';
import { useLocale, useT } from '../../i18n/messages.js';

interface LeadListProps {
  leads: LeadItem[] | null;
  selectedId: string;
  initialQuery: string;
  onSelect: (id: string) => void;
}

export function LeadList({ leads, selectedId, initialQuery, onSelect }: LeadListProps): ReactNode {
  const t = useT();
  const locale = useLocale();
  const [query, setQuery] = useState(initialQuery);
  const [channel, setChannel] = useState('');
  const [onlyHuman, setOnlyHuman] = useState(false);
  const term = query.trim().toLowerCase();
  const humanCount = leads?.filter((l) => l.needsHuman === 1).length ?? 0;
  const visible = (leads ?? []).filter(
    (l) =>
      (!onlyHuman || l.needsHuman === 1) &&
      (!channel || l.channel === channel) &&
      (l.name.toLowerCase().includes(term) ||
        l.summary.toLowerCase().includes(term) ||
        channelLabel(l.channel, locale).toLowerCase().includes(term)),
  );

  return (
    <aside className="conv-lista">
      <span className="busca">
        <SearchIcon />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('conv.search')}
          aria-label={t('conv.search')}
        />
      </span>
      <Seletor
        label={t('conv.channelFilter')}
        value={channel}
        options={[
          { value: '', label: t('funnel.allChannels') },
          ...CHANNELS.map((c) => ({ value: c, label: channelLabel(c, locale) })),
        ]}
        onChange={setChannel}
      />
      <button
        type="button"
        className={`filtro-humano conv-filtro ${onlyHuman ? 'ativo' : ''}`}
        aria-pressed={onlyHuman}
        onClick={() => setOnlyHuman((v) => !v)}
      >
        <span>{t('funnel.needsHuman')}</span>
        {humanCount > 0 && (
          <>
            <span className="ponto-pendente" aria-hidden="true" />
            <span className="invisivel">{t('funnel.humanPending')}</span>
          </>
        )}
      </button>
      {(channel || query) && (
        <ul className="chips-ativos" aria-label={t('funnel.chipsLabel')}>
          {channel && (
            <li>
              <button
                type="button"
                className="chip-botao ativo"
                aria-label={t('funnel.removeFilter', { name: channelLabel(channel, locale) })}
                onClick={() => setChannel('')}
              >
                {channelLabel(channel, locale)} <X size={12} aria-hidden="true" />
              </button>
            </li>
          )}
          {query && (
            <li>
              <button
                type="button"
                className="chip-botao ativo"
                aria-label={t('funnel.removeFilter', { name: query })}
                onClick={() => setQuery('')}
              >
                “{query}” <X size={12} aria-hidden="true" />
              </button>
            </li>
          )}
        </ul>
      )}

      <div className="lista-conversas">
        {leads === null &&
          [0, 1, 2, 3].map((n) => <div key={n} className="esqueleto conv-esqueleto" />)}
        {visible.map((lead) => (
          <button
            key={lead.id}
            type="button"
            className="item-conversa"
            data-canal={lead.channel}
            aria-current={lead.id === selectedId ? 'true' : undefined}
            onClick={() => onSelect(lead.id)}
          >
            <span className="conv-linha">
              <span className="nome-com-foto">
                <AvatarLead nome={lead.name} foto={lead.photoUrl} />
                <strong className="conv-nome">{lead.name}</strong>
              </span>
              <time dateTime={lead.lastMessageAt}>{formatElapsed(lead.lastMessageAt, locale)}</time>
            </span>
            <span className="canal">
              <ChannelIcon kind={lead.channel} />
              {channelLabel(lead.channel, locale)}
            </span>
            {lead.summary && <span className="conv-resumo">{lead.summary}</span>}
            {lead.needsHuman === 1 && <Selo tom="falha">{t('lead.handedOff')}</Selo>}
          </button>
        ))}
        {leads !== null && visible.length === 0 && (
          <p className="conv-vazio">{t('conv.noMatch')}</p>
        )}
      </div>
    </aside>
  );
}
