import { useEffect, useState, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import { apiFetch } from '../lib/api.js';
import { useT } from '../i18n/messages.js';

/** Estado vazio guiado: base de conhecimento, canal ligado e primeira conversa, com o que já foi feito marcado. */
export function PrimeirosPassos({
  navigate,
  hasLeads,
  onNewLead,
}: {
  navigate: (path: string) => void;
  hasLeads: boolean;
  onNewLead: () => void;
}): ReactNode {
  const t = useT();
  const [docs, setDocs] = useState<number | null>(null);
  const [channels, setChannels] = useState<number | null>(null);

  useEffect(() => {
    void apiFetch<{ documents: unknown[] }>('/api/agent/config').then((r) =>
      setDocs(r.documents.length),
    );
    void apiFetch<{ activeCount: number }>('/api/channels').then((r) => setChannels(r.activeCount));
  }, []);

  const steps = [
    { key: 'knowledge', done: (docs ?? 0) > 0, go: () => navigate('/agente') },
    { key: 'channel', done: (channels ?? 0) > 0, go: () => navigate('/canais') },
    { key: 'lead', done: hasLeads, go: onNewLead },
  ] as const;

  return (
    <section className="primeiros-passos" aria-label={t('steps.title')}>
      <h2>{t('steps.title')}</h2>
      <ol>
        {steps.map((step, i) => (
          <li key={step.key} data-feito={step.done}>
            <span className="passo-marca" aria-hidden="true">
              {step.done ? <Check size={14} /> : i + 1}
            </span>
            <span className="passo-texto">
              <strong>{t(`steps.${step.key}` as 'steps.knowledge')}</strong>
              <small>{t(`steps.${step.key}Hint` as 'steps.knowledgeHint')}</small>
            </span>
            {step.done ? (
              <span className="chip">{t('steps.done')}</span>
            ) : (
              <button type="button" className="btn btn-contorno" onClick={step.go}>
                {step.key === 'lead'
                  ? t('funnel.newLead')
                  : t(`steps.${step.key}Cta` as 'steps.knowledgeCta')}
              </button>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
