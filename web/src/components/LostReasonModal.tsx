import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Modal } from './Modal.js';
import { useT } from '../i18n/messages.js';

export function LostReasonModal(props: {
  leadName: string | null;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}): ReactNode {
  const t = useT();
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const open = props.leadName !== null;

  useEffect(() => {
    if (open) {
      setReason('');
      setError('');
    }
  }, [open]);

  function submit(e: FormEvent): void {
    e.preventDefault();
    if (!reason.trim()) {
      setError(t('lead.lostReasonRequired'));
      return;
    }
    props.onConfirm(reason.trim());
  }

  const quick = [
    'lead.lostQuick1',
    'lead.lostQuick2',
    'lead.lostQuick3',
    'lead.lostQuick4',
  ] as const;

  return (
    <Modal
      open={open}
      title={t('lead.lostTitle', { name: props.leadName ?? '' })}
      onClose={props.onCancel}
    >
      <form onSubmit={submit} noValidate>
        <p>{t('lead.lostBody')}</p>
        <div className="campo">
          <label htmlFor="lost-reason">{t('lead.lostReasonField')}</label>
          <input
            id="lost-reason"
            type="text"
            maxLength={200}
            value={reason}
            placeholder={t('lead.lostReasonPh')}
            aria-invalid={Boolean(error)}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
        <div className="chips-rapidos" role="group" aria-label={t('lead.lostReasonField')}>
          {quick.map((key) => (
            <button
              key={key}
              type="button"
              className="chip-botao"
              onClick={() => setReason(t(key))}
            >
              {t(key)}
            </button>
          ))}
        </div>
        {error && (
          <div className="erro-campo" role="alert">
            {error}
          </div>
        )}
        <div className="dialog-acoes">
          <button type="button" className="btn btn-fantasma" onClick={props.onCancel}>
            {t('lead.lostKeep')}
          </button>
          <button type="submit" className="btn btn-perigo">
            {t('lead.lostConfirm')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
