import type { ReactNode } from 'react';
import { PopoverInfo } from '../../components/PopoverInfo.js';
import { useT, type MsgKey } from '../../i18n/messages.js';
import type { MessageItem, Trajectory } from './types.js';

function latestTrajectory(messages: MessageItem[]): Trajectory | null {
  const last = [...messages].reverse().find((m) => m.trajectoryJson);
  return last?.trajectoryJson ? (JSON.parse(last.trajectoryJson) as Trajectory) : null;
}

const KNOWN_TOOLS = [
  'search_catalog',
  'search_knowledge',
  'check_availability',
  'draft_reply',
  'book_appointment',
  'transfer_to_human',
  'create_or_update_lead',
];

export function TrajectoryPanel({ messages }: { messages: MessageItem[] }): ReactNode {
  const t = useT();
  const trajectory = latestTrajectory(messages);
  return (
    <div className="trajetoria-corpo">
      <div className="trajetoria-cab">
        <h2>{t('conv.trajectory')}</h2>
        <PopoverInfo
          label={t('conv.trajectoryAbout')}
          title={t('conv.trajectoryAboutTitle')}
          body={t('conv.trajectoryAboutBody')}
        />
      </div>
      {trajectory ? (
        <>
          <p>
            {t('conv.confidenceLabel')}{' '}
            <strong>{Math.round((trajectory.confidence ?? 0) * 100)}%</strong>
          </p>
          <ol className="passos">
            {(trajectory.steps ?? []).map((step, index) => (
              <li key={index}>
                <strong>
                  {KNOWN_TOOLS.includes(step.tool)
                    ? t(`conv.tool.${step.tool}` as MsgKey)
                    : step.tool}
                </strong>
                {step.resultSummary}
              </li>
            ))}
          </ol>
        </>
      ) : (
        <p>{t('conv.noTrajectory')}</p>
      )}
    </div>
  );
}
