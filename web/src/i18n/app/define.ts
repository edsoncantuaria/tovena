import type { Locale } from '../messages.js';

/** Garante que os três idiomas tenham exatamente as mesmas chaves. */
export function defineMessages<K extends string>(m: Record<Locale, Record<K, string>>) {
  return m;
}
