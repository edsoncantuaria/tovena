import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ChannelIcon, SendIcon } from '../../components/Icons.js';
import { Selo } from '../../components/Selo.js';
import type { LandingCopy } from '../../i18n/landing.js';
import { INTL_LOCALE, useLocale } from '../../i18n/messages.js';
import { TextType } from './TextType.js';
import { useInView } from './motion.js';
import { Surge } from './Surge.js';
import { useDemoChat, type DemoEntry, type DemoSource } from './useDemoChat.js';

function latencyLabel(ms: number, locale: string, copy: LandingCopy['demo']): string {
  const duration =
    ms < 1000
      ? `${ms} ms`
      : `${(ms / 1000).toLocaleString(locale, { maximumFractionDigits: 1 })} s`;
  return ` · ${copy.repliedIn(duration)}`;
}

/** Fonte citada da resposta: popover que fecha com Esc devolvendo o foco. */
function FontePopover({
  source,
  copy,
}: {
  source: DemoSource;
  copy: LandingCopy['demo'];
}): ReactNode {
  const [open, setOpen] = useState(false);
  const botao = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        setOpen(false);
        botao.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  return (
    <div className="fonte-wrap">
      <button
        type="button"
        ref={botao}
        className="fonte-chip"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        {copy.sourceLabel}: {source.title}
      </button>
      {open && (
        <div className="popover-box" role="note">
          <div className="popover-titulo">{source.title}</div>
          <div>{source.excerpt}</div>
        </div>
      )}
    </div>
  );
}

function Resposta({
  text,
  source,
  meta,
  copy,
  active,
  onDone,
}: {
  text: string;
  source?: DemoSource;
  meta: string;
  copy: LandingCopy['demo'];
  active: boolean;
  onDone?: () => void;
}): ReactNode {
  const [done, setDone] = useState(false);
  return (
    <article className="msg msg-agente">
      <div>
        <TextType
          text={text}
          active={active}
          onDone={() => {
            setDone(true);
            onDone?.();
          }}
        />
      </div>
      {done && source && <FontePopover source={source} copy={copy} />}
      <time>{meta}</time>
    </article>
  );
}

function EntradaAoVivo({
  entry,
  locale,
  copy,
}: {
  entry: DemoEntry;
  locale: string;
  copy: LandingCopy['demo'];
}): ReactNode {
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
  if (entry.kind === 'cliente') {
    return (
      <article className="msg msg-lead">
        <div>{entry.text}</div>
        <time>{entry.time}</time>
      </article>
    );
  }
  return (
    <Resposta
      text={entry.text}
      source={entry.source}
      meta={`${entry.time}${latencyLabel(entry.latencyMs, locale, copy)}`}
      copy={copy}
      active
    />
  );
}

/** Trilho do funil: a ficha do lead assenta em "Agendada" quando o horário é reservado. */
function Trilho({ copy, booked }: { copy: LandingCopy['demo']; booked: boolean }): ReactNode {
  return (
    <div className="trilho" data-agendada={booked}>
      <ol aria-label={copy.stages.join(' → ')}>
        {copy.stages.map((stage, i) => (
          <li
            key={stage}
            className={booked ? (i === 2 ? 'agora' : undefined) : i === 1 ? 'agora' : undefined}
          >
            {stage}
          </li>
        ))}
      </ol>
      <span className="ficha" aria-hidden="true">
        {copy.leadToken}
      </span>
      <p className="trilho-nota" role="status">
        {booked ? (
          <>
            <Selo tom="ok">{copy.slotLabel}</Selo> <span className="mono">{copy.slotBooked}</span>
          </>
        ) : null}
      </p>
    </div>
  );
}

export function Prova({ copy }: { copy: LandingCopy['demo'] }): ReactNode {
  const locale = useLocale();
  const intl = INTL_LOCALE[locale];
  const [ref, visible] = useInView<HTMLDivElement>();
  const { entries, sending, send } = useDemoChat();
  const [question, setQuestion] = useState('');
  const [booked, setBooked] = useState(false);
  const liveHeader = entries.length > 0;

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault();
    const text = question;
    setQuestion('');
    await send(text);
  }

  return (
    <section className="lp-secao lp-prova" id="prova" ref={ref}>
      <div className="lp-conteudo lp-prova-grade">
        <Surge className="lp-prova-texto">
          <h2>{copy.title}</h2>
          <p>{copy.intro}</p>
          <ul className="lp-sugestoes" aria-label={copy.suggestionsLabel}>
            {copy.suggestions.map((s) => (
              <li key={s}>
                <button
                  type="button"
                  className="chip-botao"
                  disabled={sending}
                  onClick={() => void send(s)}
                >
                  {s}
                </button>
              </li>
            ))}
          </ul>
        </Surge>

        <Surge className="dia" ordem={1}>
          <header className="dia-cab">
            <span className="canal">
              <ChannelIcon kind="widget" />
              {copy.business}
            </span>
            <span className="dia-estado">{copy.status}</span>
            <span className="chip">{copy.exampleBadge}</span>
          </header>
          <p className="dia-nota">{copy.exampleNote}</p>

          <div className="dia-fio" aria-live="polite">
            <article className="msg msg-lead">
              <div>{copy.question}</div>
            </article>
            <Resposta
              text={copy.answer}
              source={{ title: copy.sourceTitle, excerpt: copy.sourceExcerpt }}
              meta={copy.repliedIn('1,1 s')}
              copy={copy}
              active={visible}
              onDone={() => window.setTimeout(() => setBooked(true), 500)}
            />
            {liveHeader && <p className="dia-nota dia-nota-viva">{copy.liveNote}</p>}
            {entries.map((entry) => (
              <EntradaAoVivo key={entry.id} entry={entry} locale={intl} copy={copy} />
            ))}
          </div>

          <Trilho copy={copy} booked={booked} />

          <form className="compositor" onSubmit={(e) => void submit(e)}>
            <label className="invisivel" htmlFor="demo-pergunta">
              {copy.inputLabel}
            </label>
            <input
              id="demo-pergunta"
              type="text"
              maxLength={300}
              autoComplete="off"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={copy.placeholder}
            />
            <button
              type="submit"
              className="btn btn-primario"
              aria-label={copy.send}
              disabled={sending || !question.trim()}
            >
              <SendIcon />
            </button>
          </form>
        </Surge>
      </div>
    </section>
  );
}
