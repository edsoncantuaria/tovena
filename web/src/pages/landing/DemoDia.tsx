import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ChannelIcon, SendIcon } from '../../components/Icons.js';
import { Selo } from '../../components/Selo.js';
import type { LandingCopy } from '../../i18n/landing.js';
import type { Locale } from '../../i18n/messages.js';
import { useDemoChat, type DemoEntry, type DemoSource } from './useDemoChat.js';

/** Horários da régua do dia (espinha da landing). */
const HORAS = [
  '08h',
  '09h',
  '10h',
  '11h',
  '12h',
  '13h',
  '14h',
  '15h',
  '16h',
  '17h',
  '18h',
] as const;

type SlotState = 'livre' | 'acendendo' | 'agendada';

function latencyLabel(ms: number, locale: Locale, copy: LandingCopy['demo']): string {
  const duration =
    ms < 1000
      ? `${ms} ms`
      : `${(ms / 1000).toLocaleString(locale, { maximumFractionDigits: 1 })} s`;
  return ` · ${copy.repliedIn(duration)}`;
}

/** Fonte citada da resposta: popover ⓘ que fecha com Esc devolvendo o foco. */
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
    <div style={{ position: 'relative' }}>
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

function Hora({ value }: { value: string }): ReactNode {
  return <span className="hora-bloco">{value}</span>;
}

function Estagio({ label }: { label: string }): ReactNode {
  return <span className="estagio-bloco">{label}</span>;
}

function Origem({ name }: { name: string }): ReactNode {
  return (
    <span className="canal origem-bloco">
      <ChannelIcon kind="widget" />
      {name}
    </span>
  );
}

function BlocoAoVivo({
  entry,
  locale,
  copy,
}: {
  entry: DemoEntry;
  locale: Locale;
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
  const source = entry.kind === 'agente' ? entry.source : undefined;
  return (
    <article className={`bloco msg ${entry.kind === 'cliente' ? 'msg-lead' : 'msg-agente'}`}>
      <header className="bloco-cab">
        <Hora value={entry.time} />
        <Estagio label={entry.kind === 'cliente' ? copy.stageNova : copy.stageConversa} />
        {entry.kind === 'cliente' && <Origem name={copy.widgetName} />}
      </header>
      <div className="bloco-corpo">{entry.text}</div>
      {source && <FontePopover source={source} copy={copy} />}
      {entry.kind === 'agente' && entry.latencyMs > 0 && (
        <footer className="bloco-pe">
          <time>{`${entry.time}${latencyLabel(entry.latencyMs, locale, copy)}`}</time>
        </footer>
      )}
    </article>
  );
}

/**
 * O dia na agenda: régua de horas à esquerda e os tempos do funil como blocos
 * do dia. A conversa de exemplo é rotulada como fictícia; abaixo do marco, o
 * serviço de demonstração responde de verdade. O horário livre acende em âmbar
 * e assenta como "Agendada" (animação-assinatura, reversível).
 */
export function DemoDia({
  locale,
  copy,
}: {
  locale: Locale;
  copy: LandingCopy['demo'];
}): ReactNode {
  const { entries, sending, send } = useDemoChat();
  const [input, setInput] = useState('');
  const [estado, setEstado] = useState<SlotState>('livre');
  const slot = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = slot.current;
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    let timer = 0;
    const obs = new IntersectionObserver(
      (lista) => {
        for (const item of lista) {
          if (item.isIntersecting) {
            if (reduce.matches) {
              setEstado('agendada');
            } else {
              setEstado('acendendo');
              timer = window.setTimeout(() => setEstado('agendada'), 700);
            }
          } else if (!reduce.matches) {
            window.clearTimeout(timer);
            setEstado('livre');
          }
        }
      },
      { threshold: 0.5 },
    );
    obs.observe(el);
    return () => {
      obs.disconnect();
      window.clearTimeout(timer);
    };
  }, []);

  function submit(e: FormEvent): void {
    e.preventDefault();
    void send(input);
    setInput('');
  }

  return (
    <section id="demo" aria-labelledby="demo-titulo">
      <h2 id="demo-titulo">{copy.title}</h2>
      <p className="secao-intro">{copy.intro}</p>

      <div className="dia">
        <div className="regua" aria-hidden="true">
          {HORAS.map((h) => (
            <span key={h}>{h}</span>
          ))}
        </div>
        <div className="espinha" aria-hidden="true" />

        <div className="blocos">
          <p className="marco-exemplo">
            <span className="chip">{copy.exampleBadge}</span> {copy.exampleNote}
          </p>

          {/* 09:41 · a conversa de exemplo chega */}
          <article className="bloco msg msg-lead" data-estagio="nova">
            <header className="bloco-cab">
              <Hora value="09:41" />
              <Estagio label={copy.stageNova} />
              <Origem name={copy.widgetName} />
            </header>
            <div className="bloco-corpo">{copy.question}</div>
          </article>

          {/* resposta com a fonte do catálogo citada */}
          <article className="bloco msg msg-agente" data-estagio="em-conversa">
            <header className="bloco-cab">
              <Hora value="09:41" />
              <Estagio label={copy.stageConversa} />
            </header>
            <div className="bloco-corpo">{copy.answer}</div>
            <FontePopover
              source={{ title: copy.sourceTitle, excerpt: copy.sourceExcerpt }}
              copy={copy}
            />
          </article>

          {/* 10:15 · horário livre acende em âmbar e assenta como Agendada */}
          <div className="horario-livre" ref={slot} data-estado={estado}>
            <header className="bloco-cab">
              <Hora value="10:15" />
              <span className="estagio-bloco">
                {estado === 'agendada' ? <Selo tom="ok">{copy.stageAgendada}</Selo> : copy.slotFree}
              </span>
            </header>
            {estado === 'agendada' && <div className="bloco-corpo">{copy.bookedDetail}</div>}
          </div>

          {/* 11:02 · cliente: comprovante para conferência e passagem para humano */}
          <article className="bloco" data-estagio="cliente">
            <header className="bloco-cab">
              <Hora value="11:02" />
              <Estagio label={copy.stageCliente} />
            </header>
            <div className="estados-bloco">
              <Selo tom="aguardando">{copy.receiptState}</Selo>
              <span className="chip">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9a7 7 0 0 1 14 0" />
                </svg>
                {copy.handoffState}
              </span>
            </div>
          </article>

          {entries.length > 0 && <p className="marco-exemplo">{copy.liveNote}</p>}
          <div className="ao-vivo" aria-live="polite">
            {entries.map((entry) => (
              <BlocoAoVivo key={entry.id} entry={entry} locale={locale} copy={copy} />
            ))}
          </div>
        </div>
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
    </section>
  );
}
