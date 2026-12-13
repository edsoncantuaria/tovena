import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Selo } from '../../components/Selo.js';
import { ChannelIcon, SendIcon } from '../../components/Icons.js';
import { channelLabel } from '../../lib/format.js';
import { t, type Locale } from '../../i18n/messages.js';
import type { LeadItem } from '../FunnelPage.js';
import { ExtractForm, ExtractionList } from './Extractions.js';
import { Messages } from './Messages.js';
import { StageBar } from './StageBar.js';
import type { ExtractionItem, MessageItem } from './types.js';

interface ThreadViewProps {
  lead: LeadItem;
  thread: { messages: MessageItem[]; extractions: ExtractionItem[] } | null;
  locale: Locale;
  trajectoryOpen: boolean;
  onBack: () => void;
  onToggleTrajectory: () => void;
  onToggleTakeover: () => Promise<boolean>;
  onReply: (content: string) => Promise<boolean>;
  onExtract: (rawText: string) => Promise<boolean>;
  onApprove: (extractionId: string) => void;
}

export function ThreadView(props: ThreadViewProps): ReactNode {
  const { lead, thread, locale } = props;
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function send(e: FormEvent): Promise<void> {
    e.preventDefault();
    setSending(true);
    if (await props.onReply(reply.trim())) setReply('');
    setSending(false);
  }

  async function takeover(): Promise<void> {
    const assuming = lead.assignedHuman !== 1;
    if ((await props.onToggleTakeover()) && assuming) input.current?.focus();
  }

  return (
    <section className="fio" aria-label={`Conversa com ${lead.name}`}>
      <header className="fio-cab">
        <button
          type="button"
          className="btn btn-fantasma fio-voltar"
          aria-label="Voltar para as conversas"
          onClick={props.onBack}
        >
          ‹
        </button>
        <div className="fio-quem">
          <h2>{lead.name}</h2>
          <span className="canal">
            <ChannelIcon kind={lead.channel} />
            {channelLabel(lead.channel)}
          </span>
          {lead.needsHuman === 1 && <Selo tom="falha">Passou para o time</Selo>}
          {lead.assignedHuman === 1 && <Selo tom="aguardando">Você assumiu</Selo>}
        </div>
        <div className="fio-acoes">
          <button
            type="button"
            className="btn btn-fantasma"
            aria-expanded={extracting}
            onClick={() => setExtracting((v) => !v)}
          >
            Extrair<span className="longo"> comprovante</span>
          </button>
          <button
            type="button"
            className="btn btn-fantasma"
            aria-expanded={props.trajectoryOpen}
            aria-label="Alternar trajetória do agente"
            onClick={props.onToggleTrajectory}
          >
            Trajetória
          </button>
          <button type="button" className="btn btn-contorno" onClick={() => void takeover()}>
            {lead.assignedHuman === 1 ? (
              t(locale, 'conv.returnAgent')
            ) : (
              <>
                <span className="longo">{t(locale, 'conv.takeover')}</span>
                <span className="curto">Assumir</span>
              </>
            )}
          </button>
        </div>
      </header>

      <StageBar stage={lead.stage} />

      {extracting && (
        <ExtractForm onSubmit={props.onExtract} onCancel={() => setExtracting(false)} />
      )}
      {thread ? (
        <>
          <ExtractionList
            extractions={thread.extractions}
            locale={locale}
            onApprove={props.onApprove}
          />
          <Messages messages={thread.messages} />
        </>
      ) : (
        <div className="mensagens-wrap" aria-busy="true">
          <div className="mensagens">
            <div className="esqueleto msg-esqueleto" />
            <div className="esqueleto msg-esqueleto direita" />
          </div>
        </div>
      )}

      <form className="compositor" onSubmit={(e) => void send(e)}>
        <label className="invisivel" htmlFor="human-reply">
          Responder ao cliente
        </label>
        <input
          ref={input}
          id="human-reply"
          type="text"
          maxLength={2000}
          autoComplete="off"
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          placeholder="Responder como equipe…"
        />
        <button
          type="submit"
          className="btn btn-primario"
          aria-label="Enviar resposta"
          disabled={sending || !reply.trim()}
        >
          <SendIcon />
        </button>
      </form>
    </section>
  );
}
