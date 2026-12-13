import br from '../assets/flags/br.svg';
import es from '../assets/flags/es.svg';
import us from '../assets/flags/us.svg';
import type { OpcaoSeletor } from './Controles.js';

/* Bandeiras flag-icons 4x3 (MIT, ver assets/flags/LICENSE.txt), embutidas no repo. */
export const OPCOES_IDIOMA: OpcaoSeletor[] = [
  { value: 'pt-BR', label: 'Português', curto: 'BR', bandeira: br },
  { value: 'en', label: 'English', curto: 'EN', bandeira: us },
  { value: 'es', label: 'Español', curto: 'ES', bandeira: es },
];
