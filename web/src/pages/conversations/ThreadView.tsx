import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ChevronLeft, PanelRight } from 'lucide-react';
import { Selo } from '../../components/Selo.js';
import { ChannelIcon, SendIcon } from '../../components/Icons.js';
import { channelLabel } from '../../lib/format.js';
import type { LeadItem } from '../../lib/leads.js';
import { useLocale, useT } from '../../i18n/messages.js';
import { useOcupado } from '../../lib/useOcupado.js';
import { ExtractForm, ExtractionList } from './Extractions.js';
import { Messages } from './Messages.js';
import { StageBar } from './StageBar.js';
import type { ExtractionItem, MessageItem } from './types.js';

interface ThreadViewProps {
  lead: LeadItem;
  thread: { messages: MessageItem[]; extractions: ExtractionItem[] } | null;
  panelOpen: boolean;
  onBack: () => void;
  onOpenPanel: (tab: 'lead' | 'trajetoria') => void;
  onToggleTakeover: () => Promise<boolean>;
  onReply: (content: string) => Promise<boolean>;
  onExtract: (rawText: string) => Promise<boolean>;
  onApprove: (extractionId: string) => void;
}

export function ThreadView(props: ThreadViewProps): ReactNode {
  const { lead, thread } = props;
  const t = useT();
  const locale = useLocale();
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [ocupado, executar] = useOcupado();

  async function send(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (sending || !reply.trim()) return;
    setSending(true);
    if (await props.onReply(reply.trim())) setReply('');
    setSending(false);
  }

  function takeover(): void {
    executar('takeover', async () => {
      const assuming = lead.assignedHuman !== 1;
      if ((await props.onToggleTakeover()) && assuming) input.current?.focus();
    });
  }

  return (
    <section className="fio" aria-label={t('conv.with', { name: lead.name })}>
      <header className="fio-cab">
        <button
          type="button"
          className="btn btn-fantasma fio-voltar"
          aria-label={t('conv.backToList')}
          onClick={props.onBack}
        >
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <div className="fio-quem">
          <h2>{lead.name}</h2>
          <span className="canal">
            <ChannelIcon kind={lead.channel} />
            {channelLabel(lead.channel, locale)}
          </span>
          {lead.needsHuman === 1 && <Selo tom="falha">{t('lead.handedOff')}</Selo>}
          {lead.assignedHuman === 1 && <Selo tom="aguardando">{t('lead.youTook')}</Selo>}
        </div>
        <div className="fio-acoes">
          <button
            type="button"
            className="btn btn-fantasma"
            aria-expanded={extracting}
            onClick={() => setExtracting((v) => !v)}
          >
            {t('conv.extract')}
            <span className="longo">{t('conv.extractLong')}</span>
          </button>
          <button
            type="button"
            className="btn btn-fantasma"
            aria-expanded={props.panelOpen}
            aria-label={t('conv.contextToggle')}
            onClick={() => props.onOpenPanel('lead')}
          >
            <PanelRight size={16} aria-hidden="true" />
            <span className="longo">{t('conv.context')}</span>
          </button>
          <button
            type="button"
            className="btn btn-fantasma"
            aria-label={t('conv.trajectoryToggle')}
            onClick={() => props.onOpenPanel('trajetoria')}
          >
            <span className="longo">{t('conv.tabTrajectory')}</span>
            <span className="curto">{t('conv.tabTrajectory')}</span>
          </button>
          <button
            type="button"
            className="btn btn-contorno"
            disabled={Boolean(ocupado)}
            onClick={takeover}
          >
            {lead.assignedHuman === 1 ? (
              t('conv.returnAgent')
            ) : (
              <>
                <span className="longo">{t('conv.takeover')}</span>
                <span className="curto">{t('conv.takeoverShort')}</span>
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
          <ExtractionList extractions={thread.extractions} onApprove={props.onApprove} />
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
          {t('conv.reply')}
        </label>
        <input
          ref={input}
          id="human-reply"
          type="text"
          maxLength={2000}
          autoComplete="off"
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          placeholder={t('conv.replyPh')}
        />
        <button
          type="submit"
          className="btn btn-primario"
          aria-label={t('conv.send')}
          disabled={sending || !reply.trim()}
        >
          <SendIcon />
        </button>
      </form>
    </section>
  );
}
