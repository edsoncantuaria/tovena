/** Máscaras brasileiras. Contatos que não são telefone (@usuário, ID do widget) passam intactos. */
const PARECE_TELEFONE = /^\+?[\d\s().-]+(@c\.us)?$/;

export const ehTelefone = (contato: string): boolean => PARECE_TELEFONE.test(contato.trim());

/** DDD + número, sem o 55 que costuma vir quando o contato é colado. */
export function digitosTelefone(valor: string): string {
  let d = valor.replace(/@c\.us$/, '').replace(/\D/g, '');
  if ((valor.trim().startsWith('+55') || d.length > 11) && d.startsWith('55')) d = d.slice(2);
  return d.slice(0, 11);
}

export function mascaraTelefone(valor: string): string {
  const d = digitosTelefone(valor);
  if (d.length <= 2) return d ? `(${d}` : '';
  const ddd = d.slice(0, 2);
  const resto = d.slice(2);
  const corte = resto.length > 8 ? 5 : 4;
  return resto.length <= corte
    ? `(${ddd}) ${resto}`
    : `(${ddd}) ${resto.slice(0, corte)}-${resto.slice(corte)}`;
}

export function telefoneValido(valor: string): boolean {
  return /^[1-9][1-9](9\d{8}|[2-5]\d{7})$/.test(digitosTelefone(valor));
}

/** Formato enviado à API: +55DDDNÚMERO. */
export const telefoneParaApi = (valor: string): string => `+55${digitosTelefone(valor)}`;

const internacional = (contato: string): boolean =>
  contato.startsWith('+') && !contato.startsWith('+55');

/** Exibição de um contato guardado. */
export function exibirContato(contato: string): string {
  if (!contato || !ehTelefone(contato) || internacional(contato)) return contato;
  return telefoneValido(contato) ? mascaraTelefone(contato) : contato;
}

export function linksTelefone(contato: string): { tel: string; whatsapp: string } | null {
  if (!ehTelefone(contato)) return null;
  const todos = contato.replace(/@c\.us$/, '').replace(/\D/g, '');
  if (todos.length < 8) return null;
  const numero = todos.length <= 11 && !contato.startsWith('+') ? `55${todos}` : todos;
  return { tel: `tel:+${numero}`, whatsapp: `https://wa.me/${numero}` };
}

/** "1.200,50", "1200.5" ou "R$ 1.200" em centavos; null quando não é um valor. */
export function centavosDe(valor: string): number | null {
  const limpo = valor.replace(/R\$|\s/g, '');
  if (!limpo) return 0;
  if (!/^(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$/.test(limpo) && !/^\d+\.\d{1,2}$/.test(limpo)) {
    return null;
  }
  const normal = /,|\.\d{3}(\D|$)/.test(limpo) ? limpo.replace(/\./g, '').replace(',', '.') : limpo;
  const centavos = Math.round(Number(normal) * 100);
  return Number.isFinite(centavos) && centavos <= 100_000_000 ? centavos : null;
}

/** Expediente: digita-se só números e o campo monta HH:MM-HH:MM. */
export function mascaraHorario(valor: string): string {
  const d = valor.replace(/\D/g, '').slice(0, 8);
  const hora = (p: string): string => (p.length > 2 ? `${p.slice(0, 2)}:${p.slice(2)}` : p);
  return d.length > 4 ? `${hora(d.slice(0, 4))}-${hora(d.slice(4))}` : hora(d);
}

export const reaisParaCampo = (centavos: number): string =>
  (centavos / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
