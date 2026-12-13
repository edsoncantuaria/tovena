import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Selo } from '../components/Selo.js';
import { Modal } from '../components/Modal.js';
import { PopoverInfo } from '../components/PopoverInfo.js';
import { Toast } from '../components/Toast.js';
import { Numero, Seletor } from '../components/Controles.js';
import { OPCOES_IDIOMA } from '../components/idiomas.js';
import { SearchIcon } from '../components/Icons.js';
import { apiFetch } from '../lib/api.js';
import { t, type Locale } from '../i18n/messages.js';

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

export function AgentPage({ locale }: { locale: Locale }): ReactNode {
  const [config, setConfig] = useState<AgentConfig>({
    agentName: 'Kavren',
    locale: 'pt-BR',
    agentTone: 'profissional',
    openingHours: '07:00-20:00',
    followupHours: 4,
    minConfidence: 85,
    collectAfterHours: true,
  });
  const [docs, setDocs] = useState<KnowledgeDoc[]>([]);
  const [tokens, setTokens] = useState<McpTokenItem[]>([]);
  const [docSearch, setDocSearch] = useState('');
  const [savedToast, setSavedToast] = useState(false);
  const savedTimer = useRef<number | null>(null);

  const [showAddDoc, setShowAddDoc] = useState(false);
  const [viewDoc, setViewDoc] = useState<KnowledgeDoc | null>(null);
  const [deleteDoc, setDeleteDoc] = useState<KnowledgeDoc | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newIsPrice, setNewIsPrice] = useState(true);
  const [issuedRawToken, setIssuedRawToken] = useState('');

  async function loadAll(): Promise<void> {
    const res = await apiFetch<{
      config: AgentConfig;
      documents: KnowledgeDoc[];
      mcpTokens: McpTokenItem[];
    }>('/api/agent/config');
    setConfig(res.config);
    setDocs(res.documents);
    setTokens(res.mcpTokens);
  }

  useEffect(() => {
    void loadAll();
    return () => {
      if (savedTimer.current !== null) window.clearTimeout(savedTimer.current);
    };
  }, []);

  async function handleSave(): Promise<void> {
    await apiFetch('/api/agent/config', {
      method: 'PUT',
      body: JSON.stringify(config),
    });
    if (savedTimer.current !== null) window.clearTimeout(savedTimer.current);
    setSavedToast(true);
    savedTimer.current = window.setTimeout(() => setSavedToast(false), 3500);
  }

  async function handleAddDoc(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) return;
    const res = await apiFetch<{ document: KnowledgeDoc }>('/api/agent/knowledge', {
      method: 'POST',
      body: JSON.stringify({
        title: newTitle.trim(),
        kind: 'document',
        content: newContent.trim(),
        isPriceSource: newIsPrice,
      }),
    });
    setDocs((prev) => [res.document, ...prev]);
    setNewTitle('');
    setNewContent('');
    setShowAddDoc(false);
  }

  async function handleDeleteDoc(): Promise<void> {
    if (!deleteDoc) return;
    await apiFetch(`/api/agent/knowledge/${deleteDoc.id}`, { method: 'DELETE' });
    setDocs((prev) => prev.filter((d) => d.id !== deleteDoc.id));
    setDeleteDoc(null);
  }

  async function handleCreateMcpToken(): Promise<void> {
    const res = await apiFetch<{ id: string; rawToken: string; allowedTools: string[] }>(
      '/api/agent/mcp-tokens',
      {
        method: 'POST',
        body: JSON.stringify({ name: 'Integração MCP' }),
      },
    );
    setIssuedRawToken(res.rawToken);
    void loadAll();
  }

  const visibleDocs = docs.filter((d) => d.title.toLowerCase().includes(docSearch.toLowerCase()));

  return (
    <div>
      <div className="cabeca-pagina">
        <div>
          <h1>{t(locale, 'agent.title')}</h1>
          <p className="sub">Como o Kavren fala, quando responde e de onde tira cada preço.</p>
        </div>
        <button type="button" className="btn btn-primario" onClick={() => void handleSave()}>
          {t(locale, 'agent.save')}
        </button>
      </div>

      <section className="secao-config">
        <h2>Identidade e regras</h2>
        <div className="grade-config" style={{ marginTop: 16 }}>
          <div className="campo">
            <label htmlFor="agent-name">Nome do agente</label>
            <input
              id="agent-name"
              type="text"
              value={config.agentName}
              onChange={(e) => setConfig({ ...config, agentName: e.target.value })}
            />
          </div>
          <div className="campo">
            <label htmlFor="agent-locale">Idioma de resposta</label>
            <Seletor
              id="agent-locale"
              label="Idioma de resposta"
              value={config.locale}
              options={OPCOES_IDIOMA}
              onChange={(v) => setConfig({ ...config, locale: v as AgentConfig['locale'] })}
            />
          </div>
          <div className="campo">
            <label htmlFor="agent-tone">Tom de voz</label>
            <Seletor
              id="agent-tone"
              label="Tom de voz"
              value={config.agentTone}
              options={[
                { value: 'profissional', label: 'Profissional' },
                { value: 'humanizado', label: 'Humanizado' },
              ]}
              onChange={(v) => setConfig({ ...config, agentTone: v as AgentConfig['agentTone'] })}
            />
          </div>
          <div className="campo">
            <label htmlFor="agent-hours">Horário de atendimento</label>
            <input
              id="agent-hours"
              type="text"
              value={config.openingHours}
              onChange={(e) => setConfig({ ...config, openingHours: e.target.value })}
            />
          </div>
          <div className="campo">
            <label htmlFor="agent-followup">Follow-up sem resposta (horas)</label>
            <Numero
              id="agent-followup"
              label="Follow-up sem resposta (horas)"
              min={1}
              max={72}
              value={config.followupHours}
              onChange={(v) => setConfig({ ...config, followupHours: v })}
            />
          </div>
          <div className="campo">
            <label htmlFor="agent-conf">Confiança mínima antes de passar para o time (%)</label>
            <Numero
              id="agent-conf"
              label="Confiança mínima (%)"
              min={50}
              max={99}
              value={config.minConfidence}
              onChange={(v) => setConfig({ ...config, minConfidence: v })}
            />
          </div>
        </div>
      </section>

      <section className="secao-config">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <h2>Base de conhecimento</h2>
            <PopoverInfo
              label="Sobre a base"
              title="Fonte obrigatória"
              body="O Kavren só responde preços que estejam nestes documentos e cita exatamente a seção."
            />
          </div>
          <button type="button" className="btn btn-contorno" onClick={() => setShowAddDoc(true)}>
            Adicionar documento
          </button>
        </div>

        <span className="busca" style={{ maxWidth: 340, margin: '14px 0 8px' }}>
          <SearchIcon />
          <input
            type="text"
            value={docSearch}
            onChange={(e) => setDocSearch(e.target.value)}
            placeholder="Buscar documento na base"
            aria-label="Buscar documento na base"
          />
        </span>

        <div>
          {visibleDocs.map((doc) => (
            <div key={doc.id} className="lista-linha">
              <span className="cresce">
                <strong style={{ fontSize: '0.9375rem' }}>{doc.title}</strong>
                <span style={{ fontSize: 'var(--micro)', color: 'var(--texto-2)' }}>
                  atualizado em {doc.updatedAt.slice(0, 10)} · usado {doc.usageCount} vezes
                </span>
              </span>
              {doc.isPriceSource === 1 && <Selo tom="ok">fonte de preço</Selo>}
              <button type="button" className="btn btn-contorno" onClick={() => setViewDoc(doc)}>
                Ver conteúdo
              </button>
              <button type="button" className="btn btn-perigo" onClick={() => setDeleteDoc(doc)}>
                Excluir
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="secao-config">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <h2>Acesso MCP do negócio</h2>
            <p style={{ margin: '4px 0 0', fontSize: 'var(--pequeno)', color: 'var(--texto-2)' }}>
              Conecte seu cliente MCP para consultar leads, agenda e base de conhecimento com token
              próprio.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-contorno"
            onClick={() => void handleCreateMcpToken()}
          >
            Gerar token MCP
          </button>
        </div>
        {issuedRawToken && (
          <div className="snippet" style={{ marginTop: 12 }}>
            <code>{issuedRawToken}</code>
          </div>
        )}
        <div style={{ marginTop: 12 }}>
          {tokens.map((tk) => (
            <div key={tk.id} className="lista-linha">
              <span className="cresce">
                <strong>{tk.name}</strong>
                <span style={{ fontSize: 'var(--micro)', color: 'var(--texto-2)' }}>
                  ferramentas: {tk.allowedTools.join(', ')}
                </span>
              </span>
              <Selo tom="ok">ativo</Selo>
            </div>
          ))}
        </div>
      </section>

      <Modal open={showAddDoc} title="Adicionar documento" onClose={() => setShowAddDoc(false)}>
        <form onSubmit={handleAddDoc}>
          <div className="campo">
            <label htmlFor="doc-title">Nome do documento</label>
            <input
              id="doc-title"
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              required
            />
          </div>
          <div className="campo">
            <label htmlFor="doc-content">Conteúdo (Markdown ou texto)</label>
            <textarea
              id="doc-content"
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              required
            />
          </div>
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              marginBottom: 16,
              fontSize: 'var(--pequeno)',
            }}
          >
            <input
              type="checkbox"
              checked={newIsPrice}
              onChange={(e) => setNewIsPrice(e.target.checked)}
            />
            Este documento é fonte oficial de preços
          </label>
          <div className="dialog-acoes">
            <button type="button" className="btn btn-fantasma" onClick={() => setShowAddDoc(false)}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primario">
              Adicionar
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(viewDoc)} title={viewDoc?.title ?? ''} onClose={() => setViewDoc(null)}>
        <pre
          style={{
            whiteSpace: 'pre-wrap',
            fontFamily: 'inherit',
            fontSize: 'var(--pequeno)',
            color: 'var(--texto-2)',
          }}
        >
          {viewDoc?.content}
        </pre>
        <div className="dialog-acoes">
          <button type="button" className="btn btn-contorno" onClick={() => setViewDoc(null)}>
            Fechar
          </button>
        </div>
      </Modal>

      <Modal
        open={Boolean(deleteDoc)}
        title="Excluir documento?"
        onClose={() => setDeleteDoc(null)}
      >
        <p>
          <strong>{deleteDoc?.title}</strong> sai da base de conhecimento imediatamente.
        </p>
        <div className="dialog-acoes">
          <button type="button" className="btn btn-fantasma" onClick={() => setDeleteDoc(null)}>
            Manter
          </button>
          <button type="button" className="btn btn-perigo" onClick={() => void handleDeleteDoc()}>
            Excluir
          </button>
        </div>
      </Modal>
      {savedToast && <Toast text={t(locale, 'agent.saved')} />}
    </div>
  );
}
