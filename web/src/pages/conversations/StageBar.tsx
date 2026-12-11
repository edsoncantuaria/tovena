import type { ReactNode } from 'react';

const STAGES = [
  { id: 'nova', label: 'Nova' },
  { id: 'em-conversa', label: 'Em conversa' },
  { id: 'agendada', label: 'Agendada' },
  { id: 'cliente', label: 'Cliente' },
];

export function StageBar({ stage }: { stage: string }): ReactNode {
  const current = STAGES.findIndex((s) => s.id === stage);
  return (
    <ol className="etapas" aria-label="Etapas do atendimento">
      {STAGES.map((s, index) => (
        <li
          key={s.id}
          className={index <= current ? 'feita' : undefined}
          aria-current={index === current ? 'step' : undefined}
        >
          {s.label}
        </li>
      ))}
    </ol>
  );
}
