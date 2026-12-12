import { useState, type ReactNode } from 'react';
import { InfoIcon } from '../../components/Icons.js';
import { Selo } from '../../components/Selo.js';
import type { LandingCopy } from '../../i18n/landing.js';
import type { Locale } from '../../i18n/messages.js';
import type { DemoEntry } from './useDemoChat.js';

function latencyLabel(ms: number, locale: Locale, copy: LandingCopy['demo']): string {
  const duration =
    ms < 1000
      ? `${ms} ms`
      : `${(ms / 1000).toLocaleString(locale, { maximumFractionDigits: 1 })} s`;
  return ` · ${copy.repliedIn(duration)}`;
}

export function DemoBubble({
  entry,
  locale,
  copy,
}: {
  entry: DemoEntry;
  locale: Locale;
  copy: LandingCopy['demo'];
}): ReactNode {
  const [open, setOpen] = useState(false);

  if (entry.kind === 'indisponivel' || entry.kind === 'recebida') {
    return (
      <div className="aviso-demo" role="status">
        {entry.kind === 'indisponivel' ? (
          <>
            <Selo tom="falha">{copy.unavailableBadge}</Selo>
            <span>{copy.unavailable}</span>
          </>
        ) : (
          <Selo tom="aguardando">{copy.received}</Selo>
        )}
      </div>
    );
  }

  const source = entry.kind === 'agente' ? entry.source : undefined;
  return (
    <div className={`msg ${entry.kind === 'cliente' ? 'msg-lead' : 'msg-agente'}`}>
      <div>{entry.text}</div>
      {source && (
        <div style={{ position: 'relative' }}>
          <button
            type="button"
            className="fonte-chip"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
          >
            {copy.sourceLabel}: {source.title} <InfoIcon />
          </button>
          {open && (
            <div className="popover-box" role="note">
              <div className="popover-titulo">{source.title}</div>
              <div>{source.excerpt}</div>
            </div>
          )}
        </div>
      )}
      <time>
        {entry.time}
        {entry.kind === 'agente' &&
          entry.latencyMs > 0 &&
          latencyLabel(entry.latencyMs, locale, copy)}
      </time>
    </div>
  );
}
