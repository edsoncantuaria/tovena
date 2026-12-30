import type { ReactNode } from 'react';
import {
  Camera,
  CalendarDays,
  Globe,
  Info,
  MessageCircle,
  MessagesSquare,
  Mic,
  Package,
  Search,
  Send,
  Settings2,
  Wallet,
  Workflow,
  Radio,
  type LucideIcon,
} from 'lucide-react';

/** Marca: balão de conversa reto com três linhas de fila, branco sobre quadrado índigo. */
export function BrandLogo({ size = 28 }: { size?: number }): ReactNode {
  return (
    <svg className="selo-marca" viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <rect width="32" height="32" rx="4" fill="#3B4BC8" />
      <path d="M7 8h18v13H15l-5 4v-4H7z" fill="#FFFFFF" />
      <path d="M11 12h10M11 15h10M11 18h6" fill="none" stroke="#3B4BC8" strokeWidth="1.6" />
    </svg>
  );
}

const CHANNEL_ICON: Record<string, LucideIcon> = {
  whatsapp: MessageCircle,
  instagram: Camera,
  telegram: Send,
  voz: Mic,
  widget: Globe,
  ostiva: Package,
};

export function ChannelIcon({ kind, size = 16 }: { kind: string; size?: number }): ReactNode {
  const Icon = CHANNEL_ICON[kind] ?? Globe;
  return <Icon size={size} strokeWidth={2} aria-hidden="true" className="canal-icone" />;
}

export function SearchIcon(): ReactNode {
  return <Search size={16} strokeWidth={2} aria-hidden="true" />;
}
export function InfoIcon(): ReactNode {
  return <Info size={14} strokeWidth={2} aria-hidden="true" />;
}
export function SendIcon(): ReactNode {
  return <Send size={16} strokeWidth={2} aria-hidden="true" />;
}

const NAV_ICON: Record<string, LucideIcon> = {
  '/painel': Workflow,
  '/conversas': MessagesSquare,
  '/agenda': CalendarDays,
  '/agente': Radio,
  '/canais': Globe,
  '/integracoes': Package,
  '/cobranca': Wallet,
  more: Settings2,
};

export function NavIcon({ path }: { path: string }): ReactNode {
  const Icon = NAV_ICON[path] ?? Workflow;
  return <Icon size={18} strokeWidth={2} aria-hidden="true" />;
}
