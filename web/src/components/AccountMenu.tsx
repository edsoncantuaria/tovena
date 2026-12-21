import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Download, LogOut } from 'lucide-react';
import type { SessionUser } from '../lib/api.js';
import { useT } from '../i18n/messages.js';

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');
}

const EXPORTS = [
  ['account.exportLeads', '/api/export/leads.csv'],
  ['account.exportConversations', '/api/export/conversations.csv'],
  ['account.exportInvoices', '/api/export/invoices.csv'],
  ['account.backup', '/api/export/backup.json'],
] as const;

export function AccountMenu({
  session,
  onLogout,
}: {
  session: SessionUser;
  onLogout: () => void;
}): ReactNode {
  const t = useT();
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
        aria-haspopup="menu"
        aria-label={t('account.label', { name: session.tenantName })}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="conta-sigla">{initials(session.tenantName)}</span>
        <span className="nome-conta">{session.tenantName}</span>
      </button>
      {open && (
        <div className="conta-menu" role="menu" aria-label={t('account.menu')}>
          <strong>{session.tenantName}</strong>
          {session.isDemo && <span className="chip">{t('account.demoData')}</span>}
          {EXPORTS.map(([key, href]) => (
            <a key={href} role="menuitem" className="conta-item" href={href} download>
              <Download size={15} aria-hidden="true" />
              {t(key)}
            </a>
          ))}
          <button type="button" role="menuitem" className="conta-item" onClick={onLogout}>
            <LogOut size={15} aria-hidden="true" />
            {t('account.logout')}
          </button>
        </div>
      )}
    </div>
  );
}
