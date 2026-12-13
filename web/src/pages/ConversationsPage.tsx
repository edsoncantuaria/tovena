import { useEffect, useState, type ReactNode } from 'react';
import { t, type Locale } from '../i18n/messages.js';
import { LeadList } from './conversations/LeadList.js';
import { ThreadView } from './conversations/ThreadView.js';
import { TrajectoryPanel } from './conversations/TrajectoryPanel.js';
import { useConversations } from './conversations/useConversations.js';

function leadInUrl(): boolean {
  return new URLSearchParams(window.location.search).has('lead');
}

export function ConversationsPage({
  locale,
  navigate,
}: {
  locale: Locale;
  navigate: (path: string) => void;
}): ReactNode {
  const conv = useConversations();
  const [trajectoryOpen, setTrajectoryOpen] = useState(false);
  // No celular, lista e fio são vistas separadas; o "voltar" do navegador retorna à lista.
  const [inThread, setInThread] = useState(leadInUrl);

  useEffect(() => {
    const onPop = () => setInThread(leadInUrl());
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

  const lead = conv.leads?.find((l) => l.id === conv.selectedId);

  return (
    <div className="conversas" data-vista={inThread ? 'fio' : 'lista'}>
      <div className="cabeca-pagina">
        <h1>{t(locale, 'conv.title')}</h1>
      </div>
      {conv.error && (
        <p className="erro-campo" role="alert">
          {conv.error}
        </p>
      )}

      <div className={`conversa-grid ${trajectoryOpen ? '' : 'trajetoria-fechada'}`}>
        <LeadList
          leads={conv.leads}
          selectedId={conv.selectedId}
          locale={locale}
          onSelect={openThread}
        />
        {lead ? (
          <ThreadView
            key={lead.id}
            lead={lead}
            thread={conv.thread}
            locale={locale}
            trajectoryOpen={trajectoryOpen}
            onBack={backToList}
            onToggleTrajectory={() => setTrajectoryOpen((v) => !v)}
            onToggleTakeover={() => conv.toggleTakeover(lead)}
            onReply={(content) => conv.sendReply(lead.id, content)}
            onExtract={(rawText) => conv.extract(lead.id, rawText)}
            onApprove={(id) => void conv.approve(lead.id, id)}
          />
        ) : (
          <section className="fio fio-vazio">
            <div className="conv-vazio-box">
              <p className="conv-vazio">
                {conv.leads?.length === 0
                  ? t(locale, 'conv.emptyNoLeads')
                  : t(locale, 'conv.emptySelect')}
              </p>
              {conv.leads?.length === 0 ? (
                <button
                  type="button"
                  className="btn btn-primario"
                  onClick={() => navigate('/canais')}
                >
                  {t(locale, 'conv.connectChannel')}
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primario"
                  onClick={() => navigate('/painel')}
                >
                  {t(locale, 'conv.openFunnel')}
                </button>
              )}
            </div>
          </section>
        )}
        {trajectoryOpen && (
          <TrajectoryPanel
            messages={conv.thread?.messages ?? []}
            locale={locale}
            onClose={() => setTrajectoryOpen(false)}
          />
        )}
      </div>
    </div>
  );
}
