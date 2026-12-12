import { useState, type ReactNode } from 'react';
import { Selo } from '../../components/Selo.js';
import { AvatarLead } from '../../components/Controles.js';
import { ChannelIcon, SearchIcon } from '../../components/Icons.js';
import { channelLabel, formatElapsed } from '../../lib/format.js';
import { t, type Locale } from '../../i18n/messages.js';
import type { LeadItem } from '../FunnelPage.js';

interface LeadListProps {
  leads: LeadItem[] | null;
  selectedId: string;
  locale: Locale;
  onSelect: (id: string) => void;
}

export function LeadList({ leads, selectedId, locale, onSelect }: LeadListProps): ReactNode {
  const [query, setQuery] = useState('');
  const [onlyHuman, setOnlyHuman] = useState(false);
  const term = query.trim().toLowerCase();
  const humanCount = leads?.filter((l) => l.needsHuman === 1).length ?? 0;
  const visible = (leads ?? []).filter(
    (l) =>
      (!onlyHuman || l.needsHuman === 1) &&
      (l.name.toLowerCase().includes(term) || channelLabel(l.channel).toLowerCase().includes(term)),
  );

  return (
    <aside className="conv-lista">
      <span className="busca">
        <SearchIcon />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t(locale, 'conv.search')}
          aria-label={t(locale, 'conv.search')}
        />
      </span>

      <button
        type="button"
        className={`filtro-humano conv-filtro ${onlyHuman ? 'ativo' : ''}`}
        aria-pressed={onlyHuman}
        onClick={() => setOnlyHuman((v) => !v)}
      >
        <span>{t(locale, 'funnel.needsHuman')}</span>
        {humanCount > 0 ? (
          <Selo tom="falha">{humanCount}</Selo>
        ) : (
          <span className="chip">{humanCount}</span>
        )}
      </button>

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
              <time dateTime={lead.lastMessageAt}>{formatElapsed(lead.lastMessageAt)}</time>
            </span>
            <span className="canal">
              <ChannelIcon kind={lead.channel} />
              {channelLabel(lead.channel)}
            </span>
            {lead.summary && <span className="conv-resumo">{lead.summary}</span>}
            {lead.needsHuman === 1 && <Selo tom="falha">Passou para o time</Selo>}
          </button>
        ))}
        {leads !== null && visible.length === 0 && (
          <p className="conv-vazio">Nenhuma conversa com esses filtros.</p>
        )}
      </div>
    </aside>
  );
}
