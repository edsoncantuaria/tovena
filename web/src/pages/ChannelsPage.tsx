import { useState, type ReactNode } from 'react';
import { Selo } from '../components/Selo.js';
import { ChannelIcon, SearchIcon } from '../components/Icons.js';
import { Modal } from '../components/Modal.js';
import { PopoverInfo } from '../components/PopoverInfo.js';
import { Carregando, EstadoErro } from '../components/Estados.js';
import { useRecurso } from '../lib/recurso.js';
import { useOcupado } from '../lib/useOcupado.js';
import { useAviso } from '../components/Avisos.js';
import { apiFetch } from '../lib/api.js';
import { channelLabel } from '../lib/format.js';
import { useLocale, useT } from '../i18n/messages.js';

interface ChannelItem {
  id: string;
  kind: string;
  label: string;
  status: 'connected' | 'disconnected' | 'error' | 'plan_locked';
  errorMessage: string | null;
  activityCount: number;
}

export function ChannelsPage({ navigate }: { navigate: (path: string) => void }): ReactNode {
  const t = useT();
  const locale = useLocale();
  const notify = useAviso();
  const [ocupado, executar] = useOcupado();
  const [search, setSearch] = useState('');
  const [copied, setCopied] = useState(false);
  const [confirmOff, setConfirmOff] = useState<ChannelItem | null>(null);

  const recurso = useRecurso(
    (signal) =>
      apiFetch<{
        channels: ChannelItem[];
        activeCount: number;
        maxChannels: number;
        widgetSnippet: string;
      }>('/api/channels', { signal }),
    [],
  );
  const channels = recurso.dados?.channels ?? [];
  const activeCount = recurso.dados?.activeCount ?? 0;
  const maxChannels = recurso.dados?.maxChannels ?? 4;
  const snippet = recurso.dados?.widgetSnippet ?? '';

  async function updateChannel(
    kind: string,
    action: 'connect' | 'disconnect' | 'reconnect',
  ): Promise<void> {
    try {
      await apiFetch(`/api/channels/${kind}`, {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      });
      await recurso.recarregar();
      const name = channelLabel(kind, locale);
      if (action === 'disconnect') notify(t('channels.offDone', { name }));
      else
        notify(t('channels.onDone', { name }), t('channels.openConversations'), () =>
          navigate('/conversas'),
        );
    } catch (err) {
      notify(
        err instanceof Error ? err.message : t('channels.updateFailed'),
        t('channels.retryReconnect'),
        () => change(kind, 'reconnect'),
        'erro',
      );
    }
  }

  function change(kind: string, action: 'connect' | 'disconnect' | 'reconnect'): void {
    executar(kind, () => updateChannel(kind, action));
  }

  async function copySnippet(): Promise<void> {
    await navigator.clipboard?.writeText(snippet).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const errorCount = channels.filter((ch) => ch.status === 'error').length;
  const term = search.toLowerCase();
  const visible = channels.filter(
    (ch) =>
      ch.kind.toLowerCase().includes(term) ||
      ch.label.toLowerCase().includes(term) ||
      channelLabel(ch.kind, locale).toLowerCase().includes(term),
  );

  return (
    <div>
      <div className="cabeca-pagina">
        <div>
          <h1>{t('channels.title')}</h1>
          <p className="sub">{t('channels.sub')}</p>
        </div>
        <div className="canais-resumo tab">
          <span>
            {t('channels.activeOf', {
              n: activeCount,
              max: maxChannels > 20 ? t('channels.unlimited') : maxChannels,
            })}
          </span>
          {errorCount > 0 && (
            <Selo tom="falha">
              {errorCount === 1
                ? t('channels.errorSingle')
                : `${errorCount} ${t('channels.errorPlural')}`}
            </Selo>
          )}
        </div>
      </div>

      <section className="secao-config">
        <span className="busca busca-curta">
          <SearchIcon />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('channels.search')}
            aria-label={t('channels.search')}
          />
        </span>

        <div>
          {recurso.erro && (
            <EstadoErro texto={recurso.erro} onTentar={() => void recurso.recarregar()} />
          )}
          {recurso.carregando && !recurso.dados && <Carregando linhas={5} />}
          {visible.map((ch) => (
            <div key={ch.id} className="lista-linha lista-linha-topo" data-canal={ch.kind}>
              <span className="canal canal-nome">
                <ChannelIcon kind={ch.kind} />
                {channelLabel(ch.kind, locale)}
              </span>

              <span className="cresce">
                <strong>{ch.label}</strong>
                {ch.status === 'error' && ch.errorMessage ? (
                  <span className="erro-campo">{ch.errorMessage}</span>
                ) : ch.status === 'plan_locked' ? (
                  <span className="meta-linha">{t('channels.lockedPlan')}</span>
                ) : (
                  <span className="meta-linha">
                    {t('channels.interactions', { n: ch.activityCount })}
                  </span>
                )}
                {ch.kind === 'instagram' && (
                  <span className="meta-linha meta-info">
                    {t('channels.igWindow')}
                    <PopoverInfo
                      label={t('channels.igWindowLabel')}
                      title={t('channels.igWindowTitle')}
                      body={t('channels.igWindowBody')}
                    />
                  </span>
                )}
              </span>

              <span>
                {ch.status === 'connected' && (
                  <Selo tom="ok">{t('channels.status.connected')}</Selo>
                )}
                {ch.status === 'disconnected' && (
                  <span className="chip">{t('channels.status.disconnected')}</span>
                )}
                {ch.status === 'error' && <Selo tom="falha">{t('channels.status.error')}</Selo>}
                {ch.status === 'plan_locked' && (
                  <Selo tom="aguardando">{t('channels.status.plan_locked')}</Selo>
                )}
              </span>

              <div>
                {ch.status === 'connected' && (
                  <button
                    type="button"
                    className="btn btn-contorno"
                    onClick={() => setConfirmOff(ch)}
                  >
                    {t('channels.turnOff')}
                  </button>
                )}
                {ch.status === 'disconnected' && (
                  <button
                    type="button"
                    className="btn btn-contorno"
                    disabled={ocupado === ch.kind}
                    onClick={() => change(ch.kind, 'connect')}
                  >
                    {t('channels.turnOn')}
                  </button>
                )}
                {ch.status === 'error' && (
                  <button
                    type="button"
                    className="btn btn-contorno"
                    disabled={ocupado === ch.kind}
                    onClick={() => change(ch.kind, 'reconnect')}
                  >
                    {t('channels.retryReconnect')}
                  </button>
                )}
                {ch.status === 'plan_locked' && (
                  <button
                    type="button"
                    className="btn btn-contorno"
                    onClick={() => navigate('/cobranca')}
                  >
                    {t('channels.seeRede')}
                  </button>
                )}
              </div>

              {ch.kind === 'widget' && snippet && (
                <div className="snippet snippet-linha">
                  <code aria-label={t('channels.widgetSnippet')}>{snippet}</code>
                  <button
                    type="button"
                    className="btn btn-contorno"
                    onClick={() => void copySnippet()}
                  >
                    {copied ? t('channels.copied') : t('channels.copy')}
                  </button>
                </div>
              )}
            </div>
          ))}
          {recurso.dados && visible.length === 0 && (
            <p className="conv-vazio">{t('channels.notFound')}</p>
          )}
        </div>
      </section>

      <Modal
        open={Boolean(confirmOff)}
        title={t('channels.offTitle', {
          name: confirmOff ? channelLabel(confirmOff.kind, locale) : '',
        })}
        onClose={() => setConfirmOff(null)}
      >
        <p>{t('channels.offBody')}</p>
        <div className="dialog-acoes">
          <button type="button" className="btn btn-fantasma" onClick={() => setConfirmOff(null)}>
            {t('channels.offKeep')}
          </button>
          <button
            type="button"
            className="btn btn-perigo"
            onClick={() => {
              if (confirmOff) {
                change(confirmOff.kind, 'disconnect');
                setConfirmOff(null);
              }
            }}
          >
            {t('channels.offConfirm')}
          </button>
        </div>
      </Modal>
    </div>
  );
}
