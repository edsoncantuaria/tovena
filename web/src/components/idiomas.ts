import br from '../assets/flags/br.svg';
import es from '../assets/flags/es.svg';
import us from '../assets/flags/us.svg';
import type { Locale, MsgKey } from '../i18n/messages.js';
import type { OpcaoSeletor } from './Controles.js';

/* Bandeiras flag-icons 4x3 (MIT, ver assets/flags/LICENSE.txt), embutidas no repo. */
const FLAGS: Record<Locale, string> = { 'pt-BR': br, en: us, es };

/** Seletor só com bandeira: o nome do idioma fica no rótulo acessível, nunca escrito na tela. */
export function opcoesIdioma(t: (key: MsgKey) => string): OpcaoSeletor[] {
  return (['pt-BR', 'en', 'es'] as const).map((value) => ({
    value,
    label: t(`lang.${value}` as MsgKey),
    bandeira: FLAGS[value],
  }));
}
