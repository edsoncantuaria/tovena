import { describe, expect, it } from 'vitest';
import { clientIp } from '../src/lib/client-ip.js';
import { isValidDate, isValidLocalDateTime, isValidOpeningHours } from '../src/lib/datetime.js';
import { isAcceptableContact } from '../src/lib/phone.js';
import {
  centavosDe,
  mascaraHorario,
  mascaraTelefone,
  telefoneParaApi,
  telefoneValido,
} from '../web/src/lib/mascaras.js';

const headers = (values: Record<string, string>) => (name: string) => values[name];

describe('client IP for rate limiting', () => {
  it('trusts the edge header first', () => {
    const header = headers({ 'cf-connecting-ip': '203.0.113.7', 'x-forwarded-for': '1.1.1.1' });
    expect(clientIp('http://127.0.0.1/api', header)).toBe('203.0.113.7');
  });

  it('reads the rightmost forwarded entry only on loopback or private hosts', () => {
    const header = headers({ 'x-forwarded-for': '6.6.6.6, 198.51.100.4' });
    for (const host of ['localhost', '127.0.0.1', '10.0.0.5', '192.168.1.9', '172.20.0.2']) {
      expect(clientIp(`http://${host}/api`, header)).toBe('198.51.100.4');
    }
    expect(clientIp('https://tovena.example.com/api', header)).toBe('unknown');
    expect(clientIp('http://172.40.0.1/api', header)).toBe('unknown');
  });
});

describe('dates, phones and money', () => {
  it('refuses impossible dates and inverted opening hours', () => {
    expect(isValidDate('2027-02-28')).toBe(true);
    expect(isValidDate('2027-02-31')).toBe(false);
    expect(isValidLocalDateTime('2027-01-10T24:00:00')).toBe(false);
    expect(isValidOpeningHours('07:00-20:00')).toBe(true);
    expect(isValidOpeningHours('20:00-07:00')).toBe(false);
  });

  it('masks Brazilian phones and keeps channel identifiers untouched', () => {
    expect(mascaraTelefone('+55 11 987654321')).toBe('(11) 98765-4321');
    expect(telefoneValido('(11) 98765-4321')).toBe(true);
    expect(telefoneParaApi('(11) 98765-4321')).toBe('+5511987654321');
    expect(isAcceptableContact('@studio.vento')).toBe(true);
    expect(isAcceptableContact('1234')).toBe(false);
  });

  it('parses BRL amounts and formats opening hours while typing', () => {
    expect(centavosDe('R$ 1.200,50')).toBe(120_050);
    expect(centavosDe('abc')).toBeNull();
    expect(mascaraHorario('07002000')).toBe('07:00-20:00');
  });
});
