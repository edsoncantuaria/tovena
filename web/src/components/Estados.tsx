import type { ReactNode } from 'react';
import { RotateCw, TriangleAlert } from 'lucide-react';
import { useT } from '../i18n/messages.js';

export function EstadoErro({
  texto,
  onTentar,
}: {
  texto: string;
  onTentar: () => void;
}): ReactNode {
  const t = useT();
  return (
    <div className="estado-erro" role="alert">
      <TriangleAlert size={18} aria-hidden="true" />
      <span>{texto}</span>
      <button type="button" className="btn btn-contorno" onClick={onTentar}>
        <RotateCw size={14} aria-hidden="true" /> {t('common.retry')}
      </button>
    </div>
  );
}

export function Carregando({ linhas = 3 }: { linhas?: number }): ReactNode {
  const t = useT();
  return (
    <div className="carregando" role="status" aria-label={t('common.loading')}>
      {Array.from({ length: linhas }, (_, i) => (
        <span key={i} className="esqueleto" aria-hidden="true" />
      ))}
    </div>
  );
}
