import { useState, type FormEvent, type ReactNode } from 'react';
import { Modal } from './Modal.js';
import { FotoCampo, Seletor } from './Controles.js';
import { apiFetch } from '../lib/api.js';
import {
  centavosDe,
  ehTelefone,
  mascaraTelefone,
  reaisParaCampo,
  telefoneParaApi,
  telefoneValido,
} from '../lib/mascaras.js';
import { CHANNELS, patchLead, type LeadItem } from '../lib/leads.js';
import { useT, type MsgKey } from '../i18n/messages.js';

interface Props {
  open: boolean;
  /** Presente: edita o lead em vez de criar. */
  lead?: LeadItem;
  onClose: () => void;
  onSaved: (lead: LeadItem) => void;
}

const CHANNEL_KEY: Record<(typeof CHANNELS)[number], MsgKey> = {
  whatsapp: 'channel.whatsapp',
  widget: 'channel.widgetFull',
  instagram: 'channel.instagram',
  telegram: 'channel.telegram',
  voz: 'channel.vozFull',
};

export function LeadModal(props: Props): ReactNode {
  const t = useT();
  return (
    <Modal
      open={props.open}
      title={props.lead ? t('lead.editTitle') : t('funnel.modalNew')}
      onClose={props.onClose}
    >
      <Formulario {...props} />
    </Modal>
  );
}

function Formulario({ lead, onClose, onSaved }: Props): ReactNode {
  const t = useT();
  // Identificadores de canal (@usuário, ID do widget) ligam a conversa ao lead: não se editam.
  const identificador = lead && lead.contact && !ehTelefone(lead.contact) ? lead.contact : '';
  const telefoneAtual = lead && !identificador ? mascaraTelefone(lead.contact) : '';
  const [nome, setNome] = useState(lead?.name ?? '');
  const [canal, setCanal] = useState(lead?.channel ?? 'whatsapp');
  const [telefone, setTelefone] = useState(telefoneAtual);
  const [saiuTelefone, setSaiuTelefone] = useState(false);
  const [resumo, setResumo] = useState(lead?.summary ?? '');
  const [valor, setValor] = useState(reaisParaCampo(lead?.estimatedValueCents ?? 42_000));
  const [foto, setFoto] = useState(lead?.photoUrl ?? '');
  const [detalhes, setDetalhes] = useState(false);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  const telefoneMudou = telefone !== telefoneAtual;
  const telefoneRuim = telefone !== '' && telefoneMudou && !telefoneValido(telefone);
  const centavos = centavosDe(valor);

  async function salvar(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (salvando) return;
    setSaiuTelefone(true);
    if (nome.trim().length < 2) return setErro(t('funnel.errName'));
    if (telefoneRuim) return setErro(t('common.phoneInvalid'));
    if (centavos === null) {
      setDetalhes(true);
      return setErro(t('common.moneyInvalid'));
    }
    setErro('');
    setSalvando(true);
    const comum = {
      name: nome.trim(),
      summary: resumo.trim(),
      estimatedValueCents: centavos,
      photoUrl: foto,
    };
    const contato = telefone ? telefoneParaApi(telefone) : '';
    try {
      if (lead) {
        const mudouContato = !identificador && telefoneMudou;
        onSaved(
          await patchLead(lead.id, { ...comum, ...(mudouContato ? { contact: contato } : {}) }),
        );
      } else {
        const res = await apiFetch<{ lead: LeadItem }>('/api/leads', {
          method: 'POST',
          body: JSON.stringify({ ...comum, channel: canal, contact: contato }),
        });
        onSaved(res.lead);
      }
    } catch (err) {
      setErro(err instanceof Error ? err.message : t('common.serverError'));
      setSalvando(false);
    }
  }

  return (
    <form onSubmit={(e) => void salvar(e)} noValidate>
      <div className="campo">
        <label htmlFor="novo-lead-nome">{t('funnel.fieldName')}</label>
        <input
          id="novo-lead-nome"
          type="text"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder={t('funnel.fieldNamePh')}
          required
        />
      </div>
      <div className="campo-dupla">
        {!lead && (
          <div className="campo">
            <label htmlFor="novo-lead-canal">{t('funnel.fieldChannel')}</label>
            <Seletor
              id="novo-lead-canal"
              label={t('funnel.fieldChannel')}
              value={canal}
              options={CHANNELS.map((c) => ({ value: c, label: t(CHANNEL_KEY[c]) }))}
              onChange={setCanal}
            />
          </div>
        )}
        <div className="campo">
          <label htmlFor="novo-lead-fone">{t('common.phone')}</label>
          {identificador ? (
            <span className="ajuda mono">{identificador}</span>
          ) : (
            <input
              id="novo-lead-fone"
              type="tel"
              inputMode="tel"
              autoComplete="off"
              value={telefone}
              placeholder="(11) 98765-4321"
              aria-invalid={saiuTelefone && telefoneRuim}
              onChange={(e) => setTelefone(mascaraTelefone(e.target.value))}
              onBlur={() => setSaiuTelefone(true)}
            />
          )}
          {saiuTelefone && telefoneRuim && (
            <span className="erro-texto">{t('common.phoneInvalid')}</span>
          )}
        </div>
      </div>
      <div className="campo">
        <label htmlFor="novo-lead-resumo">{t('funnel.fieldSummary')}</label>
        <input
          id="novo-lead-resumo"
          type="text"
          maxLength={400}
          value={resumo}
          onChange={(e) => setResumo(e.target.value)}
          placeholder={t('funnel.fieldSummaryPh')}
        />
      </div>
      <details
        className="mais-detalhes"
        open={detalhes}
        onToggle={(e) => setDetalhes(e.currentTarget.open)}
      >
        <summary>{t('common.moreDetails')}</summary>
        <div className="campo">
          <label htmlFor="novo-lead-valor">{t('funnel.fieldValue')}</label>
          <input
            id="novo-lead-valor"
            type="text"
            inputMode="decimal"
            className="tab"
            value={valor}
            aria-invalid={centavos === null}
            onChange={(e) => setValor(e.target.value)}
            onBlur={() => centavos !== null && setValor(reaisParaCampo(centavos))}
          />
          {centavos === null && <span className="erro-texto">{t('common.moneyInvalid')}</span>}
        </div>
        <div className="campo">
          <span className="rotulo">{t('funnel.fieldPhoto')}</span>
          <FotoCampo
            label={t('funnel.fieldPhotoLabel')}
            value={foto}
            nome={nome}
            onChange={setFoto}
          />
        </div>
      </details>
      {erro && (
        <div className="erro-campo" role="alert">
          {erro}
        </div>
      )}
      <div className="dialog-acoes">
        <button type="button" className="btn btn-fantasma" onClick={onClose}>
          {t('common.cancel')}
        </button>
        <button type="submit" className="btn btn-primario" disabled={salvando}>
          {salvando ? t('common.saving') : lead ? t('common.save') : t('funnel.submitNew')}
        </button>
      </div>
    </form>
  );
}
