import { useEffect, useRef, useState, type ReactNode } from 'react';
import { InfoIcon } from '../../components/Icons.js';
import { formatTime } from '../../lib/format.js';
import { INTL_LOCALE, useLocale, useT } from '../../i18n/messages.js';
import type { MessageItem } from './types.js';

export function Messages({ messages }: { messages: MessageItem[] }): ReactNode {
  const t = useT();
  const locale = useLocale();
  const [openSource, setOpenSource] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);

  // Mantém o fim do fio à vista, inclusive quando a coluna só ganha tamanho depois (celular).
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const toEnd = () => element.scrollTo({ top: element.scrollHeight });
    const observer = new ResizeObserver(toEnd);
    observer.observe(element);
    toEnd();
    return () => observer.disconnect();
  }, [messages]);

  return (
    <div className="mensagens-wrap">
      <div className="mensagens" ref={box} aria-live="polite">
        {messages.map((m) => (
          <div key={m.id} className={`msg ${m.sender === 'lead' ? 'msg-lead' : 'msg-agente'}`}>
            <div>{m.content}</div>
            {m.sourceAnchor && (
              <button
                type="button"
                className="fonte-chip"
                aria-expanded={openSource === m.id}
                onClick={() => setOpenSource(openSource === m.id ? null : m.id)}
              >
                {t('conv.source')}: {m.sourceAnchor} <InfoIcon />
              </button>
            )}
            {openSource === m.id && (
              <div className="fonte-trecho" role="note">
                {m.sourceExcerpt}
              </div>
            )}
            <time dateTime={m.createdAt}>
              {m.sender === 'human' ? `${t('conv.team')} · ` : ''}
              {formatTime(m.createdAt, locale)}
              {m.latencyMs
                ? ` · ${t('conv.repliedIn', { s: (m.latencyMs / 1000).toLocaleString(INTL_LOCALE[locale], { maximumFractionDigits: 1, minimumFractionDigits: 1 }) })}`
                : ''}
            </time>
          </div>
        ))}
        {messages.length === 0 && <p className="conv-vazio">{t('conv.noMessages')}</p>}
      </div>
    </div>
  );
}
