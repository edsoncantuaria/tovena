import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ChannelIcon, SendIcon } from '../../components/Icons.js';
import type { LandingCopy } from '../../i18n/landing.js';
import type { Locale } from '../../i18n/messages.js';
import { DemoBubble } from './DemoBubble.js';
import { useDemoChat, type DemoEntry } from './useDemoChat.js';

function exampleEntries(copy: LandingCopy['demo']): DemoEntry[] {
  const source = { title: copy.sourceTitle, excerpt: copy.sourceExcerpt };
  return [
    { id: 'ex1', time: '09:41', kind: 'cliente', text: copy.question },
    { id: 'ex2', time: '09:41', kind: 'agente', text: copy.answer, source, latencyMs: 0 },
  ];
}

export function DemoBoard({
  locale,
  copy,
}: {
  locale: Locale;
  copy: LandingCopy['demo'];
}): ReactNode {
  const { entries, sending, send } = useDemoChat();
  const [input, setInput] = useState('');
  const thread = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (entries.length) thread.current?.scrollTo({ top: thread.current.scrollHeight });
  }, [entries]);

  function submit(e: FormEvent): void {
    e.preventDefault();
    void send(input);
    setInput('');
  }

  return (
    <section id="demo" aria-labelledby="demo-titulo">
      <h2 id="demo-titulo">{copy.title}</h2>
      <span className="traco" />
      <p className="secao-intro">{copy.intro}</p>

      <div className="conversa-lousa">
        <header className="conversa-cab">
          <ChannelIcon kind="widget" />
          <strong>{copy.business}</strong>
          <span>{copy.status}</span>
        </header>

        <div className="widget-fio" ref={thread} aria-live="polite">
          <p className="marco-exemplo">
            <span className="chip">{copy.exampleBadge}</span> {copy.exampleNote}
          </p>
          {exampleEntries(copy).map((entry) => (
            <DemoBubble key={entry.id} entry={entry} locale={locale} copy={copy} />
          ))}
          {entries.length > 0 && <p className="marco-exemplo">{copy.liveNote}</p>}
          {entries.map((entry) => (
            <DemoBubble key={entry.id} entry={entry} locale={locale} copy={copy} />
          ))}
        </div>

        <div className="calha">
          <div className="cenarios-chips" role="group" aria-label={copy.suggestionsLabel}>
            {copy.suggestions.map((question) => (
              <button key={question} type="button" onClick={() => void send(question)}>
                {question}
              </button>
            ))}
          </div>
          <form className="widget-form" onSubmit={submit}>
            <label className="invisivel" htmlFor="landing-pergunta">
              {copy.inputLabel}
            </label>
            <input
              id="landing-pergunta"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={copy.placeholder}
            />
            <button
              type="submit"
              className="btn btn-primario"
              aria-label={copy.send}
              disabled={sending}
            >
              <SendIcon />
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
