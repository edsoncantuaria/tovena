const PHONE_LIKE = /^\+?[\d\s().-]+(@c\.us)?$/;

/** Só os dígitos quando o contato é um telefone; vazio para @usuário, IDs do widget etc. */
export function phoneKey(contact: string): string {
  return PHONE_LIKE.test(contact) ? contact.replace(/\D/g, '') : '';
}

export function isAcceptableContact(contact: string): boolean {
  if (!PHONE_LIKE.test(contact)) return true;
  const digits = phoneKey(contact).length;
  return digits >= 8 && digits <= 15;
}
