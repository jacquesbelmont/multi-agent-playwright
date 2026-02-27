import type { Booking } from '../types/booking.types';

/**
 * Geradores de dados de teste reutilizáveis.
 *
 * Decisão de design: funções puras com overrides opcionais.
 * Permite criar variações específicas sem repetir defaults em cada teste.
 */

export function createValidBooking(overrides: Partial<Booking> = {}): Booking {
  const { bookingdates: overrideDates, ...restOverrides } = overrides;
  return {
    firstname: 'Jacques',
    lastname: 'Belmont',
    totalprice: 150,
    depositpaid: true,
    bookingdates: {
      checkin: '2025-09-01',
      checkout: '2025-09-05',
      ...(overrideDates ?? {}),
    },
    additionalneeds: 'Breakfast',
    ...restOverrides,
  };
}

/** Gera uma string com exatamente N caracteres (útil para BVA) */
export function str(length: number, char = 'a'): string {
  return char.repeat(length);
}

/** Gera uma string numérica com exatamente N dígitos (útil para testar campo telefone) */
export function numStr(digits: number): string {
  return '1'.repeat(digits);
}

/** Credenciais padrão do painel admin do RBP (documentadas publicamente) */
export const ADMIN = {
  username: process.env.ADMIN_USERNAME ?? 'admin',
  password: process.env.ADMIN_PASSWORD ?? 'password123',
};

/** Payloads de segurança usados em testes de injeção */
export const SECURITY_PAYLOADS = {
  xss: '<script>alert("xss")</script>',
  sqlInjection: "' OR '1'='1",
  htmlEntity: '<img src=x onerror=alert(1)>',
};
