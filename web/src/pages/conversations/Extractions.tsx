import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Selo } from '../../components/Selo.js';
import { formatBrl } from '../../lib/format.js';
import { useT } from '../../i18n/messages.js';
import type { ExtractionItem } from './types.js';

export function ExtractForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (rawText: string) => Promise<boolean>;
  onCancel: () => void;
}): ReactNode {
  const t = useT();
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
      <label htmlFor="extract-raw">{t('conv.extractLabel')}</label>
      <textarea
        id="extract-raw"
        value={text}
        minLength={5}
        required
        onChange={(e) => setText(e.target.value)}
        placeholder={t('conv.extractPh')}
      />
      <div className="dialog-acoes">
        <button type="button" className="btn btn-fantasma" onClick={onCancel}>
          {t('common.cancel')}
        </button>
        <button
          type="submit"
          className="btn btn-primario"
          disabled={busy || text.trim().length < 5}
        >
          {busy ? t('conv.extractBusy') : t('conv.extractSubmit')}
        </button>
      </div>
    </form>
  );
}

export function ExtractionList({
  extractions,
  onApprove,
}: {
  extractions: ExtractionItem[];
  onApprove: (id: string) => void;
}): ReactNode {
  const t = useT();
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
            {t(pendingCount === 1 ? 'conv.extractionsPending' : 'conv.extractionsPendingPlural')}
          </Selo>
        ) : (
          <span className="extraidos-resumo">
            {extractions.length}{' '}
            {t(
              extractions.length === 1
                ? 'conv.extractionsReviewed'
                : 'conv.extractionsReviewedPlural',
            )}
          </span>
        )}
        <span className="extraidos-toggle">{t(open ? 'conv.hide' : 'conv.show')}</span>
      </button>
      {open &&
        extractions.map((ex) => {
          const parsed = JSON.parse(ex.extractedJson) as {
            payerOrClient?: string | null;
            amountCents?: number | null;
          };
          const kind = (['receipt', 'quote', 'order'] as const).find((k) => k === ex.docType);
          return (
            <div key={ex.id} className="extraido surgir">
              <span>
                <strong>
                  {t(kind ? `conv.doc.${kind}` : 'conv.doc.other')}
                  {parsed.amountCents != null
                    ? t('conv.docOf', { value: formatBrl(parsed.amountCents) })
                    : ''}
                </strong>
                {parsed.payerOrClient ?? t('conv.payerUnknown')} · {t('conv.confidence')}{' '}
                {Math.round(ex.confidence * 100)}%
              </span>
              {ex.needsReview === 1 ? (
                <button type="button" className="btn btn-contorno" onClick={() => onApprove(ex.id)}>
                  {t('conv.reviewApprove')}
                </button>
              ) : (
                <Selo tom="ok">{t('conv.reviewed')}</Selo>
              )}
            </div>
          );
        })}
    </div>
  );
}
