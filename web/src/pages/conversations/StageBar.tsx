import type { ReactNode } from 'react';
import { useT } from '../../i18n/messages.js';

const STAGES = ['nova', 'em-conversa', 'agendada', 'cliente'] as const;

export function StageBar({ stage }: { stage: string }): ReactNode {
  const t = useT();
  const current = STAGES.findIndex((s) => s === stage);
  return (
    <ol className="etapas" aria-label={t('conv.stages')}>
      {STAGES.map((s, index) => (
        <li
          key={s}
          className={index <= current ? 'feita' : undefined}
          aria-current={index === current ? 'step' : undefined}
        >
          {t(`stage.${s}`)}
        </li>
      ))}
    </ol>
  );
}
