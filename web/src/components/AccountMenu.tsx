import type { MouseEvent, ReactNode } from 'react';
import { Download, LogOut, Wallet } from 'lucide-react';
import { Menu } from './Menu.js';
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
  ['account.exportAppointments', '/api/export/appointments.csv'],
  ['account.exportInvoices', '/api/export/invoices.csv'],
  ['account.backup', '/api/export/backup.json'],
] as const;

export function AccountMenu({
  session,
  route,
  navigate,
  onLogout,
}: {
  session: SessionUser;
  route: string;
  navigate: (path: string) => void;
  onLogout: () => void;
}): ReactNode {
  const t = useT();
  return (
    <div className="conta">
      <Menu
        rotulo={t('account.label', { name: session.tenantName })}
        classeBotao="conta-botao"
        botao={
          <>
            <span className="conta-sigla">{initials(session.tenantName)}</span>
            <span className="nome-conta" title={session.tenantName}>
              {session.tenantName}
            </span>
          </>
        }
      >
        {(fechar) => (
          <>
            <strong className="menu-titulo">{session.tenantName}</strong>
            {session.isDemo && <span className="menu-nota">{t('account.demoData')}</span>}
            <a
              role="menuitem"
              href="/cobranca"
              aria-current={route === '/cobranca' ? 'page' : undefined}
              onClick={(e: MouseEvent) => {
                e.preventDefault();
                fechar();
                navigate('/cobranca');
              }}
            >
              <Wallet size={15} aria-hidden="true" />
              {t('nav.billing')}
            </a>
            {EXPORTS.map(([key, href]) => (
              <a key={href} role="menuitem" href={href} download onClick={fechar}>
                <Download size={15} aria-hidden="true" />
                {t(key)}
              </a>
            ))}
            <button type="button" role="menuitem" onClick={onLogout}>
              <LogOut size={15} aria-hidden="true" />
              {t('account.logout')}
            </button>
          </>
        )}
      </Menu>
    </div>
  );
}
