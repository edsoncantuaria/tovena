import type { ReactNode } from 'react';
import { PopoverInfo } from '../../components/PopoverInfo.js';
import { t, type Locale } from '../../i18n/messages.js';
import type { MessageItem, Trajectory } from './types.js';

const TOOL_LABEL: Record<string, string> = {
  search_catalog: 'Consultou o catálogo',
  draft_reply: 'Escreveu a resposta',
  book_appointment: 'Marcou na agenda',
  transfer_to_human: 'Passou para o time',
};

function latestTrajectory(messages: MessageItem[]): Trajectory | null {
  const last = [...messages].reverse().find((m) => m.trajectoryJson);
  return last?.trajectoryJson ? (JSON.parse(last.trajectoryJson) as Trajectory) : null;
}

export function TrajectoryPanel({
  messages,
  locale,
  onClose,
}: {
  messages: MessageItem[];
  locale: Locale;
  onClose: () => void;
}): ReactNode {
  const trajectory = latestTrajectory(messages);
  return (
    <aside className="trajetoria">
      <div className="trajetoria-cab">
        <h2>{t(locale, 'conv.trajectory')}</h2>
        <PopoverInfo
          label="Sobre a trajetória"
          title="Trajetória do agente"
          body="Mostra as ferramentas chamadas, a fonte consultada e a confiança da última resposta."
        />
        <button type="button" className="btn btn-fantasma trajetoria-fecha" onClick={onClose}>
          Fechar
        </button>
      </div>
      {trajectory ? (
        <>
          <p>
            Confiança <strong>{Math.round((trajectory.confidence ?? 0) * 100)}%</strong>
          </p>
          <ol className="passos">
            {(trajectory.steps ?? []).map((step, index) => (
              <li key={index}>
                <strong>{TOOL_LABEL[step.tool] ?? step.tool}</strong>
                {step.resultSummary}
              </li>
            ))}
          </ol>
        </>
      ) : (
        <p>Nenhuma execução registrada neste fio ainda.</p>
      )}
    </aside>
  );
}
