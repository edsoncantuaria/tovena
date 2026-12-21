import { createContext, createElement, useContext, type ReactNode } from 'react';
import { common } from './app/common.js';
import { shell } from './app/shell.js';
import { funnel } from './app/funnel.js';
import { conversations } from './app/conversations.js';
import { agenda } from './app/agenda.js';
import { agent } from './app/agent.js';
import { channels } from './app/channels.js';
import { integrations } from './app/integrations.js';
import { billing } from './app/billing.js';
import { auth } from './app/auth.js';

export type Locale = 'en' | 'pt-BR' | 'es';
export const LOCALES: Locale[] = ['pt-BR', 'en', 'es'];

const merge = (loc: Locale) => ({
  ...common[loc],
  ...shell[loc],
  ...funnel[loc],
  ...conversations[loc],
  ...agenda[loc],
  ...agent[loc],
  ...channels[loc],
  ...integrations[loc],
  ...billing[loc],
  ...auth[loc],
});

export const MESSAGES = { 'pt-BR': merge('pt-BR'), en: merge('en'), es: merge('es') };

export type MsgKey = keyof (typeof MESSAGES)['pt-BR'];
export type Vars = Record<string, string | number>;

export function t(locale: Locale, key: MsgKey, vars?: Vars): string {
  const raw: string = MESSAGES[locale][key] ?? MESSAGES['pt-BR'][key] ?? key;
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? ''));
}

const LocaleContext = createContext<Locale>('pt-BR');

export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return createElement(LocaleContext.Provider, { value: locale }, children);
}

export function useLocale(): Locale {
  return useContext(LocaleContext);
}

/** Tradutor ligado ao idioma da tela atual; evita passar `locale` por todos os componentes. */
export function useT(): (key: MsgKey, vars?: Vars) => string {
  const locale = useContext(LocaleContext);
  return (key, vars) => t(locale, key, vars);
}

export const INTL_LOCALE: Record<Locale, string> = { 'pt-BR': 'pt-BR', en: 'en-US', es: 'es-ES' };
