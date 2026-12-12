import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { SessionUser } from '../lib/api.js';
import type { Locale } from '../i18n/messages.js';
import { Seletor } from './Controles.js';

interface AccountMenuProps {
  session: SessionUser;
  locale: Locale;
  onLocaleChange: (loc: Locale) => void;
  onLogout: () => void;
}

function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  return words
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');
}

export function AccountMenu({
  session,
  locale,
  onLocaleChange,
  onLogout,
}: AccountMenuProps): ReactNode {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      const outside = !root.current?.contains(e.target as Node);
      if (
        (e instanceof KeyboardEvent && e.key === 'Escape') ||
        (e.type === 'pointerdown' && outside)
      ) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', close);
    window.addEventListener('pointerdown', close);
    return () => {
      window.removeEventListener('keydown', close);
      window.removeEventListener('pointerdown', close);
    };
  }, [open]);

  return (
    <div className="conta" ref={root}>
      <button
        type="button"
        className="conta-botao"
        aria-expanded={open}
        aria-label={`Conta de ${session.tenantName}`}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="conta-sigla">{initials(session.tenantName)}</span>
        <span className="nome-conta">{session.tenantName}</span>
      </button>
      {open && (
        <div className="conta-menu">
          <strong>{session.tenantName}</strong>
          {session.isDemo && <span className="chip">dados de demonstração</span>}
          <label>
            Idioma
            <Seletor
              compact
              label="Idioma"
              value={locale}
              options={[
                { value: 'pt-BR', label: 'PT' },
                { value: 'en', label: 'EN' },
                { value: 'es', label: 'ES' },
              ]}
              onChange={(v) => onLocaleChange(v as Locale)}
            />
          </label>
          <button type="button" className="btn btn-fantasma" onClick={onLogout}>
            Sair
          </button>
        </div>
      )}
    </div>
  );
}
