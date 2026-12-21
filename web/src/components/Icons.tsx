import type { ReactNode } from 'react';
import {
  AudioLines,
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
  Ellipsis,
  type LucideIcon,
} from 'lucide-react';

/** Marca: AudioLines (lucide, ISC) em quadrado ameixa com ponto lima de presença. */
export function BrandLogo({ size = 28 }: { size?: number }): ReactNode {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#241433" />
      <g
        transform="translate(6 6) scale(0.8333)"
        fill="none"
        stroke="#ffffff"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M2 10v3M6 6v11M10 3v18M14 8v7M18 5v13M22 10v3" />
      </g>
      <circle cx="26" cy="6" r="3" fill="#b7e04a" />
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
export function MoreIcon(): ReactNode {
  return <Ellipsis size={18} strokeWidth={2} aria-hidden="true" />;
}
export { AudioLines };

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
