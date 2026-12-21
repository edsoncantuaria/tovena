import { useEffect, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { LeadPanel } from '../components/LeadPanel.js';
import { useToast } from '../components/useToast.js';
import { useLocale, useT } from '../i18n/messages.js';
import { LeadList } from './conversations/LeadList.js';
import { ThreadView } from './conversations/ThreadView.js';
import { TrajectoryPanel } from './conversations/TrajectoryPanel.js';
import { useConversations } from './conversations/useConversations.js';

const params = () => new URLSearchParams(window.location.search);

type Tab = 'lead' | 'trajetoria';

export function ConversationsPage({ navigate }: { navigate: (path: string) => void }): ReactNode {
  const t = useT();
  const conv = useConversations(useLocale());
  const { notify, toast } = useToast();
  const [panel, setPanel] = useState<Tab | null>(null);
  // No celular, lista e fio são vistas separadas; o "voltar" do navegador retorna à lista.
  const [inThread, setInThread] = useState(() => params().has('lead'));

  useEffect(() => {
    const onPop = () => setInThread(params().has('lead'));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  function openThread(id: string): void {
    const url = `/conversas?lead=${id}`;
    if (inThread) window.history.replaceState({}, '', url);
    else window.history.pushState({}, '', url);
    conv.setSelectedId(id);
    setInThread(true);
  }

  function backToList(): void {
    window.history.pushState({}, '', '/conversas');
    setInThread(false);
  }

  function togglePanel(tab: Tab): void {
    setPanel((current) => (current === tab ? null : tab));
  }

  const lead = conv.leads?.find((l) => l.id === conv.selectedId);

  return (
    <div className="conversas" data-vista={inThread ? 'fio' : 'lista'}>
      <div className="cabeca-pagina">
        <h1>{t('conv.title')}</h1>
      </div>
      {conv.error && (
        <p className="erro-campo" role="alert">
          {conv.error}
        </p>
      )}

      <div className={`conversa-grid ${panel ? '' : 'trajetoria-fechada'}`}>
        <LeadList
          leads={conv.leads}
          selectedId={conv.selectedId}
          initialQuery={params().get('q') ?? ''}
          onSelect={openThread}
        />
        {lead ? (
          <ThreadView
            key={lead.id}
            lead={lead}
            thread={conv.thread}
            panelOpen={panel !== null}
            onBack={backToList}
            onOpenPanel={togglePanel}
            onToggleTakeover={() => conv.toggleTakeover(lead)}
            onReply={(content) => conv.sendReply(lead.id, content)}
            onExtract={(rawText) => conv.extract(lead.id, rawText)}
            onApprove={(id) => void conv.approve(lead.id, id)}
          />
        ) : (
          <section className="fio fio-vazio">
            <div className="conv-vazio-box">
              <p className="conv-vazio">
                {conv.leads?.length === 0 ? t('conv.emptyNoLeads') : t('conv.emptySelect')}
              </p>
              {conv.leads?.length === 0 ? (
                <button
                  type="button"
                  className="btn btn-primario"
                  onClick={() => navigate('/canais')}
                >
                  {t('conv.connectChannel')}
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primario"
                  onClick={() => navigate('/painel')}
                >
                  {t('conv.openFunnel')}
                </button>
              )}
            </div>
          </section>
        )}
        {panel && lead && (
          <aside className="trajetoria contexto">
            <div className="contexto-abas" role="tablist" aria-label={t('conv.panelTabs')}>
              {(['lead', 'trajetoria'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={panel === tab}
                  onClick={() => setPanel(tab)}
                >
                  {tab === 'lead' ? t('conv.tabLead') : t('conv.tabTrajectory')}
                </button>
              ))}
              <button
                type="button"
                className="btn btn-fantasma trajetoria-fecha"
                aria-label={t('common.close')}
                onClick={() => setPanel(null)}
              >
                <X size={16} aria-hidden="true" />
                <span className="invisivel">{t('common.close')}</span>
              </button>
            </div>
            {panel === 'lead' ? (
              <LeadPanel lead={lead} onChange={conv.replaceLead} notify={notify} />
            ) : (
              <TrajectoryPanel messages={conv.thread?.messages ?? []} />
            )}
          </aside>
        )}
      </div>
      {toast}
    </div>
  );
}
