import type { Locale } from './messages.js';
import { EN } from './landing/en.js';
import { ES } from './landing/es.js';
import { PT_BR } from './landing/pt-BR.js';
import type { LandingCopy } from './landing/types.js';

export type { LandingCopy };

export const LANDING: Record<Locale, LandingCopy> = { 'pt-BR': PT_BR, en: EN, es: ES };
