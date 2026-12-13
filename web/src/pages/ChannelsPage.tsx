import { useEffect, useState, type ReactNode } from 'react';
import { Selo } from '../components/Selo.js';
import { ChannelIcon, SearchIcon } from '../components/Icons.js';
import { Modal } from '../components/Modal.js';
import { PopoverInfo } from '../components/PopoverInfo.js';
import { Toast } from '../components/Toast.js';
import { apiFetch } from '../lib/api.js';
import { t, type Locale } from '../i18n/messages.js';

interface ChannelItem {
  id: string;
  kind: string;
  label: string;
  status: 'connected' | 'disconnected' | 'error' | 'plan_locked';
  errorMessage: string | null;
  activityCount: number;
}

export function ChannelsPage({
  locale,
  navigate,
}: {
  locale: Locale;
  navigate: (path: string) => void;
}): ReactNode {
  const [channels, setChannels] = useState<ChannelItem[]>([]);
  const [activeCount, setActiveCount] = useState(0);
  const [maxChannels, setMaxChannels] = useState(4);
  const [snippet, setSnippet] = useState('');
  const [search, setSearch] = useState('');
  const [copied, setCopied] = useState(false);
  const [confirmOff, setConfirmOff] = useState<ChannelItem | null>(null);
  const [errorToast, setErrorToast] = useState<{ message: string; kind: string } | null>(null);

  async function loadChannels(): Promise<void> {
    const res = await apiFetch<{
      channels: ChannelItem[];
      activeCount: number;
      maxChannels: number;
      widgetSnippet: string;
    }>('/api/channels');
    setChannels(res.channels);
    setActiveCount(res.activeCount);
    setMaxChannels(res.maxChannels);
    setSnippet(res.widgetSnippet);
  }

  useEffect(() => {
    void loadChannels();
  }, []);

  async function updateChannel(
    kind: string,
    action: 'connect' | 'disconnect' | 'reconnect',
  ): Promise<void> {
    setErrorToast(null);
    try {
      await apiFetch(`/api/channels/${kind}`, {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      });
      await loadChannels();
    } catch (err) {
      setErrorToast({
        message: err instanceof Error ? err.message : 'Não foi possível atualizar o canal.',
        kind,
      });
    }
  }

  async function copySnippet(): Promise<void> {
    await navigator.clipboard?.writeText(snippet).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const errorCount = channels.filter((ch) => ch.status === 'error').length;
  const visible = channels.filter(
    (ch) =>
      ch.kind.toLowerCase().includes(search.toLowerCase()) ||
      ch.label.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div>
      <div className="cabeca-pagina">
        <div>
          <h1>{t(locale, 'channels.title')}</h1>
          <p className="sub">
            Onde o Kavren atende. Cada canal liga e desliga mantendo o histórico único no funil.
          </p>
        </div>
        <div className="canais-resumo tab">
          <span>
            {activeCount} de {maxChannels > 20 ? 'ilimitados' : maxChannels} canais ativos
          </span>
          {errorCount > 0 && (
            <Selo tom="falha">
              {errorCount === 1
                ? t(locale, 'channels.errorSingle')
                : `${errorCount} ${t(locale, 'channels.errorPlural')}`}
            </Selo>
          )}
        </div>
      </div>

      <section className="secao-config">
        <span className="busca" style={{ maxWidth: 340, marginBottom: 12 }}>
          <SearchIcon />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar canal"
            aria-label="Buscar canal"
          />
        </span>

        <div>
          {visible.map((ch) => (
            <div
              key={ch.id}
              className="lista-linha"
              data-canal={ch.kind}
              style={{ alignItems: 'flex-start' }}
            >
              <span
                className="canal"
                style={{ minWidth: 130, fontSize: 'var(--pequeno)', color: 'var(--texto)' }}
              >
                <ChannelIcon kind={ch.kind} />
                {ch.kind}
              </span>

              <span className="cresce">
                <strong style={{ fontSize: '0.9375rem' }}>{ch.label}</strong>
                {ch.status === 'error' && ch.errorMessage ? (
                  <span className="erro-campo">{ch.errorMessage}</span>
                ) : ch.status === 'plan_locked' ? (
                  <span style={{ fontSize: 'var(--micro)', color: 'var(--texto-2)' }}>
                    disponível no plano Rede
                  </span>
                ) : (
                  <span style={{ fontSize: 'var(--micro)', color: 'var(--texto-2)' }}>
                    {ch.activityCount} interações registradas
                  </span>
                )}
                {ch.kind === 'instagram' && (
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      fontSize: 'var(--micro)',
                      color: 'var(--texto-2)',
                    }}
                  >
                    janela oficial de resposta
                    <PopoverInfo
                      label="Janela de resposta do Instagram"
                      title="Janela de 24 horas"
                      body="Respeita a janela oficial da Meta: o follow-up só é enviado dentro do prazo permitido."
                    />
                  </span>
                )}
              </span>

              <span>
                {ch.status === 'connected' && <Selo tom="ok">conectado</Selo>}
                {ch.status === 'disconnected' && <span className="chip">desligado</span>}
                {ch.status === 'error' && <Selo tom="falha">erro</Selo>}
                {ch.status === 'plan_locked' && <Selo tom="aguardando">fora do plano</Selo>}
              </span>

              <div>
                {ch.status === 'connected' && (
                  <button
                    type="button"
                    className="btn btn-contorno"
                    onClick={() => setConfirmOff(ch)}
                  >
                    Desligar
                  </button>
                )}
                {ch.status === 'disconnected' && (
                  <button
                    type="button"
                    className="btn btn-primario"
                    onClick={() => void updateChannel(ch.kind, 'connect')}
                  >
                    Ligar
                  </button>
                )}
                {ch.status === 'error' && (
                  <button
                    type="button"
                    className="btn btn-contorno"
                    onClick={() => void updateChannel(ch.kind, 'reconnect')}
                  >
                    Tentar reconectar
                  </button>
                )}
                {ch.status === 'plan_locked' && (
                  <button
                    type="button"
                    className="btn btn-contorno"
                    onClick={() => navigate('/cobranca')}
                  >
                    Ver plano Rede
                  </button>
                )}
              </div>

              {ch.kind === 'widget' && snippet && (
                <div
                  className="snippet"
                  style={{
                    marginTop: 8,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <code>{snippet}</code>
                  <button
                    type="button"
                    className="btn btn-contorno"
                    style={{ minHeight: 36 }}
                    onClick={() => void copySnippet()}
                  >
                    {copied ? 'copiado' : 'copiar'}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      <Modal
        open={Boolean(confirmOff)}
        title={`Desligar ${confirmOff?.kind ?? ''}?`}
        onClose={() => setConfirmOff(null)}
      >
        <p>
          O Kavren para de responder neste canal imediatamente. O histórico continua guardado no
          funil.
        </p>
        <div className="dialog-acoes">
          <button type="button" className="btn btn-fantasma" onClick={() => setConfirmOff(null)}>
            Manter ligado
          </button>
          <button
            type="button"
            className="btn btn-perigo"
            onClick={() => {
              if (confirmOff) {
                void updateChannel(confirmOff.kind, 'disconnect');
                setConfirmOff(null);
              }
            }}
          >
            Desligar canal
          </button>
        </div>
      </Modal>
      {errorToast && (
        <Toast
          tone="error"
          text={errorToast.message}
          actionLabel={t(locale, 'channels.retryReconnect')}
          onAction={() => void updateChannel(errorToast.kind, 'reconnect')}
          onClose={() => setErrorToast(null)}
        />
      )}
    </div>
  );
}
