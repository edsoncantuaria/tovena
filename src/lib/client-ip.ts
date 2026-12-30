const LOCAL_NAMES = new Set(['localhost', '[::1]']);
/** Loopback e faixas privadas IPv4 (RFC 1918). */
const PRIVATE_IPV4 = /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)\d{1,3}(\.\d{1,3}){0,2}$/;

const isLocalHost = (host: string): boolean => LOCAL_NAMES.has(host) || PRIVATE_IPV4.test(host);

/**
 * IP para o limite de requisições. `cf-connecting-ip` é definido pela borda.
 * `x-forwarded-for` é controlado por quem chama: só vale em host loopback ou de rede privada,
 * e apenas a última entrada (a anexada pelo proxy mais próximo).
 */
export function clientIp(url: string, header: (name: string) => string | undefined): string {
  const edge = header('cf-connecting-ip');
  if (edge) return edge;
  if (!isLocalHost(new URL(url).hostname)) return 'unknown';
  return header('x-forwarded-for')?.split(',').pop()?.trim() || 'local';
}
