import { useState, type FormEvent, type ReactNode } from 'react';
import { Plus } from 'lucide-react';
import { Abas, PainelAba } from '../components/Abas.js';
import { Carregando, EstadoErro } from '../components/Estados.js';
import { Selo } from '../components/Selo.js';
import { Modal } from '../components/Modal.js';
import { PopoverInfo } from '../components/PopoverInfo.js';
import { Numero, Seletor } from '../components/Controles.js';
import { opcoesIdioma } from '../components/idiomas.js';
import { SearchIcon } from '../components/Icons.js';
import { useShellCta } from '../components/ShellCta.js';
import { useAviso } from '../components/Avisos.js';
import { apiFetch } from '../lib/api.js';
import { useAbaUrl } from '../lib/abaUrl.js';
import { mascaraHorario } from '../lib/mascaras.js';
import { useRecurso } from '../lib/recurso.js';
import { useOcupado } from '../lib/useOcupado.js';
import { INTL_LOCALE, useLocale, useT } from '../i18n/messages.js';

interface AgentConfig {
  agentName: string;
  locale: 'en' | 'pt-BR' | 'es';
  agentTone: 'profissional' | 'humanizado';
  openingHours: string;
  followupHours: number;
  minConfidence: number;
  collectAfterHours: boolean;
}

interface KnowledgeDoc {
  id: string;
  title: string;
  kind: string;
  content: string;
  isPriceSource: number;
  usageCount: number;
  updatedAt: string;
}

interface McpTokenItem {
  id: string;
  name: string;
  allowedTools: string[];
  createdAt: string;
}

const TABS = ['identidade', 'conhecimento', 'acesso'] as const;

const HOURS = /^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/;
const validHours = (v: string): boolean => HOURS.test(v) && v.slice(6) > v.slice(0, 5);

const DEFAULT_CONFIG: AgentConfig = {
  agentName: 'Tovena',
  locale: 'pt-BR',
  agentTone: 'profissional',
  openingHours: '07:00-20:00',
  followupHours: 4,
  minConfidence: 85,
  collectAfterHours: true,
};

export function AgentPage(): ReactNode {
  const t = useT();
  const locale = useLocale();
  const notify = useAviso();
  const [aba, setAba] = useAbaUrl(TABS);
  const [ocupado, executar] = useOcupado();
  const [config, setConfig] = useState<AgentConfig>(DEFAULT_CONFIG);
  const [docSearch, setDocSearch] = useState('');
  const [error, setError] = useState('');

  const [docForm, setDocForm] = useState<{ doc?: KnowledgeDoc } | null>(null);
  const [viewDoc, setViewDoc] = useState<KnowledgeDoc | null>(null);
  const [deleteDoc, setDeleteDoc] = useState<KnowledgeDoc | null>(null);
  const [revokeToken, setRevokeToken] = useState<McpTokenItem | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newIsPrice, setNewIsPrice] = useState(true);
  const [docError, setDocError] = useState('');
  const [issuedRawToken, setIssuedRawToken] = useState('');

  const recurso = useRecurso(async (signal) => {
    const res = await apiFetch<{
      config: AgentConfig;
      documents: KnowledgeDoc[];
      mcpTokens: McpTokenItem[];
    }>('/api/agent/config', { signal });
    setConfig(res.config);
    return res;
  }, []);
  const docs = recurso.dados?.documents ?? [];
  const tokens = recurso.dados?.mcpTokens ?? [];
  const ready = recurso.dados !== null;
  const hoursOk = validHours(config.openingHours);

  /** Ações sem formulário: a falha vira aviso, nunca promessa solta. */
  const act = (key: string, action: () => Promise<void>) =>
    executar(key, async () => {
      try {
        await action();
      } catch (err) {
        notify(
          err instanceof Error ? err.message : t('common.serverError'),
          undefined,
          undefined,
          'erro',
        );
      }
    });

  function openDocForm(doc?: KnowledgeDoc): void {
    setNewTitle(doc?.title ?? '');
    setNewContent(doc?.content ?? '');
    setNewIsPrice(doc ? doc.isPriceSource === 1 : true);
    setDocError('');
    setDocForm({ doc });
  }

  async function handleSave(): Promise<void> {
    setError('');
    if (!hoursOk) {
      setAba('identidade');
      setError(t('agent.hoursInvalid'));
      return;
    }
    try {
      await apiFetch('/api/agent/config', { method: 'PUT', body: JSON.stringify(config) });
      notify(t('agent.saved'));
    } catch (err) {
      setError(err instanceof Error ? err.message : t('agent.saveFailed'));
    }
  }
  useShellCta(
    ready ? { label: t('agent.save'), onClick: () => executar('config', handleSave) } : null,
  );

  function submitDoc(e: FormEvent): void {
    e.preventDefault();
    setDocError('');
    const editing = docForm?.doc;
    executar('doc', async () => {
      try {
        const res = await apiFetch<{ document: KnowledgeDoc }>(
          editing ? `/api/agent/knowledge/${editing.id}` : '/api/agent/knowledge',
          {
            method: editing ? 'PUT' : 'POST',
            body: JSON.stringify({
              title: newTitle.trim(),
              kind: editing?.kind ?? 'document',
              content: newContent.trim(),
              isPriceSource: newIsPrice,
            }),
          },
        );
        recurso.alterar((d) => ({
          ...d,
          documents: editing
            ? d.documents.map((doc) => (doc.id === editing.id ? res.document : doc))
            : [res.document, ...d.documents],
        }));
        setDocForm(null);
        notify(t(editing ? 'agent.docSaved' : 'agent.docAdded'));
      } catch (err) {
        setDocError(err instanceof Error ? err.message : t('common.serverError'));
      }
    });
  }

  function handleDeleteDoc(): void {
    const target = deleteDoc;
    if (!target) return;
    act('delete', async () => {
      await apiFetch(`/api/agent/knowledge/${target.id}`, { method: 'DELETE' });
      recurso.alterar((d) => ({ ...d, documents: d.documents.filter((x) => x.id !== target.id) }));
      setDeleteDoc(null);
    });
  }

  function handleCreateMcpToken(): void {
    act('token', async () => {
      const res = await apiFetch<{ rawToken: string }>('/api/agent/mcp-tokens', {
        method: 'POST',
        body: JSON.stringify({ name: t('agent.mcpName') }),
      });
      setIssuedRawToken(res.rawToken);
      await recurso.recarregar();
    });
  }

  function handleRevoke(): void {
    const target = revokeToken;
    if (!target) return;
    act('revoke', async () => {
      await apiFetch(`/api/agent/mcp-tokens/${target.id}`, { method: 'DELETE' });
      recurso.alterar((d) => ({ ...d, mcpTokens: d.mcpTokens.filter((x) => x.id !== target.id) }));
      setRevokeToken(null);
    });
  }

  const visibleDocs = docs.filter((d) => d.title.toLowerCase().includes(docSearch.toLowerCase()));
  const dateOf = (iso: string) => new Date(iso).toLocaleDateString(INTL_LOCALE[locale]);

  return (
    <div>
      <div className="cabeca-pagina">
        <div>
          <h1>{t('agent.title')}</h1>
          <p className="sub">{t('agent.sub')}</p>
        </div>
      </div>
      {error && (
        <p className="erro-campo" role="alert">
          {error}
        </p>
      )}

      {recurso.erro && (
        <EstadoErro texto={recurso.erro} onTentar={() => void recurso.recarregar()} />
      )}
      {recurso.carregando && !ready && <Carregando linhas={4} />}

      <Abas
        nome="agente"
        rotulo={t('agent.tabs')}
        ativa={aba}
        onMudar={setAba}
        abas={[
          { id: 'identidade', rotulo: t('agent.identity') },
          { id: 'conhecimento', rotulo: t('agent.knowledge') },
          { id: 'acesso', rotulo: t('agent.tabMcp') },
        ]}
      />

      <PainelAba nome="agente" id="identidade" ativa={aba}>
        <section className="secao-config">
          <h2>{t('agent.identity')}</h2>
          <div className="grade-config">
            <div className="campo">
              <label htmlFor="agent-name">{t('agent.name')}</label>
              <input
                id="agent-name"
                type="text"
                value={config.agentName}
                onChange={(e) => setConfig({ ...config, agentName: e.target.value })}
              />
            </div>
            <div className="campo">
              <label htmlFor="agent-locale">{t('agent.language')}</label>
              <Seletor
                id="agent-locale"
                label={t('agent.language')}
                value={config.locale}
                options={opcoesIdioma(t)}
                onChange={(v) => setConfig({ ...config, locale: v as AgentConfig['locale'] })}
              />
            </div>
            <div className="campo">
              <label htmlFor="agent-tone">{t('agent.tone')}</label>
              <Seletor
                id="agent-tone"
                label={t('agent.tone')}
                value={config.agentTone}
                options={[
                  { value: 'profissional', label: t('agent.toneProfessional') },
                  { value: 'humanizado', label: t('agent.toneHuman') },
                ]}
                onChange={(v) => setConfig({ ...config, agentTone: v as AgentConfig['agentTone'] })}
              />
            </div>
            <div className="campo">
              <label htmlFor="agent-hours">{t('agent.hours')}</label>
              <input
                id="agent-hours"
                type="text"
                value={config.openingHours}
                placeholder="07:00-20:00"
                inputMode="numeric"
                aria-invalid={!hoursOk}
                onChange={(e) =>
                  setConfig({ ...config, openingHours: mascaraHorario(e.target.value) })
                }
              />
              {!hoursOk && <span className="erro-texto">{t('agent.hoursInvalid')}</span>}
            </div>
            <div className="campo">
              <label htmlFor="agent-followup">{t('agent.followup')}</label>
              <Numero
                id="agent-followup"
                label={t('agent.followup')}
                min={1}
                max={72}
                value={config.followupHours}
                onChange={(v) => setConfig({ ...config, followupHours: v })}
              />
            </div>
            <div className="campo">
              <label htmlFor="agent-conf">{t('agent.confidence')}</label>
              <Numero
                id="agent-conf"
                label={t('agent.confidenceShort')}
                min={50}
                max={99}
                value={config.minConfidence}
                onChange={(v) => setConfig({ ...config, minConfidence: v })}
              />
            </div>
          </div>
        </section>
      </PainelAba>

      <PainelAba nome="agente" id="conhecimento" ativa={aba}>
        <section className="secao-config">
          <div className="secao-cab">
            <div className="secao-titulo">
              <h2>{t('agent.knowledge')}</h2>
              <PopoverInfo
                label={t('agent.knowledgeAbout')}
                title={t('agent.knowledgeAboutTitle')}
                body={t('agent.knowledgeAboutBody')}
              />
            </div>
            <button type="button" className="btn btn-contorno" onClick={() => openDocForm()}>
              <Plus size={16} aria-hidden="true" /> {t('agent.addDoc')}
            </button>
          </div>
          {docs.length > 0 && (
            <span className="busca busca-curta">
              <SearchIcon />
              <input
                type="text"
                value={docSearch}
                onChange={(e) => setDocSearch(e.target.value)}
                placeholder={t('agent.docSearch')}
                aria-label={t('agent.docSearch')}
              />
            </span>
          )}
          <div>
            {visibleDocs.map((doc) => (
              <div key={doc.id} className="lista-linha">
                <span className="cresce">
                  <strong>{doc.title}</strong>
                  <span className="meta-linha">
                    {t('agent.docUpdated', { date: dateOf(doc.updatedAt), n: doc.usageCount })}
                  </span>
                </span>
                {doc.isPriceSource === 1 && <Selo tom="ok">{t('agent.priceSource')}</Selo>}
                <button type="button" className="btn btn-contorno" onClick={() => setViewDoc(doc)}>
                  {t('agent.viewDoc')}
                </button>
                <button type="button" className="btn btn-contorno" onClick={() => openDocForm(doc)}>
                  {t('agent.editDoc')}
                </button>
                <button type="button" className="btn btn-perigo" onClick={() => setDeleteDoc(doc)}>
                  {t('agent.deleteDoc')}
                </button>
              </div>
            ))}
            {docs.length === 0 && (
              <div className="vazio-guiado">
                <strong>{t('agent.docsEmptyTitle')}</strong>
                <p>{t('agent.docsEmptyBody')}</p>
                <button type="button" className="btn btn-primario" onClick={() => openDocForm()}>
                  <Plus size={16} aria-hidden="true" /> {t('agent.addDoc')}
                </button>
              </div>
            )}
            {docs.length > 0 && visibleDocs.length === 0 && (
              <p className="conv-vazio">{t('agent.docsNoMatch')}</p>
            )}
          </div>
        </section>
      </PainelAba>

      <PainelAba nome="agente" id="acesso" ativa={aba}>
        <section className="secao-config">
          <div className="secao-cab">
            <div>
              <h2>{t('agent.mcpTitle')}</h2>
              <p className="meta-linha">{t('agent.mcpBody')}</p>
            </div>
            <button
              type="button"
              className="btn btn-contorno"
              disabled={ocupado === 'token'}
              onClick={handleCreateMcpToken}
            >
              {t('agent.mcpCreate')}
            </button>
          </div>
          {issuedRawToken && (
            <div className="snippet">
              <code>{issuedRawToken}</code>
              <p className="meta-linha">{t('agent.mcpTokenShown')}</p>
            </div>
          )}
          <div>
            {tokens.map((tk) => (
              <div key={tk.id} className="lista-linha">
                <span className="cresce">
                  <strong>{tk.name}</strong>
                  <span className="meta-linha">
                    {t('agent.mcpTools', { tools: tk.allowedTools.join(', ') })}
                  </span>
                </span>
                <Selo tom="ok">{t('agent.mcpActive')}</Selo>
                <button type="button" className="btn btn-perigo" onClick={() => setRevokeToken(tk)}>
                  {t('agent.mcpRevoke')}
                </button>
              </div>
            ))}
          </div>
        </section>
      </PainelAba>

      <Modal
        open={Boolean(docForm)}
        title={t(docForm?.doc ? 'agent.modalEdit' : 'agent.modalAdd')}
        onClose={() => setDocForm(null)}
      >
        <form onSubmit={submitDoc}>
          <div className="campo">
            <label htmlFor="doc-title">{t('agent.docName')}</label>
            <input
              id="doc-title"
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              required
            />
          </div>
          <div className="campo">
            <label htmlFor="doc-content">{t('agent.docContent')}</label>
            <textarea
              id="doc-content"
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              required
            />
          </div>
          <label className="marca-linha">
            <input
              type="checkbox"
              checked={newIsPrice}
              onChange={(e) => setNewIsPrice(e.target.checked)}
            />
            {t('agent.docIsPrice')}
          </label>
          {docError && (
            <div className="erro-campo" role="alert">
              {docError}
            </div>
          )}
          <div className="dialog-acoes">
            <button type="button" className="btn btn-fantasma" onClick={() => setDocForm(null)}>
              {t('common.cancel')}
            </button>
            <button type="submit" className="btn btn-primario" disabled={ocupado === 'doc'}>
              {t(docForm?.doc ? 'common.save' : 'agent.docAdd')}
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(viewDoc)} title={viewDoc?.title ?? ''} onClose={() => setViewDoc(null)}>
        <pre className="doc-conteudo">{viewDoc?.content}</pre>
        <div className="dialog-acoes">
          <button type="button" className="btn btn-contorno" onClick={() => setViewDoc(null)}>
            {t('common.close')}
          </button>
        </div>
      </Modal>

      <Modal
        open={Boolean(deleteDoc)}
        title={t('agent.deleteTitle')}
        onClose={() => setDeleteDoc(null)}
      >
        <p>{t('agent.deleteBody', { title: deleteDoc?.title ?? '' })}</p>
        <div className="dialog-acoes">
          <button type="button" className="btn btn-fantasma" onClick={() => setDeleteDoc(null)}>
            {t('agent.deleteKeep')}
          </button>
          <button
            type="button"
            className="btn btn-perigo"
            disabled={ocupado === 'delete'}
            onClick={handleDeleteDoc}
          >
            {t('agent.deleteDoc')}
          </button>
        </div>
      </Modal>

      <Modal
        open={Boolean(revokeToken)}
        title={t('agent.mcpRevokeTitle')}
        onClose={() => setRevokeToken(null)}
      >
        <p>{t('agent.mcpRevokeBody', { name: revokeToken?.name ?? '' })}</p>
        <div className="dialog-acoes">
          <button type="button" className="btn btn-fantasma" onClick={() => setRevokeToken(null)}>
            {t('agent.mcpRevokeKeep')}
          </button>
          <button
            type="button"
            className="btn btn-perigo"
            disabled={ocupado === 'revoke'}
            onClick={handleRevoke}
          >
            {t('agent.mcpRevoke')}
          </button>
        </div>
      </Modal>
    </div>
  );
}
