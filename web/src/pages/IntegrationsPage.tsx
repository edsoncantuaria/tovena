import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Abas, PainelAba } from '../components/Abas.js';
import { Carregando, EstadoErro } from '../components/Estados.js';
import { useAbaUrl } from '../lib/abaUrl.js';
import { Copy, Check, Eye, EyeOff, KeyRound, Package, RefreshCw } from 'lucide-react';
import { Seletor } from '../components/Controles.js';
import { Modal } from '../components/Modal.js';
import { Selo } from '../components/Selo.js';
import { useAviso } from '../components/Avisos.js';
import { apiFetch } from '../lib/api.js';
import { formatDate, formatTime } from '../lib/format.js';
import { useLocale, useT } from '../i18n/messages.js';

type Environment = 'sandbox' | 'production';

interface EcosystemConfigItem {
  id: string;
  environment: Environment;
  sourceApp: string;
  tenantRef: string;
  configured: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  revokedAt: string | null;
}

interface ModuleKeyItem {
  id: string;
  keyPrefix: string;
  environment: Environment;
  scopes: string[];
  active: boolean;
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
}

interface EcosystemEventItem {
  id: string;
  environment: Environment;
  source: string;
  type: string;
  correlationId: string;
  status: string;
  leadId: string | null;
  appointmentId: string | null;
  callbackStatus: 'none' | 'sent' | 'failed';
  callbackAttempts: number;
  callbackLastError: string | null;
  summaryMin: string;
  createdAt: string;
}

const TABS = ['recebimento', 'modulo', 'eventos'] as const;

export function IntegrationsPage({ navigate }: { navigate: (path: string) => void }): ReactNode {
  const t = useT();
  const locale = useLocale();
  const notify = useAviso();

  const [aba, setAba] = useAbaUrl(TABS);
  const [loadError, setLoadError] = useState('');
  const [configs, setConfigs] = useState<EcosystemConfigItem[]>([]);
  const [events, setEvents] = useState<EcosystemEventItem[]>([]);
  const [endpoints, setEndpoints] = useState({ events: '', discovery: '' });
  const [keyConfigured, setKeyConfigured] = useState(true);
  const [loading, setLoading] = useState(true);

  const [environment, setEnvironment] = useState<Environment>('sandbox');
  const [sourceApp, setSourceApp] = useState('ostiva');
  const [tenantRef, setTenantRef] = useState('');
  const [secret, setSecret] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [moduleKeys, setModuleKeys] = useState<ModuleKeyItem[]>([]);
  const [moduleEnvironment, setModuleEnvironment] = useState<Environment>('sandbox');
  const [scopeRead, setScopeRead] = useState(true);
  const [scopeWrite, setScopeWrite] = useState(true);
  const [generatingKey, setGeneratingKey] = useState(false);
  const [onceKey, setOnceKey] = useState<string | null>(null);
  const [onceCopied, setOnceCopied] = useState(false);
  const [revokeKeyTarget, setRevokeKeyTarget] = useState<ModuleKeyItem | null>(null);

  const [copiedKey, setCopiedKey] = useState<'events' | 'discovery' | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<EcosystemConfigItem | null>(null);
  const [resendingId, setResendingId] = useState<string | null>(null);
  const setErrorToast = useCallback(
    (message: string | null) => {
      if (message) notify(message, undefined, undefined, 'erro');
    },
    [notify],
  );

  const loadAll = useCallback(async () => {
    try {
      const [cfgRes, evtRes, keysRes] = await Promise.all([
        apiFetch<{
          configs: EcosystemConfigItem[];
          endpoints: { events: string; discovery: string };
          keyConfigured: boolean;
        }>('/api/ecossistema/config'),
        apiFetch<{ events: EcosystemEventItem[] }>('/api/ecossistema/eventos'),
        apiFetch<{ keys: ModuleKeyItem[] }>('/api/ecossistema/modulo/chaves'),
      ]);
      setConfigs(cfgRes.configs);
      setEndpoints(cfgRes.endpoints);
      setKeyConfigured(cfgRes.keyConfigured);
      setEvents(evtRes.events);
      setModuleKeys(keysRes.keys);
      setLoadError('');
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : t('int.errSave'));
    } finally {
      setLoading(false);
    }
    // o tradutor muda a cada renderização; a carga só acontece na montagem
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function copyUrl(key: 'events' | 'discovery', value: string): Promise<void> {
    if (!value) return;
    await navigator.clipboard?.writeText(value).catch(() => undefined);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 2000);
  }

  async function handleSave(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (saving) return;
    setFormError('');
    setErrorToast(null);

    if (tenantRef.trim().length < 2) {
      setFormError(t('int.errTenantRef'));
      return;
    }
    if (secret.trim().length < 8) {
      setFormError(t('int.errSecret'));
      return;
    }

    setSaving(true);
    try {
      await apiFetch('/api/ecossistema/config', {
        method: 'PUT',
        body: JSON.stringify({
          environment,
          source_app: sourceApp.trim() || 'ostiva',
          tenant_ref: tenantRef.trim(),
          secret: secret.trim(),
        }),
      });
      setSecret('');
      setShowSecret(false);
      await loadAll();
      notify(t('int.savedToast', { env: environment }), t('int.openFunnel'), () =>
        navigate('/painel'),
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('int.errSave');
      setFormError(msg);
      setErrorToast(msg);
    } finally {
      setSaving(false);
    }
  }

  async function handleRevoke(cfg: EcosystemConfigItem): Promise<void> {
    setErrorToast(null);
    try {
      await apiFetch(
        `/api/ecossistema/config/${cfg.environment}?source_app=${encodeURIComponent(cfg.sourceApp)}`,
        { method: 'DELETE' },
      );
      setRevokeTarget(null);
      await loadAll();
      notify(t('int.revokedToast', { env: cfg.environment }));
    } catch (err) {
      setErrorToast(err instanceof Error ? err.message : t('int.errSave'));
    }
  }

  async function handleResend(evt: EcosystemEventItem): Promise<void> {
    setResendingId(evt.id);
    setErrorToast(null);
    try {
      const res = await apiFetch<{ event: EcosystemEventItem }>(
        `/api/ecossistema/eventos/${evt.id}/reenviar-callback`,
        { method: 'POST' },
      );
      await loadAll();
      if (res.event.callbackStatus === 'sent') {
        notify(t('int.resendOk'), t('int.openAgenda'), () => navigate('/agenda'));
      } else {
        setErrorToast(
          t('int.resendFail', { reason: res.event.callbackLastError ?? 'erro desconhecido' }),
        );
      }
    } catch (err) {
      setErrorToast(err instanceof Error ? err.message : t('int.errSave'));
    } finally {
      setResendingId(null);
    }
  }

  async function handleGenerateKey(): Promise<void> {
    setErrorToast(null);
    const scopes = [
      ...(scopeRead ? ['followups:read'] : []),
      ...(scopeWrite ? ['followups:write'] : []),
    ];
    if (scopes.length === 0) {
      setErrorToast(t('int.moduleErrScope'));
      return;
    }
    setGeneratingKey(true);
    try {
      const res = await apiFetch<{ api_key: string }>('/api/ecossistema/modulo/chaves', {
        method: 'POST',
        body: JSON.stringify({ environment: moduleEnvironment, scopes }),
      });
      setOnceCopied(false);
      setOnceKey(res.api_key);
      await loadAll();
    } catch (err) {
      setErrorToast(err instanceof Error ? err.message : t('int.moduleErrGenerate'));
    } finally {
      setGeneratingKey(false);
    }
  }

  async function handleRevokeKey(key: ModuleKeyItem): Promise<void> {
    setErrorToast(null);
    try {
      await apiFetch(`/api/ecossistema/modulo/chaves/${key.id}`, { method: 'DELETE' });
      setRevokeKeyTarget(null);
      await loadAll();
      notify(t('int.moduleRevokedToast'));
    } catch (err) {
      setErrorToast(err instanceof Error ? err.message : t('int.moduleErrGenerate'));
    }
  }

  const activeConfigs = configs.filter((c) => c.active);

  return (
    <div className="integracoes-pagina">
      <div className="cabeca-pagina">
        <div>
          <h1>{t('int.title')}</h1>
          <p className="sub">{t('int.sub')}</p>
        </div>
      </div>

      {!keyConfigured && (
        <div className="painel aviso-chave-eco" role="alert">
          <Selo tom="falha">{t('int.keyMissing')}</Selo>
        </div>
      )}

      {loadError && <EstadoErro texto={loadError} onTentar={() => void loadAll()} />}
      {loading && <Carregando linhas={4} />}

      <Abas
        nome="integracoes"
        rotulo={t('int.title')}
        ativa={aba}
        onMudar={setAba}
        abas={[
          { id: 'recebimento', rotulo: t('int.tabInbound') },
          { id: 'modulo', rotulo: t('int.moduleTitle') },
          { id: 'eventos', rotulo: t('int.eventsTitle') },
        ]}
      />

      <PainelAba nome="integracoes" id="recebimento" ativa={aba}>
        <div className="integracoes-grade">
          <section className="painel eco-bloco" aria-labelledby="eco-form-titulo">
            <h2 id="eco-form-titulo">{t('int.formTitle')}</h2>

            {!loading && activeConfigs.length === 0 && (
              <div className="vazio-guiado eco-vazio">
                <Package size={22} strokeWidth={1.8} aria-hidden="true" />
                <strong>{t('int.emptyTitle')}</strong>
                <p>{t('int.emptyBody')}</p>
              </div>
            )}

            <form className="eco-form" onSubmit={(e) => void handleSave(e)} noValidate>
              <div className="eco-form-linha">
                <div className="campo">
                  <label htmlFor="eco-env">{t('int.envLabel')}</label>
                  <Seletor
                    id="eco-env"
                    label={t('int.envLabel')}
                    value={environment}
                    options={[
                      { value: 'sandbox', label: t('int.envSandbox') },
                      { value: 'production', label: t('int.envProduction') },
                    ]}
                    onChange={(v) => setEnvironment(v as Environment)}
                  />
                </div>

                <div className="campo">
                  <label htmlFor="eco-source">{t('int.sourceLabel')}</label>
                  <input
                    id="eco-source"
                    type="text"
                    value={sourceApp}
                    onChange={(e) => setSourceApp(e.target.value)}
                    placeholder={t('int.sourcePh')}
                  />
                </div>
              </div>

              <div className="campo">
                <label htmlFor="eco-tenant-ref">{t('int.tenantRefLabel')}</label>
                <input
                  id="eco-tenant-ref"
                  type="text"
                  value={tenantRef}
                  onChange={(e) => setTenantRef(e.target.value)}
                  placeholder={t('int.tenantRefPh')}
                  autoComplete="off"
                />
              </div>

              <div className="campo">
                <label htmlFor="eco-secret">{t('int.secretLabel')}</label>
                <div className="segredo-input-wrap">
                  <input
                    id="eco-secret"
                    type={showSecret ? 'text' : 'password'}
                    value={secret}
                    onChange={(e) => setSecret(e.target.value)}
                    placeholder={t('int.secretPh')}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    className="btn btn-fantasma segredo-olho"
                    aria-label={showSecret ? t('int.hideSecret') : t('int.showSecret')}
                    aria-pressed={showSecret}
                    onClick={() => setShowSecret((v) => !v)}
                  >
                    {showSecret ? (
                      <EyeOff size={16} aria-hidden="true" />
                    ) : (
                      <Eye size={16} aria-hidden="true" />
                    )}
                  </button>
                </div>
                <span className="ajuda">{t('int.secretHelp')}</span>
              </div>

              {formError && (
                <p className="erro-campo" role="alert">
                  {formError}
                </p>
              )}

              <div className="eco-form-acoes">
                <button type="submit" className="btn btn-primario" disabled={saving}>
                  {saving ? t('int.saving') : t('int.save')}
                </button>
              </div>
            </form>
          </section>

          <div className="eco-coluna-dir">
            <section className="painel eco-bloco" aria-labelledby="eco-endpoints-titulo">
              <h2 id="eco-endpoints-titulo">{t('int.endpointsTitle')}</h2>
              <div className="eco-endpoint-lista">
                <div className="eco-endpoint-item">
                  <span className="meta-linha">{t('int.eventsUrl')}</span>
                  <div className="snippet eco-snippet">
                    <code className="mono">{endpoints.events || '/api/ecossistema/eventos'}</code>
                    <button
                      type="button"
                      className="btn btn-contorno"
                      onClick={() => void copyUrl('events', endpoints.events)}
                    >
                      {copiedKey === 'events' ? (
                        <>
                          <Check size={14} aria-hidden="true" /> {t('int.copied')}
                        </>
                      ) : (
                        <>
                          <Copy size={14} aria-hidden="true" /> {t('int.copy')}
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="eco-endpoint-item">
                  <span className="meta-linha">{t('int.discoveryUrl')}</span>
                  <div className="snippet eco-snippet">
                    <code className="mono">
                      {endpoints.discovery || '/.well-known/ecossistema.json'}
                    </code>
                    <button
                      type="button"
                      className="btn btn-contorno"
                      onClick={() => void copyUrl('discovery', endpoints.discovery)}
                    >
                      {copiedKey === 'discovery' ? (
                        <>
                          <Check size={14} aria-hidden="true" /> {t('int.copied')}
                        </>
                      ) : (
                        <>
                          <Copy size={14} aria-hidden="true" /> {t('int.copy')}
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </section>

            <section className="painel eco-bloco" aria-labelledby="eco-configs-titulo">
              <h2 id="eco-configs-titulo">{t('int.configsTitle')}</h2>
              {configs.length === 0 ? (
                <p className="ajuda">{t('int.emptyTitle')}</p>
              ) : (
                <div className="eco-configs-lista">
                  {configs.map((cfg) => (
                    <div
                      key={cfg.id}
                      className="lista-linha lista-linha-topo eco-config-linha"
                      data-env={cfg.environment}
                    >
                      <div className="cresce eco-config-meta">
                        <div className="eco-config-cab">
                          <strong>
                            {cfg.environment === 'sandbox'
                              ? t('int.envSandbox')
                              : t('int.envProduction')}
                          </strong>
                          <span className="chip">{cfg.sourceApp}</span>
                          {cfg.active ? (
                            <Selo tom="ok">{t('int.statusActive')}</Selo>
                          ) : (
                            <Selo tom="falha">{t('int.statusRevoked')}</Selo>
                          )}
                        </div>
                        <span className="meta-linha mono">{cfg.tenantRef}</span>
                        <span className="meta-linha">
                          {t('int.secretMasked')} ·{' '}
                          {t('int.updatedAt', {
                            date: `${formatDate(cfg.updatedAt, locale)} ${formatTime(cfg.updatedAt, locale)}`,
                          })}
                        </span>
                      </div>
                      {cfg.active && (
                        <button
                          type="button"
                          className="btn btn-perigo"
                          onClick={() => setRevokeTarget(cfg)}
                        >
                          {t('int.revoke')}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </PainelAba>

      <PainelAba nome="integracoes" id="modulo" ativa={aba}>
        <section className="painel eco-bloco" aria-labelledby="eco-modulo-titulo">
          <h2 id="eco-modulo-titulo">{t('int.moduleTitle')}</h2>
          <p className="ajuda">{t('int.moduleBody')}</p>
          <div className="eco-form-linha">
            <div className="campo">
              <label htmlFor="eco-modulo-env">{t('int.envLabel')}</label>
              <Seletor
                id="eco-modulo-env"
                label={t('int.envLabel')}
                value={moduleEnvironment}
                options={[
                  { value: 'sandbox', label: t('int.envSandbox') },
                  { value: 'production', label: t('int.envProduction') },
                ]}
                onChange={(v) => setModuleEnvironment(v as Environment)}
              />
            </div>
            <div className="campo">
              <span className="meta-linha">{t('int.moduleKeysTitle')}</span>
              <div className="eco-escopos">
                <button
                  type="button"
                  className="eco-escopo-btn"
                  aria-pressed={scopeRead}
                  onClick={() => setScopeRead((v) => !v)}
                >
                  {scopeRead && <Check size={14} aria-hidden="true" />}
                  {t('int.scopeRead')} · followups:read
                </button>
                <button
                  type="button"
                  className="eco-escopo-btn"
                  aria-pressed={scopeWrite}
                  onClick={() => setScopeWrite((v) => !v)}
                >
                  {scopeWrite && <Check size={14} aria-hidden="true" />}
                  {t('int.scopeWrite')} · followups:write
                </button>
              </div>
            </div>
          </div>
          <div className="eco-form-acoes">
            <button
              type="button"
              className="btn btn-primario"
              disabled={generatingKey}
              onClick={() => void handleGenerateKey()}
            >
              <KeyRound size={16} aria-hidden="true" />
              {generatingKey ? t('int.moduleGenerating') : t('int.moduleGenerate')}
            </button>
          </div>
          {moduleKeys.length === 0 ? (
            <p className="ajuda">{t('int.moduleKeysEmpty')}</p>
          ) : (
            <div className="eco-configs-lista">
              {moduleKeys.map((key) => (
                <div key={key.id} className="lista-linha lista-linha-topo eco-config-linha">
                  <div className="cresce eco-config-meta">
                    <div className="eco-config-cab">
                      <strong className="mono">{key.keyPrefix}…</strong>
                      <span className="chip">{key.environment}</span>
                      {key.scopes.map((scope) => (
                        <span key={scope} className="chip mono">
                          {scope}
                        </span>
                      ))}
                      {key.active ? (
                        <Selo tom="ok">{t('int.statusActive')}</Selo>
                      ) : (
                        <Selo tom="falha">{t('int.statusRevoked')}</Selo>
                      )}
                    </div>
                    <span className="meta-linha">
                      {t('int.moduleCreated', {
                        date: `${formatDate(key.createdAt, locale)} ${formatTime(key.createdAt, locale)}`,
                      })}
                      {' · '}
                      {key.lastUsedAt
                        ? t('int.moduleLastUsed', {
                            date: `${formatDate(key.lastUsedAt, locale)} ${formatTime(key.lastUsedAt, locale)}`,
                          })
                        : t('int.moduleNeverUsed')}
                    </span>
                  </div>
                  {key.active && (
                    <button
                      type="button"
                      className="btn btn-perigo"
                      onClick={() => setRevokeKeyTarget(key)}
                    >
                      {t('int.revoke')}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </PainelAba>

      <PainelAba nome="integracoes" id="eventos" ativa={aba}>
        <section className="painel eco-bloco eco-eventos" aria-labelledby="eco-eventos-titulo">
          <h2 id="eco-eventos-titulo">{t('int.eventsTitle')}</h2>
          {events.length === 0 ? (
            <p className="ajuda">{t('int.eventsEmpty')}</p>
          ) : (
            <div className="eco-eventos-lista">
              {events.map((evt) => {
                const statusKey =
                  evt.status === 'processed' ? 'int.status.processed' : 'int.status.ignored';
                const cbKey =
                  evt.callbackStatus === 'sent'
                    ? 'int.cb.sent'
                    : evt.callbackStatus === 'failed'
                      ? 'int.cb.failed'
                      : 'int.cb.none';
                return (
                  <div key={evt.id} className="lista-linha lista-linha-topo eco-evento-linha">
                    <div className="cresce eco-evento-info">
                      <div className="eco-evento-topo">
                        <strong className="mono">{evt.type}</strong>
                        <span className="chip">
                          {evt.source} · {evt.environment}
                        </span>
                        <Selo tom={evt.status === 'ignored' ? 'aguardando' : 'ok'}>
                          {t(statusKey)}
                        </Selo>
                      </div>
                      {evt.summaryMin && <span className="meta-linha">{evt.summaryMin}</span>}
                      <div className="eco-evento-detalhes">
                        <span className="meta-linha mono">
                          {t('int.colCorrelation')}: {evt.correlationId}
                        </span>
                        <span className="meta-linha tab">
                          {formatDate(evt.createdAt, locale)} {formatTime(evt.createdAt, locale)}
                        </span>
                      </div>
                    </div>

                    <div className="eco-evento-callback">
                      <Selo
                        tom={
                          evt.callbackStatus === 'sent'
                            ? 'ok'
                            : evt.callbackStatus === 'failed'
                              ? 'falha'
                              : 'aguardando'
                        }
                      >
                        {t(cbKey)}
                      </Selo>
                      {evt.callbackAttempts > 0 && (
                        <span className="meta-linha tab">
                          {t('int.attempts', { n: evt.callbackAttempts })}
                        </span>
                      )}
                      {evt.callbackLastError && (
                        <span className="erro-campo">{evt.callbackLastError}</span>
                      )}
                      {evt.callbackStatus === 'failed' && (
                        <button
                          type="button"
                          className="btn btn-contorno"
                          disabled={resendingId === evt.id}
                          onClick={() => void handleResend(evt)}
                        >
                          <RefreshCw size={14} aria-hidden="true" />
                          {resendingId === evt.id ? t('int.resending') : t('int.resend')}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </PainelAba>

      <Modal
        open={Boolean(revokeTarget)}
        title={t('int.revokeTitle', { env: revokeTarget?.environment ?? '' })}
        onClose={() => setRevokeTarget(null)}
      >
        <p>{t('int.revokeBody')}</p>
        <div className="dialog-acoes">
          <button type="button" className="btn btn-fantasma" onClick={() => setRevokeTarget(null)}>
            {t('int.revokeCancel')}
          </button>
          <button
            type="button"
            className="btn btn-perigo"
            onClick={() => {
              if (revokeTarget) void handleRevoke(revokeTarget);
            }}
          >
            {t('int.revokeConfirm')}
          </button>
        </div>
      </Modal>

      <Modal
        open={Boolean(onceKey)}
        title={t('int.moduleOnceTitle')}
        onClose={() => setOnceKey(null)}
      >
        <div className="eco-chave-unica">
          <p>{t('int.moduleOnceBody')}</p>
          <code className="mono" data-testid="module-key-once">
            {onceKey}
          </code>
          <div className="dialog-acoes">
            <button
              type="button"
              className="btn btn-contorno"
              onClick={() => {
                if (onceKey) {
                  void navigator.clipboard?.writeText(onceKey).catch(() => undefined);
                  setOnceCopied(true);
                }
              }}
            >
              {onceCopied ? (
                <>
                  <Check size={14} aria-hidden="true" /> {t('int.copied')}
                </>
              ) : (
                <>
                  <Copy size={14} aria-hidden="true" /> {t('int.copy')}
                </>
              )}
            </button>
            <button type="button" className="btn btn-primario" onClick={() => setOnceKey(null)}>
              {t('int.moduleOnceDone')}
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(revokeKeyTarget)}
        title={t('int.moduleRevokeTitle')}
        onClose={() => setRevokeKeyTarget(null)}
      >
        <p>{t('int.moduleRevokeBody')}</p>
        <div className="dialog-acoes">
          <button
            type="button"
            className="btn btn-fantasma"
            onClick={() => setRevokeKeyTarget(null)}
          >
            {t('int.revokeCancel')}
          </button>
          <button
            type="button"
            className="btn btn-perigo"
            onClick={() => {
              if (revokeKeyTarget) void handleRevokeKey(revokeKeyTarget);
            }}
          >
            {t('int.revokeConfirm')}
          </button>
        </div>
      </Modal>
    </div>
  );
}
