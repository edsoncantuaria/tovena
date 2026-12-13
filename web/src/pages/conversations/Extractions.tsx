import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Selo } from '../../components/Selo.js';
import { formatBrl } from '../../lib/format.js';
import { t, type Locale } from '../../i18n/messages.js';
import type { ExtractionItem } from './types.js';

const DOC_LABEL: Record<string, string> = {
  receipt: 'Comprovante',
  quote: 'Orçamento',
  order: 'Pedido',
};

export function ExtractForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (rawText: string) => Promise<boolean>;
  onCancel: () => void;
}): ReactNode {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault();
    setBusy(true);
    const done = await onSubmit(text.trim());
    setBusy(false);
    if (done) onCancel();
  }

  return (
    <form className="extrai surgir" onSubmit={(e) => void submit(e)}>
      <label htmlFor="extract-raw">Texto do comprovante ou orçamento enviado pelo lead</label>
      <textarea
        id="extract-raw"
        value={text}
        minLength={5}
        required
        onChange={(e) => setText(e.target.value)}
        placeholder="Ex.: Comprovante Pix - Pagador: João - Valor: R$ 240,00 - 11/12/2026"
      />
      <div className="dialog-acoes">
        <button type="button" className="btn btn-fantasma" onClick={onCancel}>
          Cancelar
        </button>
        <button
          type="submit"
          className="btn btn-primario"
          disabled={busy || text.trim().length < 5}
        >
          {busy ? 'Extraindo…' : 'Extrair dados'}
        </button>
      </div>
    </form>
  );
}

export function ExtractionList({
  extractions,
  locale,
  onApprove,
}: {
  extractions: ExtractionItem[];
  locale: Locale;
  onApprove: (id: string) => void;
}): ReactNode {
  const pendingCount = extractions.filter((ex) => ex.needsReview === 1).length;
  const [open, setOpen] = useState(pendingCount > 0);

  useEffect(() => {
    if (pendingCount > 0) setOpen(true);
  }, [pendingCount]);

  if (extractions.length === 0) return null;

  return (
    <div className="extraidos-bloco">
      <button
        type="button"
        className="extraidos-barra"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {pendingCount > 0 ? (
          <Selo tom="aguardando">
            {pendingCount}{' '}
            {t(
              locale,
              pendingCount === 1 ? 'conv.extractionsPending' : 'conv.extractionsPendingPlural',
            )}
          </Selo>
        ) : (
          <span className="extraidos-resumo">
            {extractions.length}{' '}
            {t(
              locale,
              extractions.length === 1
                ? 'conv.extractionsReviewed'
                : 'conv.extractionsReviewedPlural',
            )}
          </span>
        )}
        <span className="extraidos-toggle">{t(locale, open ? 'conv.hide' : 'conv.show')}</span>
      </button>
      {open &&
        extractions.map((ex) => {
          const parsed = JSON.parse(ex.extractedJson) as {
            payerOrClient?: string | null;
            amountCents?: number | null;
          };
          return (
            <div key={ex.id} className="extraido surgir">
              <span>
                <strong>
                  {DOC_LABEL[ex.docType] ?? 'Documento'}
                  {parsed.amountCents != null ? ` de ${formatBrl(parsed.amountCents)}` : ''}
                </strong>
                {parsed.payerOrClient ?? 'Pagador não identificado'} · confiança{' '}
                {Math.round(ex.confidence * 100)}%
              </span>
              {ex.needsReview === 1 ? (
                <button type="button" className="btn btn-contorno" onClick={() => onApprove(ex.id)}>
                  Revisar e aprovar
                </button>
              ) : (
                <Selo tom="ok">Revisado</Selo>
              )}
            </div>
          );
        })}
    </div>
  );
}
