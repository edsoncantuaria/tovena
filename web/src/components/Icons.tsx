import type { ReactNode } from 'react';

export function BrandLogo(): ReactNode {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" width="22" height="22">
      <rect width="32" height="32" rx="7" fill="#F5F6F3" />
      <path
        d="M9 12.6V16a7 7 0 0 0 14 0v-3.4"
        fill="none"
        stroke="#26241E"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path d="M9 7v4.4" stroke="#2E4FA3" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M23 7v4.4" stroke="#B3362B" strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  );
}

export function ChannelIcon({ kind }: { kind: string }): ReactNode {
  const colorVar =
    kind === 'whatsapp'
      ? 'var(--canal-whatsapp)'
      : kind === 'instagram'
        ? 'var(--canal-instagram)'
        : kind === 'telegram'
          ? 'var(--canal-telegram)'
          : kind === 'voz'
            ? 'var(--canal-voz)'
            : 'var(--canal-widget)';

  if (kind === 'whatsapp') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke={colorVar}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M21 11.5a8.4 8.4 0 0 1-12.5 7.3L3 20l1.3-5.2A8.4 8.4 0 1 1 21 11.5Z" />
      </svg>
    );
  }
  if (kind === 'instagram') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke={colorVar}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="1" fill={colorVar} stroke="none" />
      </svg>
    );
  }
  if (kind === 'telegram') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke={colorVar}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M22 2 11 13" />
        <path d="M22 2 15 22l-4-9-9-4 20-7Z" />
      </svg>
    );
  }
  if (kind === 'voz') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke={colorVar}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
        <line x1="12" y1="19" x2="12" y2="22" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke={colorVar}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="14" rx="3" />
      <path d="M8 20h8" />
    </svg>
  );
}

export function SearchIcon(): ReactNode {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

export function InfoIcon(): ReactNode {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      width="16"
      height="16"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 16v-4" />
      <path d="M12 8h.01" />
    </svg>
  );
}

export function SendIcon(): ReactNode {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M22 2 11 13" />
      <path d="M22 2 15 22l-4-9-9-4 20-7Z" />
    </svg>
  );
}

const NAV_PATHS: Record<string, string> = {
  '/painel': 'M4 5h4v14H4zM10 5h4v9h-4zM16 5h4v6h-4z',
  '/conversas': 'M20 11.5a7.5 7.5 0 0 1-11 6.6L4 19.5l1.4-4.6A7.5 7.5 0 1 1 20 11.5Z',
  '/agente': 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4',
  '/canais':
    'M12 12v8M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8',
  '/cobranca': 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
};

export function NavIcon({ path }: { path: string }): ReactNode {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={NAV_PATHS[path]} />
    </svg>
  );
}
